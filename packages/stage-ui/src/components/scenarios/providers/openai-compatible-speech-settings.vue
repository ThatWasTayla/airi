<script setup lang="ts">
import type { SpeechProvider } from '@proj-airi/provider-inference'

import { Alert, Button, FieldCheckbox, FieldInput, FieldRange } from '@proj-airi/ui'
import { computedAsync } from '@vueuse/core'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'

import SpeechPlaygroundOpenAICompatible from './speech-playground-openai-compatible.vue'
import SpeechProviderSettings from './speech-provider-settings.vue'

import { useProviderValidation } from '../../../composables/use-provider-validation'
import { getDefinedProvider } from '../../../libs'
import { OPENAI_COMPATIBLE_SPEECH_DEFAULTS, OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID } from '../../../libs/providers/custom-speech'
import { useSpeechStore } from '../../../stores/modules/speech'
import { useProviderConfigStore } from '../../../stores/providers/config'
import { useProviderStore } from '../../../stores/providers/provider'

const props = defineProps<{
  /** The provider to edit. It is the built-in custom provider or one that the user added. */
  providerId: string
}>()

const speechStore = useSpeechStore()
const providersStore = useProviderStore()
const providerStore = useProviderConfigStore()
const { configs: providers } = storeToRefs(providerStore)
const { t } = useI18n()

const defaultVoiceSettings = {
  speed: 1.0,
}

// The page mounts one form for each provider, so the id stays fixed while the form is open.
const providerId = props.providerId
const { model: defaultModel, voice: defaultVoice } = OPENAI_COMPATIBLE_SPEECH_DEFAULTS

/** The speed that a provider config holds. The shared voice settings come first, then the field that this form writes. */
function storedSpeedOf(config: Record<string, unknown> | undefined): number {
  const voiceSettings = config?.voiceSettings as { speed?: number } | undefined
  return voiceSettings?.speed || (config?.speed as number | undefined) || defaultVoiceSettings.speed
}

const speed = ref(storedSpeedOf(providers.value[providerId]))

// Model selection (store raw string; empty string is valid while editing — default is applied only at API call)
const model = computed({
  get: () => {
    const raw = providers.value[providerId]?.model as string | undefined | null
    return raw ?? ''
  },
  set: (value) => {
    if (!providers.value[providerId])
      providers.value[providerId] = {}
    providers.value[providerId].model = value
  },
})

// An empty name shows the name of the provider type.
const displayName = computed({
  get: () => {
    const raw = providers.value[providerId]?.displayName as string | undefined
    return raw ?? ''
  },
  set: (value) => {
    if (!providers.value[providerId])
      providers.value[providerId] = {}
    providers.value[providerId].displayName = value
  },
})

// The speech store requests `pcm` for chat replies when this is on. The playground keeps the complete file.
const streamPcm = computed(() => providers.value[providerId]?.streamPcm === true)

/**
 * Triggering workflow:
 * FieldCheckbox `update:modelValue` -> {@link setStreamPcm} -> {@link providerStore.patchProviderConfig}.
 */
async function setStreamPcm(value: boolean) {
  // The leader merges only this field, so a settings window does not overwrite newer provider data.
  await providerStore.patchProviderConfig(providerId, { streamPcm: value })
}

const voice = computed({
  get: () => {
    const raw = providers.value[providerId]?.voice as string | undefined | null
    return raw ?? ''
  },
  set: (value) => {
    if (!providers.value[providerId])
      providers.value[providerId] = {}
    providers.value[providerId].voice = value
  },
})

// TODO: use `useRefHistory` for this
// Watch provider config changes to sync local refs (for reset functionality)
watch(
  () => providers.value[providerId],
  (config) => {
    if (config) {
      const newSpeed = storedSpeedOf(config)
      if (Math.abs(speed.value - newSpeed) > 0.001) // Use small epsilon for float comparison
        speed.value = newSpeed

      // Sync model if property was cleared externally (undefined/null), not when user sets empty string
      if (config.model == null && model.value !== defaultModel)
        model.value = defaultModel

      // Sync voice if property was cleared externally (undefined/null), not when user sets empty string
      if (config.voice == null && voice.value !== defaultVoice)
        voice.value = defaultVoice
    }
    else {
      // Provider config was reset, reset our local refs to defaults
      speed.value = defaultVoiceSettings.speed
      model.value = defaultModel
      voice.value = defaultVoice
    }
  },
  { deep: true, immediate: true },
)

// Check if API key is configured
const apiKeyConfigured = computed(() => !!providers.value[providerId]?.apiKey)

// Ensure provider config is initialized on mount
onMounted(() => {
  providers.value[providerId] ??= {}
  // Defaults only when unset (null/undefined); empty strings are kept intentionally
  providers.value[providerId].model ??= defaultModel
  providers.value[providerId].voice ??= defaultVoice
})

// Generate speech with OpenAI-compatible parameters
async function handleGenerateSpeech(input: string, voiceId: string, _useSSML: boolean, modelId?: string) {
  const provider = await providersStore.getProviderInstance<SpeechProvider>(providerId)
  if (!provider) {
    throw new Error('Failed to initialize speech provider')
  }

  // Get provider configuration
  const providerConfig = providerStore.getProviderConfig(providerId)

  // Use the reactive model computed property (not a local variable)
  const modelToUse = modelId || model.value || defaultModel

  return await speechStore.speech(
    provider,
    modelToUse,
    input,
    voiceId || voice.value || defaultVoice,
    {
      ...providerConfig,
      ...defaultVoiceSettings,
      speed: speed.value,
    },
  )
}

watch(speed, async () => {
  if (!providers.value[providerId])
    providers.value[providerId] = {}
  providers.value[providerId].speed = speed.value
})

// Use the composable to get validation logic and state
const {
  isValidating,
  isValid,
  validationMessage,
  forceValid,
} = useProviderValidation(providerId)

/** The parts of the provider config schema that hold the placeholder of the API key. */
interface ProviderConfigSchema {
  shape?: { apiKey?: { meta?: () => { placeholderLocalized?: string } | undefined } }
}

const apiKeyPlaceholder = computedAsync(async () => {
  const definition = getDefinedProvider(OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID)
  if (!definition?.createProviderConfig)
    return 'sk-...'

  const schema = await definition.createProviderConfig({ t }) as unknown as ProviderConfigSchema
  return schema.shape?.apiKey?.meta?.()?.placeholderLocalized ?? 'sk-...'
}, 'sk-...')
</script>

<template>
  <SpeechProviderSettings
    :provider-id="providerId"
    :default-model="defaultModel"
    :additional-settings="defaultVoiceSettings"
    :placeholder="apiKeyPlaceholder"
  >
    <template #basic-settings>
      <FieldInput
        v-model="displayName"
        :label="t('settings.pages.providers.provider.openai-compatible.fields.field.display-name.label')"
        :description="t('settings.pages.providers.provider.openai-compatible.fields.field.display-name.description')"
        :placeholder="t('settings.pages.providers.provider.openai-compatible.title')"
      />
    </template>

    <!-- Voice settings specific to OpenAI Compatible -->
    <template #voice-settings>
      <!-- Model input -->
      <FieldInput
        v-model="model"
        :label="t('settings.pages.providers.provider.common.fields.field.model.label')"
        :description="t('settings.pages.providers.provider.common.fields.field.model.speech-description-manual')"
        placeholder="tts-1"
      />
      <!-- Speed control - common to most providers -->
      <FieldRange
        v-model="speed"
        :label="t('settings.pages.providers.provider.common.fields.field.speed.label')"
        :description="t('settings.pages.providers.provider.common.fields.field.speed.description')"
        :min="0.5"
        :max="2.0" :step="0.01"
      />
      <FieldCheckbox
        :model-value="streamPcm"
        :label="t('settings.pages.providers.provider.openai-compatible.fields.field.stream-pcm.label')"
        :description="t('settings.pages.providers.provider.openai-compatible.fields.field.stream-pcm.description')"
        @update:model-value="setStreamPcm"
      />
    </template>

    <template #playground>
      <SpeechPlaygroundOpenAICompatible
        v-model:model-value="model"
        v-model:voice="voice"
        :generate-speech="handleGenerateSpeech"
        :api-key-configured="apiKeyConfigured"
      />
    </template>

    <!-- Validation Status -->
    <template #advanced-settings>
      <Alert v-if="!isValid && isValidating === 0 && validationMessage" tone="danger" :title="t('settings.dialogs.onboarding.validationFailed')">
        <div :class="['whitespace-pre-wrap break-all']">
          {{ validationMessage }}
        </div>
        <template #actions>
          <Button size="sm" color="red" @click="forceValid">
            {{ t('settings.pages.providers.common.continueAnyway') }}
          </Button>
        </template>
      </Alert>
      <Alert v-if="isValid && isValidating === 0" tone="success" :title="t('settings.dialogs.onboarding.validationSuccess')" />
    </template>
  </SpeechProviderSettings>
</template>

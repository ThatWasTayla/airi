<script setup lang="ts">
import { errorMessageFrom } from '@moeru/std'
import { OpenAICompatibleSpeechSettings } from '@proj-airi/stage-ui/components'
import { useCustomSpeechProviders } from '@proj-airi/stage-ui/composables/use-custom-speech-providers'
import { OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID } from '@proj-airi/stage-ui/libs/providers/custom-speech'
import { useProviderConfigStore } from '@proj-airi/stage-ui/stores/providers/config'
import { Alert, DoubleCheckButton } from '@proj-airi/ui'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

// The built-in speech providers have pages of their own. This page edits a provider that the user added.
const route = useRoute('/settings/providers/speech/[providerId]')
const router = useRouter()
const { t } = useI18n()
const providerConfigStore = useProviderConfigStore()
const customSpeechProviders = useCustomSpeechProviders()

/** The route keeps this page mounted when it changes from one added provider to another. */
const providerId = computed(() => {
  const id = route.params.providerId
  if (typeof id !== 'string')
    throw new Error('Expected a provider id in the settings route')
  return id
})
const exists = computed(() => providerConfigStore.providers[providerId.value]?.definitionId === OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID)
const removing = ref(false)
const removeError = ref('')

async function removeProvider() {
  removing.value = true
  removeError.value = ''
  try {
    await customSpeechProviders.remove(providerId.value)
    await router.replace('/settings/providers#speech')
  }
  catch (error) {
    removeError.value = errorMessageFrom(error) ?? 'Unknown error'
  }
  finally {
    removing.value = false
  }
}
</script>

<template>
  <div :class="['flex flex-col gap-6']">
    <template v-if="exists">
      <OpenAICompatibleSpeechSettings :key="providerId" :provider-id="providerId" />
      <Alert v-if="removeError" tone="danger">
        {{ removeError }}
      </Alert>
      <div>
        <DoubleCheckButton variant="secondary" :loading="removing" @confirm="removeProvider">
          {{ t('settings.pages.providers.custom-speech.remove') }}
          <template #confirm>
            {{ t('settings.pages.providers.custom-speech.remove-confirm') }}
          </template>
          <template #cancel>
            {{ t('settings.pages.providers.custom-speech.cancel') }}
          </template>
        </DoubleCheckButton>
      </div>
    </template>
    <Alert v-else-if="!removing" tone="warning">
      {{ t('settings.pages.providers.custom-speech.not-found') }}
    </Alert>
  </div>
</template>

<route lang="yaml">
meta:
  layout: settings
  stageTransition:
    name: slide
</route>

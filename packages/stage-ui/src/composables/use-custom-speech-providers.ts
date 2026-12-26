import { useI18n } from 'vue-i18n'

import { nextProviderName, OPENAI_COMPATIBLE_SPEECH_DEFAULTS, OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID } from '../libs/providers/custom-speech'
import { useAiriCardStore } from '../stores/modules/airi-card'
import { useProviderConfigStore } from '../stores/providers/config'
import { useProviderStore } from '../stores/providers/provider'

/** Adds and removes the custom speech providers that exist next to the built-in one. */
export function useCustomSpeechProviders() {
  const { t } = useI18n()
  const providersStore = useProviderStore()
  const providerConfigStore = useProviderConfigStore()
  const cardStore = useAiriCardStore()

  /** Adds a provider with its own settings and returns its id. */
  async function add(): Promise<string> {
    const provider = await providerConfigStore.addProvider(OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID, {
      ...OPENAI_COMPATIBLE_SPEECH_DEFAULTS,
      apiKey: '',
      baseUrl: '',
      displayName: nextProviderName(
        t('settings.pages.providers.provider.openai-compatible.title'),
        providersStore.allAudioSpeechProvidersMetadata.map(metadata => metadata.localizedName),
      ),
    })
    return provider.id
  }

  /** Clears the provider from the speech settings and the characters that use it, and deletes its settings. */
  async function remove(providerId: string): Promise<void> {
    await cardStore.clearProviderSelections(providerId)
    await providersStore.deleteProvider(providerId)
  }

  return { add, remove }
}

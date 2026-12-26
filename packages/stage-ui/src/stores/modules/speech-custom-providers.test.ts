import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useCustomSpeechProviders } from '../../composables/use-custom-speech-providers'
import { OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID } from '../../libs/providers/custom-speech'
import { useProviderConfigStore } from '../providers/config'
import { useProviderStore } from '../providers/provider'
import { useSpeechStore } from './speech'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    locale: { value: 'en-US' },
    t: (key: string) => key,
  }),
}))

const request = { streamId: 'stream-1', intentId: 'intent-1', segmentId: 'segment-1', sequence: 0, text: 'Hello', special: null, reason: 'flush', priority: 0, createdAt: 0 } as const

describe('custom speech providers', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** Adds a provider with a complete config, as a user does on its page. */
  async function addConfigured(name: string, host: string, voice: string) {
    const id = await useCustomSpeechProviders().add()
    await useProviderConfigStore().patchProviderConfig(id, { displayName: name, apiKey: `${name}-key`, baseUrl: `https://${host}/v1/`, model: `${name}-model`, voice })
    await useProviderStore().validateProvider(id)
    return id
  }

  it('keeps each provider separate and leaves the built-in one unchanged', async () => {
    const configs = useProviderConfigStore()
    const builtInConfig = { apiKey: 'key', baseUrl: 'https://built-in.example.com/v1/', model: 'tts-1', voice: 'alloy' }
    configs.ensureProvider(OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID, OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID, { ...builtInConfig })
    await useProviderStore().validateProvider(OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID)

    const first = await addConfigured('first', 'first.example.com', 'one')
    const second = await addConfigured('second', 'second.example.com', 'two')

    expect(first).not.toBe(second)
    expect(useProviderStore().providerNameOf(first)).toBe('first')
    expect(configs.getProviderConfig(OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID)).toEqual(builtInConfig)
    await vi.waitFor(() => {
      const names = new Map(useProviderStore().moduleSpeechProvidersMetadata.map(metadata => [metadata.id, metadata.localizedName]))
      expect(names.get(first)).toBe('first')
      expect(names.get(second)).toBe('second')
      expect(names.has(OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID)).toBe(true)
    })
  })

  it('speaks through the server, key, model, and voice of the selected provider', async () => {
    const requests: Request[] = []
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (input, init) => {
      const sent = new Request(input, init)
      if (sent.method === 'POST')
        requests.push(sent)
      return sent.method === 'POST' ? new Response(new Uint8Array([1]), { headers: { 'content-type': 'audio/mpeg' } }) : Response.json({ data: [] })
    }))
    await addConfigured('first', 'first.example.com', 'one')
    const second = await addConfigured('second', 'second.example.com', 'two')

    const output = useSpeechStore().createOutput({ sessionId: 'session-1', turnId: 'turn-1' }, { provider: second, model: '', voice_id: '' }, { playback: {} as never }, {} as AudioContext)
    if (!('synthesize' in output))
      throw new Error('A custom provider must synthesize each segment')
    await output.synthesize(request, new AbortController().signal)

    expect(requests).toHaveLength(1)
    expect(requests[0]!.url).toBe('https://second.example.com/v1/audio/speech')
    expect(requests[0]!.headers.get('authorization')).toBe('Bearer second-key')
    const body = await requests[0]!.json()
    expect(body).toMatchObject({ model: 'second-model', voice: 'two' })
    // The name is for the interface only. A strict server rejects unknown fields.
    expect(body).not.toHaveProperty('displayName')
  })

  it('accepts a typed voice for an added provider, which has no voice catalog', async () => {
    const id = await addConfigured('first', 'first.example.com', 'one')
    const speech = useSpeechStore()
    await speech.selectProviderModel(id, 'first-model', 'one')
    await speech.ensureActiveSpeechVoice()

    expect(speech.configured).toBe(true)
    expect(speech.activeSpeechVoice).toMatchObject({ id: 'one', provider: id })
  })

  // A provider from another device arrives without a status, so the startup check must cover its id.
  it('checks added providers at startup', async () => {
    const id = await addConfigured('first', 'first.example.com', 'one')
    useProviderConfigStore().setProviderStatus(id, 'unconfigured')
    useProviderStore().providerRuntimeState = {}

    await useProviderStore().refreshListedProviderValidation()

    expect(useProviderConfigStore().providers[id]?.status).toBe('configured')
  })

  it('removes only the chosen provider and stops selecting it', async () => {
    const first = await addConfigured('first', 'first.example.com', 'one')
    const second = await addConfigured('second', 'second.example.com', 'two')
    await useSpeechStore().selectProviderModel(first, 'first-model', 'one')

    await useCustomSpeechProviders().remove(first)

    expect(useProviderConfigStore().providers[first]).toBeUndefined()
    expect(useProviderConfigStore().providers[second]?.status).toBe('configured')
    expect(useSpeechStore().activeSpeechProvider).not.toBe(first)
  })
})

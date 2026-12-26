/** The definition of every custom speech provider. It is also the id of the built-in one. */
export const OPENAI_COMPATIBLE_SPEECH_PROVIDER_ID = 'openai-compatible-audio-speech'

/** The model and the voice that a custom speech provider starts with. */
export const OPENAI_COMPATIBLE_SPEECH_DEFAULTS = {
  model: 'tts-1',
  voice: 'alloy',
} as const

/**
 * The name that the user gave a provider, or `undefined` when it has none.
 * The name is in the provider config, so it syncs with the account.
 */
export function providerDisplayNameOf(config: Record<string, unknown> | undefined): string | undefined {
  const name = config?.displayName
  return typeof name === 'string' && name.trim() ? name.trim() : undefined
}

/**
 * Names a new provider after its type, with the first number from 2 that no other provider uses.
 *
 * @example
 * nextProviderName('OpenAI Compatible', ['OpenAI Compatible', 'OpenAI Compatible 2'])
 * // => 'OpenAI Compatible 3'
 */
export function nextProviderName(typeName: string, usedNames: Iterable<string>): string {
  const used = new Set(usedNames)
  let number = 2
  while (used.has(`${typeName} ${number}`))
    number++
  return `${typeName} ${number}`
}

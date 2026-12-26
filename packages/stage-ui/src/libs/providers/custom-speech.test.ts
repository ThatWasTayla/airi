import { describe, expect, it } from 'vitest'

import { nextProviderName, providerDisplayNameOf } from './custom-speech'

describe('providerDisplayNameOf', () => {
  it('returns the trimmed name', () => {
    expect(providerDisplayNameOf({ displayName: ' Kitchen voice ' })).toBe('Kitchen voice')
  })

  it('treats a missing or blank name as no name', () => {
    expect(providerDisplayNameOf(undefined)).toBeUndefined()
    expect(providerDisplayNameOf({ displayName: ' ' })).toBeUndefined()
  })
})

describe('nextProviderName', () => {
  it('uses the first free number', () => {
    expect(nextProviderName('Custom', ['Custom'])).toBe('Custom 2')
    expect(nextProviderName('Custom', ['Custom', 'Custom 2', 'Custom 4'])).toBe('Custom 3')
  })
})

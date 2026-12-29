import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const { culqiConfig, culqiKeys, culqiModeOf, defaultCulqiMode } = await import('./culqi')

describe('Culqi keys: test and live side by side', () => {
  const both = { CULQI_TEST_PUBLIC_KEY: 'pk_test_a', CULQI_TEST_SECRET_KEY: 'sk_test_a', CULQI_LIVE_PUBLIC_KEY: 'pk_live_b', CULQI_LIVE_SECRET_KEY: 'sk_live_b' }

  it('reads both pairs; the platform is live once its keys are set', () => {
    expect(culqiKeys(both)).toEqual({ test: { mode: 'test', publicKey: 'pk_test_a', secretKey: 'sk_test_a' }, live: { mode: 'live', publicKey: 'pk_live_b', secretKey: 'sk_live_b' } })
    expect(defaultCulqiMode(both)).toBe('live')
    expect(culqiConfig(null, both)?.secretKey).toBe('sk_live_b')
    expect(culqiConfig('test', both)?.secretKey).toBe('sk_test_a')
  })

  it('the older CULQI_PUBLIC_KEY / CULQI_SECRET_KEY fill the slot their prefix says', () => {
    const legacy = { CULQI_PUBLIC_KEY: 'pk_test_x', CULQI_SECRET_KEY: 'sk_test_x' }
    expect(culqiKeys(legacy)).toEqual({ test: { mode: 'test', publicKey: 'pk_test_x', secretKey: 'sk_test_x' } })
    // Only test keys: everyone pays in test, as before Culqi goes live.
    expect(defaultCulqiMode(legacy)).toBe('test')
    expect(culqiConfig('live', legacy)).toBeNull()
    // The new variables win over the old ones.
    expect(culqiKeys({ ...legacy, CULQI_TEST_PUBLIC_KEY: 'pk_test_n', CULQI_TEST_SECRET_KEY: 'sk_test_n' }).test?.secretKey).toBe('sk_test_n')
  })

  it('a pair must match: a live key in the test slot, or mixed modes, are ignored', () => {
    expect(culqiKeys({ CULQI_TEST_PUBLIC_KEY: 'pk_live_b', CULQI_TEST_SECRET_KEY: 'sk_live_b' })).toEqual({})
    expect(culqiKeys({ CULQI_PUBLIC_KEY: 'pk_test_x', CULQI_SECRET_KEY: 'sk_live_x' })).toEqual({})
    expect(defaultCulqiMode({})).toBeNull()
  })

  it('every Culqi id carries its mode', () => {
    expect(culqiModeOf('cus_test_1')).toBe('test')
    expect(culqiModeOf('chr_live_Ab9')).toBe('live')
    expect(culqiModeOf('tkn_test_abc')).toBe('test')
    expect(culqiModeOf('mp_123')).toBeNull()
    expect(culqiModeOf(null)).toBeNull()
  })
})

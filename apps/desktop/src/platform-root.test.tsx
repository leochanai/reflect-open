import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const core = vi.hoisted(() => ({
  getAppPlatform: vi.fn(() => Promise.resolve('ios')),
  hasBridge: vi.fn(() => false),
  isMobilePlatform: vi.fn((platform: string) => platform === 'ios' || platform === 'android'),
}))
const installDevBridge = vi.hoisted(() => vi.fn<() => Promise<void>>())

vi.mock('@reflect/core', () => core)
vi.mock('@/dev/install-dev-bridge', () => ({ installDevBridge }))
vi.mock('@/lib/mobile-boot-warm', () => ({ warmMobileStorage: vi.fn() }))

beforeEach(() => {
  vi.resetModules()
  vi.clearAllMocks()
  core.hasBridge.mockReturnValue(false)
  window.history.replaceState({}, '', '/?platform=ios')
})

afterEach(() => {
  window.history.replaceState({}, '', '/')
})

describe('preparePlatformRoot', () => {
  it('does not settle until the requested mobile dev bridge is installed', async () => {
    let releaseInstallation: (() => void) | undefined
    installDevBridge.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          releaseInstallation = resolve
        }),
    )
    const { preparePlatformRoot } = await import('@/platform-root')

    const preparation = preparePlatformRoot()
    expect(preparation).not.toBeNull()
    await vi.waitFor(() => expect(installDevBridge).toHaveBeenCalledWith('ios'))

    let settled = false
    void preparation?.then(() => {
      settled = true
    })
    await Promise.resolve()
    expect(settled).toBe(false)

    releaseInstallation?.()
    await preparation
    expect(settled).toBe(true)
  })

  it('needs no asynchronous preparation without a mobile override', async () => {
    window.history.replaceState({}, '', '/')
    const { preparePlatformRoot } = await import('@/platform-root')

    expect(preparePlatformRoot()).toBeNull()
    expect(installDevBridge).not.toHaveBeenCalled()
  })

  it('settles a failed dev install so startup can use the desktop fallback', async () => {
    const failure = new Error('wasm unavailable')
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    installDevBridge.mockRejectedValue(failure)
    try {
      const { preparePlatformRoot } = await import('@/platform-root')

      await expect(preparePlatformRoot()).resolves.toBeUndefined()
      expect(consoleError).toHaveBeenCalledWith('[dev-bridge] install failed:', failure)
    } finally {
      consoleError.mockRestore()
    }
  })
})

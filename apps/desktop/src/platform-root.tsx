import { lazy, Suspense, useEffect, useState, type ReactElement } from 'react'
import { getAppPlatform, hasBridge, isMobilePlatform, type AppPlatform } from '@reflect/core'
import { warmMobileStorage } from '@/lib/mobile-boot-warm'

const DesktopRoot = lazy(() =>
  import('@/desktop-root').then((module) => ({ default: module.DesktopRoot })),
)
const MobileRoot = lazy(() =>
  import('@/mobile/mobile-root').then((module) => ({ default: module.MobileRoot })),
)

// The platform IPC round-trip is a build-time constant (the Rust shell's
// compile-time platform tag), so it is resolved once and memoized. It must be
// created lazily — at module-evaluation time `installTauriBridge()` in
// main.tsx has not run yet (imports evaluate before the importing module's
// body), so a module-scope `hasBridge()` check is always false and would pin
// every shell, including iOS, to the desktop tree.
let platformPromise: Promise<AppPlatform> | undefined

function resolveAppPlatform(): Promise<AppPlatform> {
  platformPromise ??= getAppPlatform().catch(() => 'desktop' as AppPlatform)
  return platformPromise
}

/**
 * Head start for the boot-critical path, called from `main.tsx` right after
 * the bridge installs — before React's first render reaches the lazy gate
 * below. Resolves the platform IPC and starts fetching the matching surface
 * chunk immediately (the dynamic imports here and in the `lazy()` factories
 * dedupe to one chunk load); on mobile it also kicks the slow
 * iCloud-container resolve so it overlaps the chunk eval and the settings
 * read (see `mobile-boot-warm.ts`). No-op in plain-browser dev: with no
 * bridge the desktop tree renders directly, and the `?platform=ios`
 * override installs its own bridge first.
 */
export function warmPlatformRoot(): void {
  if (!hasBridge()) {
    return
  }
  void resolveAppPlatform().then((platform) => {
    if (isMobilePlatform(platform)) {
      warmMobileStorage()
      void import('@/mobile/mobile-root')
    } else {
      void import('@/desktop-root')
    }
  })
}

// Dev-only escape hatch: `?platform=ios` (or `android`) in a plain browser
// forces the mobile tree, backed by the in-memory dev bridge, so mobile UI
// work is visible without an iOS build. Statically false in production
// builds, so the check and the dev-bridge chunk are both dead code there.
const devPlatformOverride: AppPlatform | null = import.meta.env.DEV
  ? readDevPlatformOverride()
  : null

function readDevPlatformOverride(): AppPlatform | null {
  const requested = new URLSearchParams(window.location.search).get('platform')
  return requested === 'ios' || requested === 'android' ? requested : null
}

/**
 * Install the plain-browser mobile bridge before app-wide providers mount.
 * SettingsProvider reads bridge availability during its first render, so
 * installing this bridge from PlatformRoot's effect is too late: settings
 * hydration has already settled as unavailable by then. Native shells and
 * ordinary desktop browser development require no asynchronous preparation.
 */
export function preparePlatformRoot(): Promise<void> | null {
  if (!import.meta.env.DEV || devPlatformOverride === null || hasBridge()) {
    return null
  }

  return import('@/dev/install-dev-bridge')
    .then((module) => module.installDevBridge(devPlatformOverride))
    .catch((cause: unknown) => {
      // Dev-only path: fail loud and let the mount continue without a bridge;
      // PlatformRoot will then use the ordinary desktop browser fallback.
      console.error('[dev-bridge] install failed:', cause)
    })
}

/**
 * The Plan 19 root gate: one bundle, two surface trees. The shell reports
 * which platform it was built for and the matching tree loads as a lazy
 * chunk — desktop chrome never reaches the mobile critical path, and vice
 * versa. Plain-browser dev (no Tauri bridge) gets the desktop tree, unless
 * `?platform=ios` forces the mobile tree over the dev bridge (dev builds only).
 */
export function PlatformRoot(): ReactElement {
  // `preparePlatformRoot()` installs any requested dev bridge before this
  // component (and its outer providers) mounts. With no bridge, start on the
  // desktop browser tree directly; otherwise resolve the reported platform.
  const [platform, setPlatform] = useState<AppPlatform | null>(() =>
    hasBridge() ? null : 'desktop',
  )

  useEffect(() => {
    let active = true
    if (!hasBridge()) {
      return
    }
    void resolveAppPlatform().then((resolved) => {
      if (active) {
        setPlatform(resolved)
      }
    })
    return () => {
      active = false
    }
  }, [])

  if (platform === null) {
    return <div className="h-screen w-screen" />
  }

  return (
    <Suspense fallback={<div className="h-screen w-screen" />}>
      {isMobilePlatform(platform) ? <MobileRoot platform={platform} /> : <DesktopRoot />}
    </Suspense>
  )
}

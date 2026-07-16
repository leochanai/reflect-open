import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/query-client'
import { registerAppCommands } from '@/lib/commands/app-commands'
import { initializeExceptionTelemetry } from '@/lib/exception-telemetry'
import { installNativeMenu } from '@/lib/native-menu/menu'
import { installTauriBridge } from '@/lib/tauri-bridge'
import { DEFAULT_APP_LANGUAGE, applyAppLanguage } from '@/i18n/i18n'
import { LocaleProvider } from '@/i18n/locale-provider'
import { PlatformRoot, preparePlatformRoot, warmPlatformRoot } from '@/platform-root'
import { EditorFullWidthEffect } from '@/providers/editor-full-width'
import { EditorTextSizeEffect } from '@/providers/editor-text-size'
import { SettingsProvider } from '@/providers/settings-provider'
import { ThemeProvider } from '@/providers/theme-provider'
import '@/styles/index.css'

const reactRootOptions = initializeExceptionTelemetry()
installTauriBridge()
// The product default is visible on the first React render. Settings hydration
// may then apply an explicit English preference through LocaleProvider.
applyAppLanguage(DEFAULT_APP_LANGUAGE)
registerAppCommands()
installNativeMenu().catch((cause: unknown) => {
  console.error('failed to install the native menu', cause)
})

const rootElement = document.getElementById('root')
if (!rootElement) {
  throw new Error('Root element #root was not found')
}

function mountApplication(container: HTMLElement): void {
  // Start the platform resolve + surface-chunk fetch (and, on mobile, the
  // storage resolve) before React reaches the lazy gate.
  warmPlatformRoot()

  // Platform-neutral providers only — everything desktop- or mobile-specific
  // (update checks, drag region, graph bootstrap mode) lives inside the lazy
  // trees behind the PlatformRoot gate (Plan 19).
  createRoot(container, reactRootOptions).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <SettingsProvider>
          <LocaleProvider>
            <EditorFullWidthEffect />
            <EditorTextSizeEffect />
            <ThemeProvider>
              <PlatformRoot />
            </ThemeProvider>
          </LocaleProvider>
        </SettingsProvider>
      </QueryClientProvider>
    </StrictMode>,
  )
}

// The mobile plain-browser harness installs an asynchronous dev bridge. It
// must settle before SettingsProvider's first render; native and ordinary
// desktop starts remain synchronous.
const platformPreparation = preparePlatformRoot()
if (platformPreparation === null) {
  mountApplication(rootElement)
} else {
  void platformPreparation.then(() => mountApplication(rootElement))
}

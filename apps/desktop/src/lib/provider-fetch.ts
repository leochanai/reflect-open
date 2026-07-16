import { fetch as tauriFetch } from '@tauri-apps/plugin-http'
import { hasBridge } from '@reflect/core'

/**
 * The transport for direct app → AI-provider calls (BYOK, Plan 10). Inside
 * the Tauri shell this is the HTTP plugin's fetch — requests go out from the
 * Rust side, so webview CORS doesn't apply (OpenAI's API sends no CORS
 * headers and would be unreachable from the webview otherwise). The allowed
 * origins are scoped in `src-tauri/capabilities/default.json`: HTTPS plus
 * cleartext loopback for user-approved local endpoints. In plain-browser dev
 * there is no shell, so this falls back to the global fetch.
 */
export function providerFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  // The plain-browser mobile harness installs an in-memory IPC bridge, so
  // bridge presence alone is not proof that the native HTTP plugin exists.
  // Its dev-only console handle is installed before providers mount and is
  // compiled out of production; test bridges intentionally remain native-
  // shaped so their HTTP-plugin mocks keep exercising the production path.
  const hasBrowserDevBridge = import.meta.env.DEV && '__reflectDev' in window
  if (!hasBridge() || hasBrowserDevBridge) return fetch(input, init)

  // The HTTP plugin uses reqwest rather than the Web Fetch redirect policy.
  // Translate Fetch's strict mode so an AI endpoint cannot redirect an
  // authenticated/content-bearing HTTPS request onto an unapproved HTTP host.
  const tauriInit = init?.redirect === 'error' ? { ...init, maxRedirections: 0 } : init
  return tauriFetch(input, tauriInit)
}

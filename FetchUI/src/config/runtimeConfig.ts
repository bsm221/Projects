export type RuntimeConfig = {
  apiBaseUrl: string

  // Session UX (optional overrides)
  sessionPromptSeconds?: number     // default 120
  sessionGraceSeconds?: number      // default 60

  // API client behavior (optional)
  apiTimeoutMs?: number             // default 30000

  // Connectivity banner (optional)
  connectivityBannerEnabled?: boolean  // default true
  connectivityPingPath?: string        // default "/"
}

let cachedConfig: RuntimeConfig | null = null

export async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  if (cachedConfig) return cachedConfig

  // Works even if app is hosted under a sub-path (e.g. /fetchui/)
  const base = import.meta.env.BASE_URL || '/'
  const url = new URL('runtime-config.json', window.location.origin + base)

  const res = await fetch(url.toString(), { cache: 'no-store' })
  if (!res.ok) {
    throw new Error(`Failed to load runtime-config.json (${res.status})`)
  }

  cachedConfig = (await res.json()) as RuntimeConfig
  return cachedConfig
}

export function getRuntimeConfig(): RuntimeConfig {
  if (!cachedConfig) {
    throw new Error('Runtime config not loaded yet. Call loadRuntimeConfig() first.')
  }
  return cachedConfig
}

export function getRuntimeConfigWithDefaults() {
  const c = getRuntimeConfig()
  return {
    apiBaseUrl: c.apiBaseUrl,
    sessionPromptSeconds: c.sessionPromptSeconds ?? 120,
    sessionGraceSeconds: c.sessionGraceSeconds ?? 60,
    apiTimeoutMs: c.apiTimeoutMs ?? 30000,
    connectivityBannerEnabled: c.connectivityBannerEnabled ?? true,
    connectivityPingPath: c.connectivityPingPath ?? '/'
  }
}
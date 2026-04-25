import { getRuntimeConfig } from '../config/runtimeConfig'

export function getApiBaseUrl(): string {
  return getRuntimeConfig().apiBaseUrl
}

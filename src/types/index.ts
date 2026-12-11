export interface FetchOptions {
  url: string
  destination?: string
  branch?: string
  tag?: string
  commit?: string
  token?: string
  shallow?: boolean
  depth?: number
}

export interface FetchResult {
  success: boolean
  path: string
  operation: 'clone' | 'fetch'
  branch?: string
  commit?: string
  message?: string
}

export interface AuthConfig {
  method: 'ssh' | 'https' | 'https-pat'
  url: string
  token?: string
}

export interface GitExecutorOptions {
  cwd?: string
  timeout?: number
  env?: NodeJS.ProcessEnv
}

export interface GitExecutorResult {
  stdout: string
  stderr: string
  exitCode: number
}
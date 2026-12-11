import { AuthConfig, FetchOptions } from '../types'
import { AuthError } from '../errors/fetch-errors'
import { logAuthConfig, logger } from './logger'

const SSH_URL_PATTERN = /^git@([^:]+):(.+)$/
const HTTPS_URL_PATTERN = /^https?:\/\/([^/]+)\/(.+)$/
const GIT_PROTOCOL_PATTERN = /^git:\/\/([^/]+)\/(.+)$/

export class AuthResolver {
  private readonly tokenEnvVars = ['GIT_TOKEN', 'GITHUB_TOKEN', 'GITLAB_TOKEN', 'BITBUCKET_TOKEN']

  resolve(url: string, options: FetchOptions = {}): AuthConfig {
    const token = options.token || this.getTokenFromEnv()

    if (this.isSshUrl(url)) {
      return this.resolveSsh(url)
    }

    if (this.isHttpsUrl(url)) {
      return this.resolveHttps(url, token)
    }

    if (this.isGitProtocolUrl(url)) {
      return this.resolveGitProtocol(url)
    }

    throw new AuthError(`Unsupported URL format: ${url}`)
  }

  private isSshUrl(url: string): boolean {
    return SSH_URL_PATTERN.test(url) || url.startsWith('ssh://')
  }

  private isHttpsUrl(url: string): boolean {
    return HTTPS_URL_PATTERN.test(url)
  }

  private isGitProtocolUrl(url: string): boolean {
    return GIT_PROTOCOL_PATTERN.test(url)
  }

  private resolveSsh(url: string): AuthConfig {
    const config: AuthConfig = {
      method: 'ssh',
      url
    }
    logAuthConfig(config)
    logger.debug({ url }, 'Resolved SSH authentication')
    return config
  }

  private resolveHttps(url: string, token?: string): AuthConfig {
    if (token) {
      const authenticatedUrl = this.injectTokenIntoUrl(url, token)
      const config: AuthConfig = {
        method: 'https-pat',
        url: authenticatedUrl,
        token
      }
      logAuthConfig(config)
      logger.debug({ url: this.redactUrl(url) }, 'Resolved HTTPS with PAT authentication')
      return config
    }

    const config: AuthConfig = {
      method: 'https',
      url
    }
    logAuthConfig(config)
    logger.debug({ url }, 'Resolved HTTPS authentication (no token, using credential helper)')
    return config
  }

  private resolveGitProtocol(url: string): AuthConfig {
    const config: AuthConfig = {
      method: 'https',
      url: url.replace('git://', 'https://')
    }
    logAuthConfig(config)
    logger.debug({ url }, 'Resolved git:// protocol, upgraded to https://')
    return config
  }

  private injectTokenIntoUrl(url: string, token: string): string {
    const match = url.match(HTTPS_URL_PATTERN)
    if (!match) {
      throw new AuthError(`Invalid HTTPS URL format: ${url}`)
    }
    const [, host, path] = match
    return `https://${token}@${host}/${path}`
  }

  private getTokenFromEnv(): string | undefined {
    for (const envVar of this.tokenEnvVars) {
      const token = process.env[envVar]
      if (token) {
        logger.debug({ envVar }, 'Found token in environment variable')
        return token
      }
    }
    return undefined
  }

  private redactUrl(url: string): string {
    return url.replace(/https?:\/\/[^:\/\s]+:[^@\/\s]+@/, 'https://[REDACTED]@')
  }

  getAuthEnv(config: AuthConfig): NodeJS.ProcessEnv {
    const env: NodeJS.ProcessEnv = {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
      GIT_ASKPASS: 'echo'
    }

    if (config.method === 'https-pat' && config.token) {
      env.GIT_ASKPASS = 'echo'
      env.GIT_PASSWORD = config.token
    }

    return env
  }
}

export const authResolver = new AuthResolver()
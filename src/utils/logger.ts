import pino from 'pino'
import { FetchOptions, AuthConfig } from '../types'

const REDACTED = '[REDACTED]'

const secretPatterns = [
  /gh[pousr]_[A-Za-z0-9_]{36,}/g,
  /github_pat_[A-Za-z0-9_]{82,}/g,
  /gitlab_pat_[A-Za-z0-9_]{64,}/g,
  /glpat-[A-Za-z0-9_]{20,}/g,
  /bitbucket_pat_[A-Za-z0-9_]{64,}/g,
  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}:/g,
  /https?:\/\/[^:\/\s]+:[^@\/\s]+@/g,
  /ssh-rsa\s+[A-Za-z0-9+/]+={0,2}/g,
  /ssh-ed25519\s+[A-Za-z0-9+/]+={0,2}/g,
  /-----BEGIN (RSA|OPENSSH|DSA|EC) PRIVATE KEY-----[\s\S]*?-----END (RSA|OPENSSH|DSA|EC) PRIVATE KEY-----/g
]

function redactSecrets(text: string): string {
  let result = text
  for (const pattern of secretPatterns) {
    result = result.replace(pattern, REDACTED)
  }
  return result
}

function redactObject(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      const lowerKey = key.toLowerCase()
      if (
        lowerKey.includes('token') ||
        lowerKey.includes('password') ||
        lowerKey.includes('secret') ||
        lowerKey.includes('key') ||
        lowerKey.includes('auth') ||
        lowerKey.includes('pat')
      ) {
        result[key] = REDACTED
      } else {
        result[key] = redactSecrets(value)
      }
    } else if (typeof value === 'object' && value !== null) {
      result[key] = redactObject(value as Record<string, unknown>)
    } else {
      result[key] = value
    }
  }
  return result
}

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  redact: {
    paths: [
      '*.token',
      '*.password',
      '*.secret',
      '*.key',
      '*.auth',
      '*.pat',
      'env.GIT_TOKEN',
      'env.GITHUB_TOKEN',
      'env.GITLAB_TOKEN'
    ],
    censor: REDACTED
  },
  transport:
    process.env.NODE_ENV !== 'production'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname'
          }
        }
      : undefined
})

export function createChildLogger(bindings: Record<string, unknown>): pino.Logger {
  return logger.child(redactObject(bindings))
}

export function logFetchOptions(options: FetchOptions): void {
  logger.info({ options: redactObject(options as Record<string, unknown>) }, 'Fetch operation started')
}

export function logAuthConfig(config: AuthConfig): void {
  logger.debug({ auth: redactObject(config as Record<string, unknown>) }, 'Auth config resolved')
}

export function logGitCommand(command: string, args: string[]): void {
  const sanitizedArgs = args.map(arg => redactSecrets(arg))
  logger.debug({ command, args: sanitizedArgs }, 'Executing git command')
}

export function logResult(result: { success: boolean; path: string; operation: string }): void {
  if (result.success) {
    logger.info({ path: result.path, operation: result.operation }, 'Fetch operation completed')
  } else {
    logger.error({ path: result.path, operation: result.operation }, 'Fetch operation failed')
  }
}
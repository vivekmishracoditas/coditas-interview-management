import { spawn, SpawnOptions } from 'child_process'
import { GitExecutorOptions, GitExecutorResult } from '../types'
import { GitError } from '../errors/fetch-errors'
import { logGitCommand, logger } from './logger'

const DEFAULT_TIMEOUT = 30000
const REDACTED = '[REDACTED]'

const secretPatterns = [
  /gh[pousr]_[A-Za-z0-9_]{36,}/g,
  /github_pat_[A-Za-z0-9_]{82,}/g,
  /gitlab_pat_[A-Za-z0-9_]{64,}/g,
  /glpat-[A-Za-z0-9_]{20,}/g,
  /bitbucket_pat_[A-Za-z0-9_]{64,}/g,
  /https?:\/\/[^:\/\s]+:[^@\/\s]+@/g
]

function redactSecrets(text: string): string {
  let result = text
  for (const pattern of secretPatterns) {
    result = result.replace(pattern, REDACTED)
  }
  return result
}

function sanitizeArgs(args: string[]): string[] {
  return args.map(arg => redactSecrets(arg))
}

function sanitizeEnv(env: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const sanitized: NodeJS.ProcessEnv = {}
  for (const [key, value] of Object.entries(env)) {
    if (value && typeof value === 'string') {
      const lowerKey = key.toLowerCase()
      if (
        lowerKey.includes('token') ||
        lowerKey.includes('password') ||
        lowerKey.includes('secret') ||
        lowerKey.includes('key') ||
        lowerKey.includes('auth') ||
        lowerKey.includes('pat')
      ) {
        sanitized[key] = REDACTED
      } else {
        sanitized[key] = value
      }
    } else {
      sanitized[key] = value
    }
  }
  return sanitized
}

export class GitExecutor {
  private readonly defaultOptions: Required<GitExecutorOptions>

  constructor(options: GitExecutorOptions = {}) {
    this.defaultOptions = {
      cwd: options.cwd || process.cwd(),
      timeout: options.timeout || DEFAULT_TIMEOUT,
      env: options.env || { ...process.env }
    }
  }

  async execute(command: string, args: string[], options: GitExecutorOptions = {}): Promise<GitExecutorResult> {
    const mergedOptions: SpawnOptions = {
      cwd: options.cwd || this.defaultOptions.cwd,
      env: { ...this.defaultOptions.env, ...options.env },
      timeout: options.timeout || this.defaultOptions.timeout,
      windowsHide: true,
      shell: false
    }

    logGitCommand(command, args)

    return new Promise((resolve, reject) => {
      const child = spawn(command, args, mergedOptions)

      let stdout = ''
      let stderr = ''

      child.stdout?.on('data', (data: Buffer) => {
        stdout += data.toString()
      })

      child.stderr?.on('data', (data: Buffer) => {
        stderr += data.toString()
      })

      child.on('error', (error: Error) => {
        if (error.name === 'TimeoutError' || error.message.includes('timeout')) {
          reject(new GitError(`Git command timed out after ${mergedOptions.timeout}ms`, command, -1, error))
        } else {
          reject(new GitError(`Git command failed to spawn: ${error.message}`, command, -1, error))
        }
      })

      child.on('close', (exitCode: number | null) => {
        const sanitizedStdout = redactSecrets(stdout)
        const sanitizedStderr = redactSecrets(stderr)

        if (exitCode !== 0) {
          const error = new GitError(
            `Git command failed with exit code ${exitCode}: ${sanitizedStderr}`,
            command,
            exitCode ?? -1
          )
          logger.error(
            { command, args: sanitizeArgs(args), exitCode, stderr: sanitizedStderr },
            'Git command failed'
          )
          reject(error)
        } else {
          logger.debug({ command, args: sanitizeArgs(args), stdout: sanitizedStdout }, 'Git command succeeded')
          resolve({
            stdout: sanitizedStdout,
            stderr: sanitizedStderr,
            exitCode: exitCode ?? 0
          })
        }
      })
    })
  }

  async executeWithAuth(
    command: string,
    args: string[],
    authEnv: NodeJS.ProcessEnv,
    options: GitExecutorOptions = {}
  ): Promise<GitExecutorResult> {
    const mergedEnv = { ...this.defaultOptions.env, ...authEnv, ...options.env }
    return this.execute(command, args, { ...options, env: mergedEnv })
  }
}

export const gitExecutor = new GitExecutor()
import { join } from 'path'
import { existsSync } from 'fs'
import { FetchOptions, FetchResult, AuthConfig } from '../types'
import { GitExecutor, gitExecutor } from './git-executor'
import { AuthResolver, authResolver } from './auth-resolver'
import { Validator, validator } from './validator'
import { ValidationError, GitError, NetworkError, RepositoryError } from '../errors/fetch-errors'
import { logFetchOptions, logResult, logger } from './logger'

export class FetchService {
  private readonly gitExecutor: GitExecutor
  private readonly authResolver: AuthResolver
  private readonly validator: Validator

  constructor(
    gitExecutor: GitExecutor = gitExecutor,
    authResolver: AuthResolver = authResolver,
    validator: Validator = validator
  ) {
    this.gitExecutor = gitExecutor
    this.authResolver = authResolver
    this.validator = validator
  }

  async fetch(options: FetchOptions): Promise<FetchResult> {
    logFetchOptions(options)
    this.validator.validateOptions(options)

    const destination = this.validator.validateDestination(options.destination, options.url)
    const authConfig = this.authResolver.resolve(options.url, options)
    const authEnv = this.authResolver.getAuthEnv(authConfig)

    const isExistingRepo = existsSync(destination) && existsSync(join(destination, '.git'))

    if (isExistingRepo) {
      return this.fetchExisting(destination, authConfig, authEnv, options)
    }

    return this.cloneNew(destination, authConfig, authEnv, options)
  }

  private async cloneNew(
    destination: string,
    authConfig: AuthConfig,
    authEnv: NodeJS.ProcessEnv,
    options: FetchOptions
  ): Promise<FetchResult> {
    const args = ['clone', '--origin', 'origin']

    if (options.shallow) {
      args.push('--depth', String(options.depth || 1))
    }

    if (options.branch) {
      args.push('--branch', options.branch)
    }

    args.push(authConfig.url, destination)

    try {
      await this.gitExecutor.executeWithAuth('git', args, authEnv)
    } catch (error) {
      if (error instanceof GitError) {
        if (error.exitCode === 128 && error.message.includes('already exists')) {
          throw new RepositoryError(`Destination already exists: ${destination}`, error)
        }
        if (error.message.includes('Authentication failed') || error.message.includes('Permission denied')) {
          throw new NetworkError(`Authentication failed for ${authConfig.url}`, error)
        }
        if (error.message.includes('Could not resolve host') || error.message.includes('Connection timed out')) {
          throw new NetworkError(`Network error: ${error.message}`, error)
        }
      }
      throw error
    }

    if (options.tag || options.commit) {
      await this.checkoutRef(destination, options.tag || options.commit!, authEnv)
    }

    await this.verifyRepository(destination)

    const branch = await this.getCurrentBranch(destination)
    const commit = await this.getCurrentCommit(destination)

    const result: FetchResult = {
      success: true,
      path: destination,
      operation: 'clone',
      branch,
      commit,
      message: `Successfully cloned repository to ${destination}`
    }

    logResult(result)
    return result
  }

  private async fetchExisting(
    destination: string,
    authConfig: AuthConfig,
    authEnv: NodeJS.ProcessEnv,
    options: FetchOptions
  ): Promise<FetchResult> {
    await this.validator.validateExistingRepo(destination)

    await this.gitExecutor.executeWithAuth('git', ['fetch', '--all', '--prune'], authEnv, { cwd: destination })

    if (options.branch) {
      await this.checkoutRef(destination, options.branch, authEnv)
    } else if (options.tag) {
      await this.checkoutRef(destination, options.tag, authEnv)
    } else if (options.commit) {
      await this.checkoutRef(destination, options.commit, authEnv)
    } else {
      await this.fastForwardCurrentBranch(destination, authEnv)
    }

    await this.verifyRepository(destination)

    const branch = await this.getCurrentBranch(destination)
    const commit = await this.getCurrentCommit(destination)

    const result: FetchResult = {
      success: true,
      path: destination,
      operation: 'fetch',
      branch,
      commit,
      message: `Successfully fetched updates in ${destination}`
    }

    logResult(result)
    return result
  }

  private async checkoutRef(destination: string, ref: string, authEnv: NodeJS.ProcessEnv): Promise<void> {
    try {
      await this.gitExecutor.executeWithAuth('git', ['checkout', ref], authEnv, { cwd: destination })
    } catch (error) {
      if (error instanceof GitError) {
        try {
          await this.gitExecutor.executeWithAuth('git', ['fetch', 'origin', ref], authEnv, { cwd: destination })
          await this.gitExecutor.executeWithAuth('git', ['checkout', 'FETCH_HEAD'], authEnv, { cwd: destination })
        } catch {
          throw new RepositoryError(`Failed to checkout ${ref}: ${error.message}`, error)
        }
      }
      throw error
    }
  }

  private async fastForwardCurrentBranch(destination: string, authEnv: NodeJS.ProcessEnv): Promise<void> {
    try {
      const { stdout } = await this.gitExecutor.executeWithAuth('git', ['rev-parse', '--abbrev-ref', 'HEAD'], authEnv, {
        cwd: destination
      })
      const currentBranch = stdout.trim()

      if (currentBranch && currentBranch !== 'HEAD') {
        await this.gitExecutor.executeWithAuth(
          'git',
          ['merge', '--ff-only', `origin/${currentBranch}`],
          authEnv,
          { cwd: destination }
        )
      }
    } catch {
      logger.debug({ path: destination }, 'Could not fast-forward, repository may be in detached HEAD state')
    }
  }

  private async verifyRepository(destination: string): Promise<void> {
    try {
      await this.gitExecutor.execute('git', ['fsck', '--strict'], { cwd: destination })
    } catch (error) {
      if (error instanceof GitError) {
        logger.warn({ path: destination, error: error.message }, 'Repository verification failed')
        try {
          await this.gitExecutor.execute('git', ['rev-parse', 'HEAD'], { cwd: destination })
        } catch {
          throw new RepositoryError(`Repository verification failed: ${error.message}`, error)
        }
      }
      throw error
    }
  }

  private async getCurrentBranch(destination: string): Promise<string | undefined> {
    try {
      const { stdout } = await this.gitExecutor.execute('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
        cwd: destination
      })
      const branch = stdout.trim()
      return branch !== 'HEAD' ? branch : undefined
    } catch {
      return undefined
    }
  }

  private async getCurrentCommit(destination: string): Promise<string | undefined> {
    try {
      const { stdout } = await this.gitExecutor.execute('git', ['rev-parse', 'HEAD'], { cwd: destination })
      return stdout.trim()
    } catch {
      return undefined
    }
  }
}

export const fetchService = new FetchService()
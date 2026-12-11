import { join, resolve, basename } from 'path'
import { existsSync, statSync } from 'fs'
import { FetchOptions } from '../types'
import { ValidationError } from '../errors/fetch-errors'
import { gitExecutor } from './git-executor'
import { logger } from './logger'

const SSH_URL_PATTERN = /^git@([^:]+):(.+)$/
const HTTPS_URL_PATTERN = /^https?:\/\/([^/]+)\/(.+)$/
const GIT_PROTOCOL_PATTERN = /^git:\/\/([^/]+)\/(.+)$/

export class Validator {
  validateUrl(url: string): void {
    if (!url || typeof url !== 'string') {
      throw new ValidationError('URL is required and must be a string')
    }

    const trimmed = url.trim()
    if (!trimmed) {
      throw new ValidationError('URL cannot be empty')
    }

    if (
      !SSH_URL_PATTERN.test(trimmed) &&
      !HTTPS_URL_PATTERN.test(trimmed) &&
      !GIT_PROTOCOL_PATTERN.test(trimmed) &&
      !trimmed.startsWith('ssh://')
    ) {
      throw new ValidationError(
        `Invalid URL format: ${trimmed}. Supported formats: SSH (git@host:path), HTTPS (https://host/path), git://`
      )
    }

    if (HTTPS_URL_PATTERN.test(trimmed) || GIT_PROTOCOL_PATTERN.test(trimmed)) {
      try {
        new URL(trimmed)
      } catch {
        throw new ValidationError(`Invalid URL: ${trimmed}`)
      }
    }
  }

  validateDestination(dest: string | undefined, url: string): string {
    if (dest) {
      const resolved = resolve(dest)
      if (existsSync(resolved)) {
        const stat = statSync(resolved)
        if (!stat.isDirectory()) {
          throw new ValidationError(`Destination exists but is not a directory: ${resolved}`)
        }
        const entries = statSync(resolved).isDirectory() ? require('fs').readdirSync(resolved) : []
        if (entries.length > 0) {
          throw new ValidationError(`Destination directory is not empty: ${resolved}`)
        }
      }
      return resolved
    }

    const repoName = this.extractRepoName(url)
    return resolve(process.cwd(), repoName)
  }

  private extractRepoName(url: string): string {
    let name: string

    const sshMatch = url.match(SSH_URL_PATTERN)
    if (sshMatch) {
      name = sshMatch[2]
    } else if (url.startsWith('ssh://')) {
      const pathPart = url.replace('ssh://', '').split('/').pop() || ''
      name = pathPart
    } else {
      const httpsMatch = url.match(HTTPS_URL_PATTERN) || url.match(GIT_PROTOCOL_PATTERN)
      if (httpsMatch) {
        name = httpsMatch[2]
      } else {
        name = basename(url)
      }
    }

    return name.replace(/\.git$/, '')
  }

  async validateExistingRepo(path: string): Promise<void> {
    const resolved = resolve(path)

    if (!existsSync(resolved)) {
      throw new ValidationError(`Path does not exist: ${resolved}`)
    }

    const stat = statSync(resolved)
    if (!stat.isDirectory()) {
      throw new ValidationError(`Path is not a directory: ${resolved}`)
    }

    try {
      await gitExecutor.execute('git', ['rev-parse', '--git-dir'], { cwd: resolved })
    } catch {
      throw new ValidationError(`Not a valid Git repository: ${resolved}`)
    }

    logger.debug({ path: resolved }, 'Validated existing repository')
  }

  validateRef(ref: string | undefined, type: 'branch' | 'tag' | 'commit'): void {
    if (!ref) return

    if (type === 'commit') {
      const shaPattern = /^[0-9a-f]{40}$/i
      if (!shaPattern.test(ref)) {
        throw new ValidationError(`Invalid commit SHA: ${ref}`)
      }
    }

    if (type === 'branch' || type === 'tag') {
      if (ref.includes('..') || ref.includes('~') || ref.includes('^')) {
        throw new ValidationError(`Invalid ${type} name: ${ref}`)
      }
    }
  }

  validateOptions(options: FetchOptions): void {
    this.validateUrl(options.url)

    if (options.branch) {
      this.validateRef(options.branch, 'branch')
    }
    if (options.tag) {
      this.validateRef(options.tag, 'tag')
    }
    if (options.commit) {
      this.validateRef(options.commit, 'commit')
    }

    const refCount = [options.branch, options.tag, options.commit].filter(Boolean).length
    if (refCount > 1) {
      throw new ValidationError('Cannot specify more than one of: branch, tag, commit')
    }

    if (options.shallow && options.depth !== undefined && options.depth < 1) {
      throw new ValidationError('Depth must be at least 1 when shallow clone is enabled')
    }
  }
}

export const validator = new Validator()
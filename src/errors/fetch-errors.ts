export class FetchError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: Error
  ) {
    super(message)
    this.name = 'FetchError'
    Error.captureStackTrace(this, this.constructor)
  }
}

export class ValidationError extends FetchError {
  constructor(message: string, cause?: Error) {
    super(message, 'VALIDATION_ERROR', cause)
    this.name = 'ValidationError'
  }
}

export class AuthError extends FetchError {
  constructor(message: string, cause?: Error) {
    super(message, 'AUTH_ERROR', cause)
    this.name = 'AuthError'
  }
}

export class NetworkError extends FetchError {
  constructor(message: string, cause?: Error) {
    super(message, 'NETWORK_ERROR', cause)
    this.name = 'NetworkError'
  }
}

export class GitError extends FetchError {
  constructor(
    message: string,
    public readonly gitCommand: string,
    public readonly exitCode: number,
    cause?: Error
  ) {
    super(message, 'GIT_ERROR', cause)
    this.name = 'GitError'
  }
}

export class RepositoryError extends FetchError {
  constructor(message: string, cause?: Error) {
    super(message, 'REPOSITORY_ERROR', cause)
    this.name = 'RepositoryError'
  }
}

export function isFetchError(error: unknown): error is FetchError {
  return error instanceof FetchError
}
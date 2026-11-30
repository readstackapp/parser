export type CandidateSnapshot = {
  tag: string
  id?: string
  className?: string
  articleChildrenCount: number
  textLength: number
  childrenCount: number
  articlePercent: number
}

export type ParseErrorDetails = {
  parser: string
  candidate?: CandidateSnapshot
}

export class ParseError extends Error {
  constructor(
    message = 'Failed to parse article',
    public readonly details?: ParseErrorDetails,
  ) {
    super(message)
    this.name = 'ParseError'
  }
}

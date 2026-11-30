import type {OnDebug} from '../OnDebug'
import {ParseError} from '../ParseError'
import type {ParserOutput} from '../util/schema'
import {BaseParser} from './BaseParser'
import {BbcUkParser} from './BbcUkParser'
import {DefaultParser} from './DefaultParser'
import {ReadabilityParser} from './ReadabilityParser'

// site specific parsers go first, then the default parser. readability is the
// last resort
const parsers: BaseParser[] = [
  new BbcUkParser(),
  new DefaultParser(),
  new ReadabilityParser(),
]

export async function parseArticle({
  url,
  html,
  onDebug,
}: {
  url: string
  html: string
  onDebug?: OnDebug
}): Promise<ParserOutput> {
  const matchingParsers = parsers.filter((p) => p.canParse(url))
  let lastError: unknown
  let errorWithCandidate: ParseError | undefined

  // try each parser in order. when one throws, the next gets a turn, ending
  // with the readability last resort
  for (const parser of matchingParsers) {
    try {
      return await parser.parse({url, html, onDebug})
    } catch (error) {
      lastError = error
      if (error instanceof ParseError && error.details?.candidate) {
        errorWithCandidate ??= error
      }
    }
  }

  // the candidate snapshot shows how close detection came, so prefer the error
  // that has one. an unexpected error from the last parser is still thrown
  if (lastError instanceof ParseError && errorWithCandidate) {
    throw errorWithCandidate
  }

  throw lastError
}

import type {Cheerio, CheerioAPI} from 'cheerio'
import {AnyNode} from 'domhandler'
import type {OnDebug} from '../OnDebug'
import {
  type CandidateMap,
  type FindArticleCandidate,
  articleElements,
} from './candidates'
import {findArticleContentContainer} from './resolve'

export type {Candidate, FindArticleCandidate} from './candidates'
export {
  createCandidate,
  hasMinimumTextLength,
  pickCandidateWithMostArticleChildrenThenMostText,
} from './candidates'
export {createArticleContainerElement, prepareArticleChildren} from './filter'
export {findCandidateContainer} from './candidates'

/**
 * finds the article content container for a parser.
 * runs the `findCandidate` callback on each article element, collects the
 * candidates it returns, then chooses the container from them
 */
export function findArticle(
  $: CheerioAPI,
  findCandidate: FindArticleCandidate,
  onDebug?: OnDebug,
): Cheerio<AnyNode> | null {
  const selector = articleElements.join(', ')
  const $elements = $(selector)

  // it's quite common that a page will have similar groups of elements that
  // can 'look' like an article so we track likely candidates,
  // score them and take the best
  const candidateMap: CandidateMap = new Map()

  $elements.each((_i, el) => {
    const $el = $(el)
    const candidate = findCandidate({$el, $})

    if (candidate && !candidateMap.has(candidate.container)) {
      candidateMap.set(candidate.container, candidate)
    }
  })

  const candidates = Array.from(candidateMap.values())
  // choose the container that contains the full article. If another page layout
  // needs special handling, add that check to `findArticleContentContainer`.
  if (candidates.length > 0) {
    return findArticleContentContainer($, candidates, onDebug)
  }

  // no candidates means this parser gives up. The registry then tries the
  // next parser, ending with the readability last resort
  return null
}

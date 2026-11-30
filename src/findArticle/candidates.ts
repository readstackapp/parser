import type {Cheerio, CheerioAPI} from 'cheerio'
import {hasChildren, isText} from 'domhandler'
import type {AnyNode, Element} from 'domhandler'

export const articleElements = [
  'blockquote',
  'figure',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'img',
  'ol',
  'p',
  'picture',
  'pre',
  'table',
  'svg',
  'ul',
]

export function isArticleElementOrContainer(node: Element): boolean {
  if (articleElements.includes(node.tagName)) {
    return true
  }
  if (isText(node)) {
    return false
  }
  // recursively check any container element to see if it contains article
  // content
  if (hasChildren(node)) {
    return Array.from(node.children).some((child) => {
      return isArticleElementOrContainer(child as Element)
    })
  }
  return false
}

export type Candidate = {
  $container: Cheerio<AnyNode>
  container: Element
  textLength: number
  articleChildrenCount: number
  articlePercent: number
}

export type CandidateMap = Map<Element, Candidate>

export type FindArticleCandidate = (params: {
  $el: Cheerio<AnyNode>
  $: CheerioAPI
}) => Candidate | null

export function hasMinimumTextLength(
  $element: Cheerio<AnyNode>,
  minTextLength: number,
) {
  return $element.text().length >= minTextLength
}

export function getArticleChildrenStats(children: Element[]) {
  const count = children.filter(isArticleElementOrContainer).length
  const percent =
    children.length > 0 ? Math.round((count / children.length) * 100) : 0
  return {count, percent}
}

export function createCandidate(
  $element: Cheerio<AnyNode>,
  overrides: {
    articlePercent?: number
    textLength?: number
    articleChildrenCount?: number
  } = {},
): Candidate {
  const $children = $element.children().toArray()
  const textLength = $element.text().length
  const {count, percent} = getArticleChildrenStats($children)
  return {
    $container: $element,
    container: $element.get(0) as Element,
    textLength: overrides.textLength ?? textLength,
    articleChildrenCount: overrides.articleChildrenCount ?? count,
    articlePercent: overrides.articlePercent ?? percent,
  }
}

export function pickCandidateWithMostArticleChildrenThenMostText(
  candidates: Candidate[],
): Candidate {
  let bestCandidate = candidates[0] as Candidate

  for (const candidate of candidates) {
    if (
      candidate.articleChildrenCount > bestCandidate.articleChildrenCount ||
      (candidate.articleChildrenCount === bestCandidate.articleChildrenCount &&
        candidate.textLength > bestCandidate.textLength)
    ) {
      bestCandidate = candidate
    }
  }

  return bestCandidate
}

// walk up past single-child wrappers to find a meaningful container
// some sites wrap each paragraph in its own element, making the real article
// container another level up
export function findCandidateContainer(
  $el: Cheerio<AnyNode>,
): Cheerio<AnyNode> {
  let $container = $el.parent()

  while (
    $container.children().length === 1 &&
    !$container.is('body, html, article, main, [role="main"], [role="article"]')
  ) {
    const $parent = $container.parent()
    if (!$parent.length || $parent.is('body, html')) {
      break
    }
    $container = $parent
  }

  return $container
}

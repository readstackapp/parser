import type {Cheerio, CheerioAPI} from 'cheerio'
import * as cheerio from 'cheerio'
import type {AnyNode, Element} from 'domhandler'
import type {OnDebug} from '../OnDebug'
import {
  type Candidate,
  pickCandidateWithMostArticleChildrenThenMostText,
} from './candidates'

type CheerioEl = Cheerio<AnyNode>

// a candidate needs this share of another's text and article children to count
// as similar in size
const minimumCandidateSizeRatio = 0.7

// looser share used when combining separated candidates
const minimumSeparatedCandidateSizeRatio = 0.5

// sections needed before the body or a parent is kept as the article
const minimumSectionCandidates = 3

// limits for a candidate to count as mostly paragraph text
const minimumParagraphTextLength = 400
const minimumParagraphTextRatio = 0.6
const maximumLinkTextRatio = 0.5

// chooses the article content container. allCandidates must contain at least
// one item.
//
// first, drop candidates much smaller than the longest one.
//
// if one candidate is left, it is usually the article. the exception is an
// article split into sections, where it is only the longest section. then
// return the element that holds all the sections.
//
// if several are left, work out how they relate:
// - one is inside another: they hold the same content, so drop one
// - they sit side by side: they are parts of one article, so return what
//   holds them all
// - neither: they are rivals, so pick the one with the most article children,
//   then the most text
//
// the comment above each check below gives the detail.
export function findArticleContentContainer(
  $: CheerioAPI,
  allCandidates: Candidate[],
  onDebug?: OnDebug,
) {
  // reports which check chose the container
  const resolved = <T extends AnyNode>(reason: string, $el: Cheerio<T>) => {
    onDebug?.(`article content container: ${reason}`)
    return $el
  }

  const similarCandidates =
    keepCandidatesSimilarToLongestCandidate(allCandidates)

  // one candidate left. check for a split article before accepting it.
  if (similarCandidates.length === 1) {
    // split article: every candidate is a section directly under body.
    const $bodyCandidate = findBodyWhenArticleIsSplitIntoBodySections(
      $,
      allCandidates,
    )
    if ($bodyCandidate) {
      return resolved('body contains separate article sections', $bodyCandidate)
    }

    // split article: the sections share a wrapper instead. needs two siblings
    // that are mostly paragraph text, since one alone is often an author bio
    // or comments. other siblings, such as a section that is mostly lists, do
    // not block it.
    const $parentOfParagraphTextSiblings = findParentOfParagraphTextSiblings(
      $,
      similarCandidates.at(0)!,
      allCandidates,
    )
    if ($parentOfParagraphTextSiblings) {
      return resolved(
        'parent of sibling candidates with mostly paragraph text',
        $parentOfParagraphTextSiblings,
      )
    }

    // not split, so the candidate is the article.
    return resolved(
      'one candidate remains after size comparison',
      similarCandidates.at(0)!.$container,
    )
  }

  // one inside another: a parent can look strong only because of its child.
  // drop one of each pair.
  const remainingCandidates =
    removeOverlappingParentOrChildCandidates(similarCandidates)
  if (remainingCandidates.length === 1) {
    return resolved(
      'one candidate remains after removing an overlapping parent or child',
      remainingCandidates.at(0)!.$container,
    )
  }

  // side by side: the candidates share a direct parent.
  if (candidatesHaveSameParent(remainingCandidates)) {
    const firstCandidate = remainingCandidates[0]!
    const $parent = $(firstCandidate.container.parentNode!)
    if (!$parent.is('body, html')) {
      return resolved('candidates have the same parent', $parent)
    }
  }

  // side by side, but deeper: they share a container further up, which may
  // also hold unrelated content. copy out only the candidates that are mostly
  // paragraph text. this looks at allCandidates, so smaller sections dropped
  // earlier are included.
  const $combinedParagraphTextContainer =
    combineSeparatedCandidatesWithMostlyParagraphText(
      $,
      allCandidates,
      remainingCandidates,
    )
  if ($combinedParagraphTextContainer) {
    return resolved(
      'combined separated candidates with mostly paragraph text',
      $combinedParagraphTextContainer,
    )
  }

  // rivals: one candidate has the most article children.
  const candidateWithMostArticleChildren =
    findOnlyCandidateWithMostArticleChildren(remainingCandidates)
  if (candidateWithMostArticleChildren) {
    return resolved(
      'only candidate with most article children',
      candidateWithMostArticleChildren.$container,
    )
  }

  // article children tie, so treat them as side by side after all. keep the
  // whole container that the combine step above only copied parts of.
  const $sharedContainer = findSharedContainerForSeparatedCandidates(
    $,
    remainingCandidates,
  )
  if ($sharedContainer) {
    return resolved(
      'shared container for separated candidates',
      $sharedContainer,
    )
  }

  // still tied: the most text wins.
  return resolved(
    'article children then text length tiebreaker',
    pickCandidateWithMostArticleChildrenThenMostText(remainingCandidates)
      .$container,
  )
}

export function keepCandidatesSimilarToLongestCandidate(
  candidates: Candidate[],
) {
  const longestTextLength = Math.max(...candidates.map((c) => c.textLength))
  const candidateWithMostText = candidates.find(
    (candidate) => candidate.textLength === longestTextLength,
  )!
  return candidates.filter((candidate) =>
    hasEnoughTextAndArticleChildrenComparedWith(
      candidate,
      candidateWithMostText,
    ),
  )
}

export function removeOverlappingParentOrChildCandidates(
  candidates: Candidate[],
) {
  const candidatesToRemove = new Set<Candidate>()

  for (const candidate of candidates) {
    const candidateDescendants = candidates.filter((c) => {
      return cheerio.contains(candidate.container, c.container)
    })

    if (candidateDescendants.length !== 1) {
      continue
    }

    const childCandidate = candidateDescendants.at(0)!

    // a parent beside other candidates is one section of a split article.
    // keep the section, not one long block inside it such as a prompt
    const parentHasSiblingCandidate = candidates.some((c) => {
      return (
        c !== candidate &&
        c.container.parentNode === candidate.container.parentNode
      )
    })
    if (parentHasSiblingCandidate) {
      candidatesToRemove.add(childCandidate)
      continue
    }

    if (
      hasEnoughTextAndArticleChildrenComparedWith(childCandidate, {
        textLength: candidate.textLength,
        articleChildrenCount: candidate.articleChildrenCount,
      })
    ) {
      candidatesToRemove.add(candidate)
    } else {
      candidatesToRemove.add(childCandidate)
    }
  }

  return candidates.filter((c) => !candidatesToRemove.has(c))
}

function findBodyWhenArticleIsSplitIntoBodySections(
  $: CheerioAPI,
  candidates: Candidate[],
) {
  if (candidates.length < minimumSectionCandidates) {
    return null
  }

  if (
    !candidates.some((candidate) => {
      return candidate.$container.is('section, article, main')
    })
  ) {
    return null
  }

  const parent = candidates.at(0)?.container.parentNode
  if (!parent || !$(parent).is('body')) {
    return null
  }

  if (
    candidates.some((candidate) => candidate.container.parentNode !== parent)
  ) {
    return null
  }

  return $(parent)
}

function findParentOfParagraphTextSiblings(
  $: CheerioAPI,
  longestCandidate: Candidate,
  allCandidates: Candidate[],
) {
  const parent = longestCandidate.container.parentNode
  if (!parent || $(parent).is('body, html')) {
    return null
  }

  const siblingCandidates = allCandidates.filter((candidate) => {
    return (
      candidate !== longestCandidate &&
      candidate.container.parentNode === parent
    )
  })
  // one sibling with paragraph text is often an author bio or comments, not
  // another section
  const paragraphTextSiblings = siblingCandidates.filter((candidate) =>
    isMostlyParagraphText($, candidate),
  )
  if (paragraphTextSiblings.length + 1 < minimumSectionCandidates) {
    return null
  }

  return $(parent)
}

function candidatesHaveSameParent(candidates: Candidate[]) {
  const firstParent = candidates[0]!.container.parentNode
  return candidates.every(({container}) => container.parentNode === firstParent)
}

function combineSeparatedCandidatesWithMostlyParagraphText(
  $: CheerioAPI,
  allCandidates: Candidate[],
  remainingCandidates: Candidate[],
) {
  if (remainingCandidates.length < 2) {
    return null
  }

  const $sharedContainer = findSharedContainerForSeparatedCandidates(
    $,
    remainingCandidates,
  )
  if (!$sharedContainer) {
    return null
  }

  const candidateWithMostArticleChildrenThenMostText =
    pickCandidateWithMostArticleChildrenThenMostText(remainingCandidates)
  const candidatesToCombine = allCandidates.filter((candidate) => {
    return (
      containerContainsCandidate($sharedContainer, candidate) &&
      hasEnoughTextAndArticleChildrenComparedWith(
        candidate,
        candidateWithMostArticleChildrenThenMostText,
        minimumSeparatedCandidateSizeRatio,
      ) &&
      isMostlyParagraphText($, candidate)
    )
  })

  if (candidatesToCombine.length < 2) {
    return null
  }

  const $combinedContainer = $('<div/>').addClass('readstack-split-content')
  for (const candidate of candidatesToCombine) {
    $combinedContainer.append(candidate.$container.children().clone())
  }

  return $combinedContainer
}

function containerContainsCandidate(
  $container: CheerioEl,
  candidate: Candidate,
) {
  return (
    $container.is(candidate.$container) ||
    $container.has(candidate.container).length > 0
  )
}

function isMostlyParagraphText($: CheerioAPI, candidate: Candidate) {
  const $container = candidate.$container
  const totalTextLength = $container.text().trim().length
  let paragraphTextLength = 0

  for (const paragraph of $container.find('p').toArray()) {
    paragraphTextLength += $(paragraph).text().trim().length
  }

  const linkTextLength = $container.find('a').text().trim().length

  return (
    paragraphTextLength >= minimumParagraphTextLength &&
    paragraphTextLength >= totalTextLength * minimumParagraphTextRatio &&
    linkTextLength < totalTextLength * maximumLinkTextRatio
  )
}

export function findOnlyCandidateWithMostArticleChildren(
  candidates: Candidate[],
) {
  const mostArticleChildren = Math.max(
    ...candidates.map((c) => c.articleChildrenCount),
  )
  const candidatesWithMostArticleChildren = candidates.filter(
    (candidate) => candidate.articleChildrenCount === mostArticleChildren,
  )
  if (candidatesWithMostArticleChildren.length === 1) {
    return candidatesWithMostArticleChildren.at(0)
  }
  return null
}

export function findSharedContainerForSeparatedCandidates(
  $: CheerioAPI,
  candidates: Candidate[],
) {
  const isCandidateContainer = ($container: CheerioEl) => {
    return candidates.some((candidate) => {
      return $container.is(candidate.$container)
    })
  }

  // this handles article sections inside separate child containers of the same
  // wrapper, even when some sections have more nested containers than others
  const containersToCompare = new Set<Element>()

  for (const candidate of candidates) {
    const $containerBesideAnotherCandidate =
      findHighestContainerBesideAnotherCandidate(
        $,
        candidate.$container,
        isCandidateContainer,
      )
    const container = $containerBesideAnotherCandidate.get(0) as Element
    containersToCompare.add(container)
  }

  const candidateContainers = Array.from(containersToCompare)
  const sharedParent = candidateContainers.at(0)?.parentNode
  if (!sharedParent) {
    return null
  }
  const allContainersHaveSameParent = candidateContainers.every((container) => {
    return container.parentNode === sharedParent
  })
  if (!allContainersHaveSameParent) {
    return null
  }
  return $(sharedParent)
}

function findHighestContainerBesideAnotherCandidate(
  $: CheerioAPI,
  $candidateContainer: CheerioEl,
  isCandidateContainer: ($container: CheerioEl) => boolean,
) {
  const siblingContainsCandidate = ($sibling: CheerioEl) => {
    return $sibling
      .find('*')
      .toArray()
      .some((child) => isCandidateContainer($(child)))
  }

  let $highestContainerBesideAnotherCandidate: CheerioEl | null = null
  let $currentContainer = $candidateContainer

  while ($currentContainer.parent().length > 0) {
    if ($currentContainer.parent().is('body, html')) {
      break
    }

    for (const sibling of $currentContainer.siblings().toArray()) {
      const $sibling = $(sibling)
      if (
        isCandidateContainer($sibling) ||
        siblingContainsCandidate($sibling)
      ) {
        $highestContainerBesideAnotherCandidate = $currentContainer
        break
      }
    }

    $currentContainer = $currentContainer.parent()
  }

  return $highestContainerBesideAnotherCandidate ?? $candidateContainer
}

function hasEnoughTextAndArticleChildrenComparedWith(
  candidate: Pick<Candidate, 'textLength' | 'articleChildrenCount'>,
  candidateToCompareWith: Pick<
    Candidate,
    'textLength' | 'articleChildrenCount'
  >,
  minimumRatio = minimumCandidateSizeRatio,
) {
  return (
    candidate.textLength >= candidateToCompareWith.textLength * minimumRatio &&
    candidate.articleChildrenCount >=
      candidateToCompareWith.articleChildrenCount * minimumRatio
  )
}

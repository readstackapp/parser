import * as cheerio from 'cheerio'
import {describe, expect, test} from 'vitest'
import {createCandidate} from './candidates'
import {
  findArticleContentContainer,
  findOnlyCandidateWithMostArticleChildren,
  findSharedContainerForSeparatedCandidates,
  keepCandidatesSimilarToLongestCandidate,
  removeOverlappingParentOrChildCandidates,
} from './resolve'

describe('findArticleContentContainer', () => {
  test('returns the longest candidate unless at least two siblings are mostly paragraph text', () => {
    const linkList = `
      <ul>
        <li><a href="/one">Related post one</a></li>
        <li><a href="/two">Related post two</a></li>
        <li><a href="/three">Related post three</a></li>
        <li><a href="/four">Related post four</a></li>
      </ul>
    `
    const paragraph = `<p>${'Article text that belongs to the main story. '.repeat(5)}</p>`
    const $ = cheerio.load(`
      <div class="parent">
        <div class="one">${linkList}</div>
        <div class="two">${paragraph.repeat(4)}</div>
        <div class="three">${linkList}</div>
      </div>
    `)
    const candidates = [
      createCandidate($('.one'), {textLength: 200, articleChildrenCount: 4}),
      createCandidate($('.two'), {textLength: 800, articleChildrenCount: 8}),
      createCandidate($('.three'), {textLength: 400, articleChildrenCount: 8}),
    ]
    const result = findArticleContentContainer($, candidates)
    expect(result?.hasClass('two')).toBe(true)

    // one sibling with mostly paragraph text, such as an author bio, is not
    // enough to return the parent
    $('.one').html(paragraph.repeat(2))
    const resultWithOneParagraphTextSibling = findArticleContentContainer($, [
      createCandidate($('.one'), {textLength: 400, articleChildrenCount: 2}),
      createCandidate($('.two'), {textLength: 2000, articleChildrenCount: 8}),
    ])
    expect(resultWithOneParagraphTextSibling?.hasClass('two')).toBe(true)
  })

  test('keeps a longer main with nested sections instead of returning body', () => {
    const $ = cheerio.load(`
      <body>
        <main class="article">
          <section class="one"></section>
          <section class="two"></section>
        </main>
      </body>
    `)
    const candidates = [
      createCandidate($('.article'), {
        textLength: 1000,
        articleChildrenCount: 8,
      }),
      createCandidate($('.one'), {textLength: 400, articleChildrenCount: 4}),
      createCandidate($('.two'), {textLength: 300, articleChildrenCount: 3}),
    ]

    const result = findArticleContentContainer($, candidates)

    expect(result?.is('main.article')).toBe(true)
  })

  test('returns one candidate after size comparison removes a smaller candidate', () => {
    const $ = cheerio.load(`
      <div class="article"></div>
      <div class="noise"></div>
    `)
    const candidates = [
      createCandidate($('.article'), {
        textLength: 1000,
        articleChildrenCount: 8,
      }),
      createCandidate($('.noise'), {textLength: 200, articleChildrenCount: 2}),
    ]
    const result = findArticleContentContainer($, candidates)
    expect(result?.hasClass('article')).toBe(true)
  })

  test('returns a child candidate when its parent is only a wrapper', () => {
    const $ = cheerio.load(`
      <div class="root">
        <div class="parent">
          <div class="child"></div>
        </div>
      </div>
    `)
    const candidates = [
      createCandidate($('.parent'), {
        textLength: 1000,
        articleChildrenCount: 8,
      }),
      createCandidate($('.child'), {textLength: 800, articleChildrenCount: 7}),
    ]
    const result = findArticleContentContainer($, candidates)
    expect(result?.hasClass('child')).toBe(true)
  })

  test('removes an overlapping parent from the size-filtered candidates', () => {
    const $ = cheerio.load(`
      <div class="root">
        <div class="noise"></div>
        <div class="parent">
          <div class="child"></div>
        </div>
      </div>
    `)
    const candidates = [
      createCandidate($('.noise'), {textLength: 200, articleChildrenCount: 2}),
      createCandidate($('.parent'), {
        textLength: 1000,
        articleChildrenCount: 8,
      }),
      createCandidate($('.child'), {textLength: 800, articleChildrenCount: 7}),
    ]
    const result = findArticleContentContainer($, candidates)
    expect(result?.hasClass('child')).toBe(true)
  })

  test('returns the shared parent when similar candidates are siblings', () => {
    const $ = cheerio.load(`
      <div class="article-body">
        <div class="group-one"></div>
        <div class="group-two"></div>
        <div class="group-three"></div>
      </div>
    `)
    const candidates = [
      createCandidate($('.group-one'), {
        textLength: 743,
        articleChildrenCount: 4,
      }),
      createCandidate($('.group-two'), {
        textLength: 923,
        articleChildrenCount: 4,
      }),
      createCandidate($('.group-three'), {
        textLength: 1145,
        articleChildrenCount: 5,
      }),
    ]
    const result = findArticleContentContainer($, candidates)
    expect(result?.hasClass('article-body')).toBe(true)
  })

  test('combines separated paragraph-text candidates before choosing by article children', () => {
    const paragraph =
      'This article paragraph has enough words to look like real article content and should be treated as part of the main story. '.repeat(
        5,
      )
    const $ = cheerio.load(`
      <article class="container">
        <section class="one"><div class="one-a"><p>First section. ${paragraph}</p></div></section>
        <section class="two"><div class="two-a"><p>Second section. ${paragraph}</p></div></section>
        <section class="three"><div class="three-a"><p>Third section. ${paragraph}</p></div></section>
      </article>
    `)
    const candidates = [
      createCandidate($('.one-a'), {textLength: 900, articleChildrenCount: 6}),
      createCandidate($('.two-a'), {textLength: 1000, articleChildrenCount: 8}),
      createCandidate($('.three-a'), {
        textLength: 550,
        articleChildrenCount: 4,
      }),
    ]

    const result = findArticleContentContainer($, candidates)

    expect(result?.hasClass('readstack-split-content')).toBe(true)
    expect(result?.text()).toContain('First section.')
    expect(result?.text()).toContain('Second section.')
    expect(result?.text()).toContain('Third section.')
  })

  test('picks the only candidate with the most article children', () => {
    const $ = cheerio.load(`
      <div class="article"></div>
      <div class="sidebar"></div>
    `)
    const candidates = [
      createCandidate($('.article'), {
        textLength: 1000,
        articleChildrenCount: 8,
      }),
      createCandidate($('.sidebar'), {
        textLength: 900,
        articleChildrenCount: 6,
      }),
    ]
    const result = findArticleContentContainer($, candidates)
    expect(result?.hasClass('article')).toBe(true)
  })

  test('returns a shared article container for candidates in separate sections', () => {
    const $ = cheerio.load(`
      <article class="container">
        <section class="one"><div class="one-a"></div></section>
        <section class="two"><div class="two-a"></div></section>
        <section class="three"><div class="three-a"></div></section>
      </article>
    `)
    const candidates = [
      createCandidate($('.one-a'), {textLength: 900, articleChildrenCount: 6}),
      createCandidate($('.two-a'), {textLength: 1000, articleChildrenCount: 6}),
      createCandidate($('.three-a'), {
        textLength: 850,
        articleChildrenCount: 6,
      }),
    ]
    const result = findArticleContentContainer($, candidates)
    expect(result?.is('article.container')).toBe(true)
  })
})

describe('keepCandidatesSimilarToLongestCandidate', () => {
  test('removes candidates with less than 70% of the text or article children of the candidate with most text', () => {
    const $ = cheerio.load(`
      <div class="nav"></div>
      <div class="article"></div>
      <div class="newsletter"></div>
    `)
    const candidates = [
      createCandidate($('.nav'), {textLength: 1100, articleChildrenCount: 3}),
      createCandidate($('.article'), {
        textLength: 1400,
        articleChildrenCount: 5,
      }),
      createCandidate($('.newsletter'), {
        textLength: 1900,
        articleChildrenCount: 4,
      }),
    ]
    const result = keepCandidatesSimilarToLongestCandidate(candidates)
    expect(result.find((c) => c.$container.hasClass('nav'))).toBeUndefined()
    expect(result).toHaveLength(2)
  })
})

describe('removeOverlappingParentOrChildCandidates', () => {
  test('removes parent when child has at least 70% of its text and article children', () => {
    const $ = cheerio.load(`
      <div class="root">
        <div class="parent">
          <div class="child-1"></div>
        </div>
      </div>
    `)
    const candidates = [
      createCandidate($('.parent'), {
        textLength: 1000,
        articleChildrenCount: 8,
      }),
      createCandidate($('.child-1'), {
        textLength: 800,
        articleChildrenCount: 6,
      }),
    ]
    const result = removeOverlappingParentOrChildCandidates(candidates)
    expect(result).toHaveLength(1)
    expect(result.at(0)?.$container.hasClass('child-1')).toBe(true)
  })

  test('removes child when its text and article children are well below the parent', () => {
    const $ = cheerio.load(`
      <div class="root">
        <div class="parent">
          <div class="child-1"></div>
        </div>
      </div>
    `)
    const candidates = [
      createCandidate($('.parent'), {
        textLength: 3000,
        articleChildrenCount: 10,
      }),
      createCandidate($('.child-1'), {
        textLength: 800,
        articleChildrenCount: 4,
      }),
    ]
    const result = removeOverlappingParentOrChildCandidates(candidates)
    expect(result).toHaveLength(1)
    expect(result.at(0)?.$container.hasClass('parent')).toBe(true)
  })

  test('removes child when either text or article children falls below 70%', () => {
    const $ = cheerio.load(`
      <div class="root">
        <div class="parent">
          <div class="child-1"></div>
        </div>
      </div>
    `)
    const candidates = [
      createCandidate($('.parent'), {
        textLength: 1000,
        articleChildrenCount: 10,
      }),
      createCandidate($('.child-1'), {
        textLength: 800,
        articleChildrenCount: 6,
      }),
    ]
    const result = removeOverlappingParentOrChildCandidates(candidates)
    expect(result).toHaveLength(1)
    expect(result.at(0)?.$container.hasClass('parent')).toBe(true)
  })
})

describe('findOnlyCandidateWithMostArticleChildren', () => {
  test('finds the only candidate with the most article children', () => {
    const $ = cheerio.load(`
      <article class="inner">
        <div class="one">
          <p>some article content</p>
        </div>
        <div class="two">
          <p>some article content</p>
        </div>
        <div class="three">
          <p>some article content</p>
        </div>
      </article>
    `)
    const candidates = [
      createCandidate($('.one'), {articleChildrenCount: 6}),
      createCandidate($('.two'), {articleChildrenCount: 8}),
      createCandidate($('.three'), {articleChildrenCount: 4}),
    ]
    const result = findOnlyCandidateWithMostArticleChildren(candidates)
    expect(result!.$container.hasClass('two')).toBe(true)
  })

  test('returns null when candidates tie for most article children', () => {
    const $ = cheerio.load(`
      <article class="inner">
        <div class="one">
          <p>some article content</p>
        </div>
        <div class="two">
          <p>some article content</p>
        </div>
        <div class="three">
          <p>some article content</p>
        </div>
      </article>
    `)
    const candidates = [
      createCandidate($('.one'), {articleChildrenCount: 8}),
      createCandidate($('.two'), {articleChildrenCount: 8}),
      createCandidate($('.three'), {articleChildrenCount: 4}),
    ]
    const result = findOnlyCandidateWithMostArticleChildren(candidates)
    expect(result).toBeNull()
  })
})

describe('findSharedContainerForSeparatedCandidates', () => {
  test('finds shared container when candidates are direct children of it', () => {
    const $ = cheerio.load(`
      <article class="inner">
        <div class="one">
          <p>some article content</p>
        </div>
        <div class="two">
          <p>some article content</p>
        </div>
        <div class="three">
          <p>some article content</p>
        </div>
      </article>
    `)
    const candidates = [
      createCandidate($('.one'), {textLength: 5}),
      createCandidate($('.two'), {textLength: 5}),
      createCandidate($('.three'), {textLength: 5}),
    ]
    const sharedContainer = $('article.inner').get(0)
    const foundContainer = findSharedContainerForSeparatedCandidates(
      $,
      candidates,
    )
    expect(foundContainer?.get(0)).toBe(sharedContainer)
  })

  test('finds shared container when all candidates are uniformly nested one level deep', () => {
    const $ = cheerio.load(`
      <article class="inner">
        <div class="one"><div class="one-a"><p>some article content</p></div></div>
        <div class="two"><div class="two-a"><p>some article content</p></div></div>
        <div class="three"><div class="three-a"><p>some article content</p></div></div>
      </article>
    `)
    const candidates = [
      createCandidate($('.one-a'), {textLength: 5}),
      createCandidate($('.two-a'), {textLength: 5}),
      createCandidate($('.three-a'), {textLength: 5}),
    ]
    const sharedContainer = $('article.inner').get(0)
    const foundContainer = findSharedContainerForSeparatedCandidates(
      $,
      candidates,
    )
    expect(foundContainer?.get(0)).toBe(sharedContainer)
  })

  test('returns null when candidates have no shared parent below body', () => {
    const input = `
      <div class="section-a">
        <div class="one"><p>some article content</p></div>
      </div>
      <div class="section-b">
        <div class="two"><p>some article content</p></div>
      </div>
    `
    const $ = cheerio.load(input)
    const candidates = [
      createCandidate($('.one'), {textLength: 5}),
      createCandidate($('.two'), {textLength: 5}),
    ]
    const foundContainer = findSharedContainerForSeparatedCandidates(
      $,
      candidates,
    )
    expect(foundContainer).toBeNull()
  })

  test('finds shared container from a set of related sibling candidates', () => {
    const $ = cheerio.load(`
      <main>
        <div class="container">
          <article class="inner">
            <div class="one">
              <p>some article content</p>
              <p>some article content</p>
              <p>some article content</p>
            </div>
            <div class="two">
              <p>some article content</p>
              <p>some article content</p>
              <p>some article content</p>
            </div>
            <section class="three">
              <div class="three-b">
                <p>some article content</p>
                <p>some article content</p>
                <p>some article content</p>
              </div>
            </section>
            <div class="four">
              <div class="four-b">
                <div class="four-c">
                  <p>some article content</p>
                  <p>some article content</p>
                  <p>some article content</p>
                </div>
              </div>
            </div>
          </article>
          <aside>
            <p>some sidebar content</p>
          </aside>
        </div>
      </main>
    `)
    const candidates = [
      createCandidate($('.one'), {textLength: 5}),
      createCandidate($('.two'), {textLength: 5}),
      createCandidate($('.three-b'), {textLength: 5}),
      createCandidate($('.four-c'), {textLength: 5}),
    ]
    const sharedContainer = $('article.inner').get(0)
    const foundContainer = findSharedContainerForSeparatedCandidates(
      $,
      candidates,
    )
    expect(foundContainer?.get(0)).toBe(sharedContainer)
  })
})

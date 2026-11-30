import * as cheerio from 'cheerio'
import {describe, expect, test} from 'vitest'
import {
  createCandidate,
  findCandidateContainer,
  isArticleElementOrContainer,
  pickCandidateWithMostArticleChildrenThenMostText,
} from './candidates'

describe('isArticleElementOrContainer', () => {
  test('filters elements based on whitelist', () => {
    const input = `
      <article>
        <h1>the title</h1>
        <h2>the title</h2>
        <p>the content</p>
        <p>the content</p>
        <h3>the title</h3>
        <p>the content</p>
        <p>the content</p>
        <ul><li>test</li></ul>
        <p>the content</p>
      </article>
    `
    const $ = cheerio.load(input)
    const elements = $('article')
      .children()
      .map((_i, node) => {
        if (isArticleElementOrContainer(node)) {
          return node.tagName
        }
      })
    expect(elements.toArray()).toEqual([
      'h2',
      'p',
      'p',
      'h3',
      'p',
      'p',
      'ul',
      'p',
    ])
  })

  test('returns the element that has article children within it regardless of nesting', () => {
    const input = `
      <article>
        <div class="layer-1">
          <div class="layer-2">
            <div class="layer-3">
              <p class="text">some text</p>
            </div>
          </div>
        <div>
      </article>
    `
    const $ = cheerio.load(input)
    const markup = $('article')
      .children()
      .map((_i, node) => {
        if (isArticleElementOrContainer(node)) {
          return $(node).prop('outerHTML')
        }
      })
    expect(markup[0]).toMatchSnapshot()
  })
})

describe('createCandidate', () => {
  test('computes the textLength, articleChildrenCount and articlePercent', () => {
    const input = `
      <article><p>this is some text about the test</p></article>
    `
    const $ = cheerio.load(input)
    const candidate = createCandidate($('article'))
    expect(candidate.textLength).toBe(32)
    expect(candidate.articlePercent).toBe(100)
    expect(candidate.articleChildrenCount).toBe(1)
    expect(candidate.$container.cheerio).toBe('[cheerio object]')
  })

  test('article percent is correctly calculated', () => {
    const input = `
      <article>
        <h1>not a valid article element</h1>
        <p>this is valid</p>
        <div>
          <div>
            <p>this is valid</p>
          </div>
        </div>
        <p>this is valid</p>
      </article>
    `
    const $ = cheerio.load(input)
    const candidate = createCandidate($('article'))
    expect(candidate.articlePercent).toBe(75)
  })

  test('handles no children', () => {
    const input = `
      <article></article>
    `
    const $ = cheerio.load(input)
    const candidate = createCandidate($('article'))
    expect(candidate.articlePercent).toBe(0)
    expect(candidate.articleChildrenCount).toBe(0)
  })
})

describe('findCandidateContainer', () => {
  test('finds a candidate that is a direct parent', () => {
    const $ = cheerio.load(`
      <div class="container">
        <p class="one">this is text</p>
        <p class="two">this is text</p>
        <p class="three">this is text</p>
      </div>
    `)
    const candidate = findCandidateContainer($('.one'))
    expect(candidate.length).toBe(1)
    expect(candidate.hasClass('container')).toBe(true)
  })

  test('checks ancestors when there is just one child', () => {
    const $ = cheerio.load(`
      <body class="root">
        <div class="container">
          <div class="parent-1">
            <div class="parent-2">
              <p class="one">this is text</p>
            </div>
          </div>
        </div>
      </body>
    `)
    const candidate = findCandidateContainer($('.one'))
    expect(candidate.length).toBe(1)
    expect(candidate.hasClass('container')).toBe(true)
  })

  test('stops ascending parents when a limiting element is found', () => {
    const $ = cheerio.load(`
      <main class="container">
        <div class="parent-1">
          <div class="parent-2">
            <p class="one">this is text</p>
          </div>
        </div>
      </main>
    `)
    const candidate = findCandidateContainer($('.one'))
    expect(candidate.length).toBe(1)
    expect(candidate.hasClass('container')).toBe(true)
  })
})

describe('picking article element', () => {
  test('prefers candidate with more article-like children', () => {
    const $ = cheerio.load('')
    const outer = createCandidate($('<div/>'), {
      textLength: 1000,
      articleChildrenCount: 4,
    })
    const inner = createCandidate($('<div/>'), {
      textLength: 800,
      articleChildrenCount: 30,
    })

    const winner = pickCandidateWithMostArticleChildrenThenMostText([
      outer,
      inner,
    ])
    expect(winner?.container).toBe(inner.container)
  })

  test('uses text length as tiebreaker when article child counts are equal', () => {
    const $ = cheerio.load('')
    const a = createCandidate($('<div/>'), {
      textLength: 500,
      articleChildrenCount: 10,
    })
    const b = createCandidate($('<div/>'), {
      textLength: 900,
      articleChildrenCount: 10,
    })

    const winner = pickCandidateWithMostArticleChildrenThenMostText([a, b])
    expect(winner?.container).toBe(b.container)
  })
})

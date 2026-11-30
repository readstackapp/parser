import * as cheerio from 'cheerio'
import {describe, expect, test} from 'vitest'
import {createArticleContainerElement, prepareArticleChildren} from './index'

describe('keeping leading article image', () => {
  test('keeps leading figure element before text content', () => {
    const html = `
    <div class="article">
      <figure>
        <img src="banner.jpg" alt="Banner">
      </figure>
      <p>First paragraph of actual content.</p>
      <p>Second paragraph.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(`
      "<figure>
              <img src="banner.jpg" alt="Banner">
            </figure><p>First paragraph of actual content.</p><p>Second paragraph.</p>"
    `)
  })

  test('keeps leading img element before text content', () => {
    const html = `
    <div class="article">
      <img src="banner.jpg" alt="Banner">
      <p>First paragraph of actual content.</p>
      <p>Second paragraph.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(
      `"<img src="banner.jpg" alt="Banner"><p>First paragraph of actual content.</p><p>Second paragraph.</p>"`,
    )
  })

  test('keeps leading picture element before text content', () => {
    const html = `
    <div class="article">
      <picture>
        <source srcset="banner.webp" type="image/webp">
        <img src="banner.jpg" alt="Banner">
      </picture>
      <p>First paragraph of actual content.</p>
      <p>Second paragraph.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(`
      "<picture>
              <source srcset="banner.webp" type="image/webp">
              <img src="banner.jpg" alt="Banner">
            </picture><p>First paragraph of actual content.</p><p>Second paragraph.</p>"
    `)
  })

  test('keeps leading image nested in multiple wrapper divs', () => {
    const html = `
    <div class="article">
      <div class="image-wrapper">
        <div class="image-container">
          <figure>
            <a href="full-image.jpg">
              <div class="inner">
                <picture>
                  <source type="image/webp" srcset="banner.webp">
                  <img src="banner.jpg" alt="">
                </picture>
              </div>
            </a>
          </figure>
        </div>
      </div>
      <p>Article starts here with real content.</p>
      <p>More content.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(`
      "<div class="image-wrapper">
              <div class="image-container">
                <figure>
                  <a href="full-image.jpg">
                    <div class="inner">
                      <picture>
                        <source type="image/webp" srcset="banner.webp">
                        <img src="banner.jpg" alt="">
                      </picture>
                    </div>
                  </a>
                </figure>
              </div>
            </div><p>Article starts here with real content.</p><p>More content.</p>"
    `)
  })

  test('keeps leading span-wrapped image', () => {
    const html = `
    <div class="article">
      <span class="banner-wrapper">
        <img src="banner.jpg" alt="Banner">
      </span>
      <p>Article starts here.</p>
      <p>More content.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(`
      "<span class="banner-wrapper">
              <img src="banner.jpg" alt="Banner">
            </span><p>Article starts here.</p><p>More content.</p>"
    `)
  })

  test('keeps images that are not the first element', () => {
    const html = `
    <div class="article">
      <p>First paragraph of actual content.</p>
      <figure>
        <img src="content-image.jpg" alt="Content image">
      </figure>
      <p>Second paragraph.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(
      `
    "<p>First paragraph of actual content.</p><figure>
            <img src="content-image.jpg" alt="Content image">
          </figure><p>Second paragraph.</p>"
  `,
    )
  })

  test('keeps article if first element is not an image', () => {
    const html = `
    <div class="article">
      <h2>Heading</h2>
      <p>First paragraph.</p>
      <figure>
        <img src="image.jpg" alt="Image">
      </figure>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    // h2 is removed by the header filter and the figure is kept
    expect(result.html()).toMatchInlineSnapshot(
      `
    "<p>First paragraph.</p><figure>
            <img src="image.jpg" alt="Image">
          </figure>"
  `,
    )
  })

  test('keeps span-wrapped images in article body', () => {
    const html = `
    <div class="article">
      <p>First paragraph of actual content.</p>
      <span class="image-wrapper">
        <img src="content-image.jpg" alt="Content image" loading="lazy">
        <button>Enlarge</button>
      </span>
      <p>Second paragraph.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(
      `
    "<p>First paragraph of actual content.</p><span class="image-wrapper">
            <img src="content-image.jpg" alt="Content image" loading="lazy">
            <button>Enlarge</button>
          </span><p>Second paragraph.</p>"
  `,
    )
  })

  test('handles nested spans with images', () => {
    const html = `
    <div class="article">
      <p>First paragraph.</p>
      <span class="outer">
        <span class="inner">
          <img src="nested-image.jpg" alt="Nested">
        </span>
      </span>
      <p>Second paragraph.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(
      `
    "<p>First paragraph.</p><span class="outer">
            <span class="inner">
              <img src="nested-image.jpg" alt="Nested">
            </span>
          </span><p>Second paragraph.</p>"
  `,
    )
  })
})

test('removes duplicate header when first child', () => {
  const html = `
    <div class="article">
      <h2>Article Title</h2>
      <p>First paragraph of content.</p>
      <p>Second paragraph of content.</p>
      <h2>Section Heading</h2>
      <p>Section content.</p>
    </div>
  `
  const $ = cheerio.load(html)
  const $container = $('.article')
  const cleaned = prepareArticleChildren($, $container)
  const result = createArticleContainerElement($, cleaned)

  expect(result.html()).toMatchInlineSnapshot(
    `"<p>First paragraph of content.</p><p>Second paragraph of content.</p><h2>Section Heading</h2><p>Section content.</p>"`,
  )
})

test('keeps first child when not a header', () => {
  const html = `
    <div class="article">
      <p>First paragraph is kept.</p>
      <p>Second paragraph of content.</p>
      <h2>Section Heading</h2>
      <p>Section content.</p>
    </div>
  `
  const $ = cheerio.load(html)
  const $container = $('.article')
  const cleaned = prepareArticleChildren($, $container)
  const result = createArticleContainerElement($, cleaned)

  expect(result.html()).toMatchInlineSnapshot(
    `"<p>First paragraph is kept.</p><p>Second paragraph of content.</p><h2>Section Heading</h2><p>Section content.</p>"`,
  )
})

test('removes first child when it is a shallow wrapper around a header', () => {
  const html = `
    <div class="article">
      <div class="sc-a20578d5-3 cZSIAE"><h2 class="sc-a20578d5-1 iwiLRV">Why does SSH send 100 packets per keystroke?</h2><div class="sc-a20578d5-2 gtTYIc"><p>And why do I care?</p><p>Jan 22, 2026</p></div></div>
      <p>First paragraph of actual content.</p>
      <p>Second paragraph of content.</p>
      <h2>Section Heading</h2>
      <p>Section content.</p>
    </div>
  `
  const $ = cheerio.load(html)
  const $container = $('.article')
  const cleaned = prepareArticleChildren($, $container)
  const result = createArticleContainerElement($, cleaned)

  expect(result.html()).toMatchInlineSnapshot(
    `"<p>First paragraph of actual content.</p><p>Second paragraph of content.</p><h2>Section Heading</h2><p>Section content.</p>"`,
  )
})

test('keeps first child when it contains a header but has many children', () => {
  // it contains the title heading but also has many other children
  // so it should not be treated as a thin title wrapper
  const html = `
    <div class="article">
      <div class="lede">
        <nav><ul><li>Category</li></ul></nav>
        <h1>Article Title</h1>
        <p>By John Smith</p>
        <time>April 20, 2026</time>
        <p>Introduction paragraph with real content.</p>
        <p>More content paragraph here.</p>
      </div>
    </div>
  `
  const $ = cheerio.load(html)
  const $container = $('.article')
  const cleaned = prepareArticleChildren($, $container)

  expect(cleaned.length).toBe(1)
})

describe('table of content lists at the start of article', () => {
  test('removes bare heading that immediately follows a removed TOC', () => {
    const html = `
    <div class="article">
      <ul>
        <li><a href="#introduction">Introduction</a></li>
        <li><a href="#getting-started">Getting Started</a></li>
        <li><a href="#api-reference">API Reference</a></li>
        <li><a href="#examples">Examples</a></li>
      </ul>
      <h2>Introduction</h2>
      <p>Article content here.</p>
      <p>More content.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(
      `"<p>Article content here.</p><p>More content.</p>"`,
    )
  })

  test('removes TOC list with hash links', () => {
    const html = `
    <div class="article">
      <ul>
        <li><a href="#introduction">Introduction</a></li>
        <li><a href="#getting-started">Getting Started</a></li>
        <li><a href="#api-reference">API Reference</a></li>
        <li><a href="#examples">Examples</a></li>
      </ul>
      <p>Article content here.</p>
      <p>More content.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(
      `"<p>Article content here.</p><p>More content.</p>"`,
    )
  })

  test('removes TOC list anywhere in document', () => {
    const html = `
    <div class="article">
      <p>First paragraph.</p>
      <p>Second paragraph.</p>
      <ul>
        <li><a href="#introduction">Introduction</a></li>
        <li><a href="#getting-started">Getting Started</a></li>
        <li><a href="#api-reference">API Reference</a></li>
        <li><a href="#examples">Examples</a></li>
      </ul>
      <p>Content after TOC.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(
      `"<p>First paragraph.</p><p>Second paragraph.</p><p>Content after TOC.</p>"`,
    )
  })

  test('removes list of relative links (nav-like)', () => {
    const html = `
    <div class="article">
      <ul>
        <li><a href="./page-1">Page 1</a></li>
        <li><a href="./page-2">Page 2</a></li>
        <li><a href="./page-3">Page 3</a></li>
        <li><a href="./page-4">Page 4</a></li>
      </ul>
      <p>Article content here.</p>
      <p>More content.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(
      `"<p>Article content here.</p><p>More content.</p>"`,
    )
  })

  test('removes TOC with hash links nested in complex markup', () => {
    const html = `
    <div class="article">
      <ul>
        <li class="nav-item">
          <span class="wrapper">
            <a href="#section-1">Section 1</a>
          </span>
        </li>
        <li class="nav-item">
          <span class="wrapper">
            <a href="#section-2">Section 2</a>
          </span>
        </li>
        <li class="nav-item">
          <span class="wrapper">
            <a href="#section-3">Section 3</a>
          </span>
        </li>
        <li class="nav-item">
          <span class="wrapper">
            <div><a href="#section-4">Section 4</a></div>
          </span>
        </li>
      </ul>
      <p>Article content.</p>
      <p>More content.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(
      `"<p>Article content.</p><p>More content.</p>"`,
    )
  })

  test('keeps legitimate content lists', () => {
    const html = `
    <div class="article">
      <p>Here are the steps:</p>
      <ul>
        <li>Install the package</li>
        <li>Configure your setup</li>
        <li>Run the application</li>
      </ul>
      <p>More content here.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(
      `
    "<p>Here are the steps:</p><ul>
            <li>Install the package</li>
            <li>Configure your setup</li>
            <li>Run the application</li>
          </ul><p>More content here.</p>"
  `,
    )
  })

  test('keeps a nested list of links inside a content list', () => {
    const html = `
    <div class="article">
      <p>Tools I use:</p>
      <ul>
        <li>Editors and build tools
          <ul>
            <li><a href="https://www.vim.org">Vim</a></li>
            <li><a href="https://git-scm.com">Git</a></li>
            <li><a href="https://www.gnu.org/software/make">Make</a></li>
          </ul>
        </li>
        <li>A terminal with tabs</li>
      </ul>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toContain('Vim')
    expect(result.html()).toContain('Make')
  })

  test('removes nested TOC list inside div wrapper', () => {
    const html = `
    <div class="article">
      <div class="toc-wrapper">
        <ul>
          <li><a href="#section-1">Section 1</a></li>
          <li><a href="#section-2">Section 2</a></li>
          <li><a href="#section-3">Section 3</a></li>
          <li><a href="#section-4">Section 4</a></li>
        </ul>
      </div>
      <p>Article content.</p>
      <p>More content.</p>
    </div>
  `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchInlineSnapshot(
      `"<p>Article content.</p><p>More content.</p>"`,
    )
  })
})

describe('figcaption normalisation', () => {
  test('moves figcaption text to img alt and removes figcaption', () => {
    const html = `
    <div class="article">
      <p>Some text</p>
      <figure>
        <img src="mcvoy.jpg" alt="Larry McVoy, Linux Expo, 1999">
        <figcaption>Larry McVoy, Linux Expo, 1999</figcaption>
      </figure>
      <p>More text</p>
    </div>
    `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchSnapshot()
  })

  test('handles multiple figures in same document', () => {
    const html = `
    <div class="article">
      <figure>
        <img src="first.jpg" alt="First image">
        <figcaption>First caption</figcaption>
      </figure>
      <p>Some text between figures</p>
      <figure>
        <img src="second.jpg" alt="Second image">
        <figcaption>Second caption</figcaption>
      </figure>
    </div>
    `
    const $ = cheerio.load(html)
    const $container = $('.article')
    const cleaned = prepareArticleChildren($, $container)
    const result = createArticleContainerElement($, cleaned)

    expect(result.html()).toMatchSnapshot()
  })
})

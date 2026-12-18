import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import * as cheerio from 'cheerio'
import {describe, expect, test} from 'vitest'
import {ParseError} from '../ParseError'
import {createTestParser} from '../test/createTestParser'
import {DefaultParser} from './DefaultParser'

const testOptions = {
  minChildren: 6,
  minPercent: 75,
  minTextLength: 0,
}
const testDefaultParser = createTestParser(new DefaultParser(testOptions))

type ExtractableDefaultParser = {
  extract(args: {$: cheerio.CheerioAPI; url: string}): Promise<unknown>
}

// each test here acts like an integration test
// and runs the full pipeline
describe('basic article extraction', () => {
  const input = `
  <!DOCTYPE html>
  <html>
  <body>
    <header>
      <p>header content that could be ignored</p>
      <p>header content that could be ignored</p>
    </header>
    <article>
      <h1>Understanding JavaScript Array Methods</h1>
      <p>JavaScript arrays come with powerful built-in methods that make data transformation straightforward. Understanding these methods is crucial for writing clean, functional code.</p>

      <h2>The Map Method</h2>
      <p>The map function is one of the most commonly used array methods. It transforms arrays by applying a function to each element, returning a new array without modifying the original. This immutability is a key principle in functional programming.</p>

      <div>
        <h2>Amet itaque suscipit a deleniti</h2>
        <p>Ipsum quas vel ipsum cumque illo delectus Accusamus</p>
      </div>

      <p>Here's a practical example showing how map works with numbers:</p>
      <pre><code class="language-js">const numbers = [1, 2, 3, 4, 5];
  const doubled = numbers.map(n => n * 2);
  console.log(doubled); // [2, 4, 6, 8, 10]</code></pre>

      <p>The map method takes a callback function that receives three arguments: the current element, the index, and the entire array. Most of the time you'll only need the first argument.</p>
      <p>Ipsum corrupti sint quos voluptatibus consequuntur Adipisicing omnis sed molestias veritatis fuga et sint iste laborum Vero facere facilis fugit eum quasi optio? Fugit facilis ullam quas maiores minima Eos</p>
      <p>Dolor explicabo aspernatur obcaecati amet quod Cupiditate minus expedita ea error doloribus Cupiditate esse quae in quaerat similique molestias Earum?</p>

      <h2>Practical Applications</h2>
      <p>Map shines when you need to transform data structures. For instance, extracting specific properties from objects, formatting strings, or performing calculations across datasets.</p>
    </article>

    <aside>
      <p>Sidebar content that should be ignored</p>
    </aside>
  </body>
  </html>
  `

  test('html', async () => {
    const html = await testDefaultParser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toMatchSnapshot()
  })

  test('markdown', async () => {
    const markdown = await testDefaultParser.parse({
      url: 'http://example.com',
      html: input,
    })
    expect(markdown).toMatchSnapshot()
  })
})

test('throws a parse error when no article container can be found', async () => {
  const $ = cheerio.load('<body><p>Article text</p></body>')
  $('body').remove()
  const parser = new DefaultParser() as unknown as ExtractableDefaultParser

  await expect(
    parser.extract({$, url: 'http://example.com'}),
  ).rejects.toMatchObject({
    message: 'no article found',
    details: {parser: 'DefaultParser'},
  })
})

test('reports the closest rejected candidate with a parse error', async () => {
  const linkText = 'Navigation link with enough text to pass the text check. '
  const list = `
    <ul>
      <li><a href="#one">${linkText.repeat(3)}</a></li>
      <li><a href="#two">${linkText.repeat(3)}</a></li>
      <li><a href="#three">${linkText.repeat(3)}</a></li>
    </ul>
  `
  const $ = cheerio.load(`
    <body>
      <article id="weak"><h2>Short heading</h2></article>
      <article id="closest" class="story featured">
        ${list.repeat(3)}
      </article>
    </body>
  `)
  const parser = new DefaultParser() as unknown as ExtractableDefaultParser

  await expect(
    parser.extract({$, url: 'http://example.com'}),
  ).rejects.toMatchObject({
    message: 'no article found',
    details: {
      parser: 'DefaultParser',
      candidate: {
        tag: 'article',
        id: 'closest',
        className: 'story featured',
        articleChildrenCount: 3,
        textLength: expect.any(Number),
        childrenCount: 3,
        articlePercent: 100,
      },
    },
  })
})

test('does not retain candidate diagnostics between extractions', async () => {
  const parser = new DefaultParser({
    minChildren: 2,
    minPercent: 60,
    minTextLength: 100,
  }) as unknown as ExtractableDefaultParser
  const firstDocument = cheerio.load(
    '<body><article><h2>Rejected heading</h2></article></body>',
  )

  await expect(
    parser.extract({
      $: firstDocument,
      url: 'http://example.com/first',
    }),
  ).rejects.toBeInstanceOf(ParseError)

  const secondDocument = cheerio.load('<html></html>')
  secondDocument('body').remove()

  await expect(
    parser.extract({
      $: secondDocument,
      url: 'http://example.com/second',
    }),
  ).rejects.toHaveProperty('details', {parser: 'DefaultParser'})
})
describe('article discovery and extraction', () => {
  test('finds article with metadata before content', async () => {
    const input = `
  <div class="container">
    <div>
      <div class="meta">Published: Yesterday</div>
      <div class="meta">Reading time: 5 min</div>
    </div>
    <p>First paragraph of content.</p>
    <p>Second paragraph.</p>
    <h2>Section One</h2>
    <div>
      <div class="meta"><div><p>this is nested<p></div></div>
      <div class="meta"><p>this is also nested</p></div>
    </div>
    <p>Content for section one.</p>
    <ul><li>Point one</li><li>Point two</li></ul>
    <h2>Section Two</h2>
    <p>More content here.</p>
    <pre><code>const x = 1;</code></pre>
    <p>Final thoughts.</p>
  </div>
  `
    const html = await testDefaultParser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toMatchSnapshot()
  })

  test('handles first element to be found being the actual article parent', async () => {
    const fixture = readFileSync(
      join(import.meta.dirname, 'fixtures/article-example.html'),
      'utf-8',
    )
    const testParser = createTestParser(new DefaultParser())
    const markdown = await testParser.parse({
      url: 'http://example.com',
      html: fixture,
    })

    expect(markdown).toContain(
      'The size of your plate can influence how much food you eat',
    )
  })

  test('uses body container when body-level sections collapse to one dominant candidate', async () => {
    const paragraph =
      'This paragraph has enough narrative article text to pass the prose checks and model a real long-form section. '.repeat(
        6,
      )
    const longParagraph = paragraph.repeat(4)
    const html = `
      <body>
        <section class="page">
          <h2>1 Background</h2>
          <p>Background marker. ${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
        </section>
        <div class="section-divider"></div>
        <section class="page">
          <h2>2 Method</h2>
          <p>Method marker. ${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
        </section>
        <div class="section-divider"></div>
        <section class="page-wide">
          <h2>3 Results</h2>
          <p>Results marker. ${longParagraph}</p>
          <p>${longParagraph}</p>
          <p>${longParagraph}</p>
          <p>${longParagraph}</p>
          <p>${longParagraph}</p>
        </section>
        <div class="section-divider"></div>
        <section class="page">
          <h2>4 Discussion</h2>
          <p>Discussion marker. ${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
        </section>
      </body>
    `
    const parser = createTestParser(new DefaultParser())
    const markdown = await parser.parse({
      url: 'http://example.com',
      html,
    })

    expect(markdown).toContain('Background marker')
    expect(markdown).toContain('Method marker')
    expect(markdown).toContain('Results marker')
    expect(markdown).toContain('Discussion marker')
  })

  test('semantic article element with sibling wrapper also containing stray element', async () => {
    const parser = createTestParser(
      new DefaultParser({minTextLength: 0, minChildren: 3, minPercent: 75}),
    )
    const html = `
      <div class="outer">
        <article>
          <img src="hero.jpg" alt="hero">
          <div class="content">
            <p>Article paragraph one with enough text.</p>
            <p>Article paragraph two with enough text.</p>
            <p>Article paragraph three with enough text.</p>
          </div>
        </article>
        <aside>
          <p>Aside item one</p>
          <p>Aside item two</p>
          <p>Aside item three</p>
        </aside>
        <img src="tracker.gif" alt="">
      </div>
    `
    const markdown = await parser.parse({
      url: 'http://example.com',
      html,
    })

    expect(markdown).toContain('Article paragraph')
    expect(markdown).not.toContain('Aside item')
  })

  test('parses table elements', async () => {
    const parser = createTestParser(
      new DefaultParser({minChildren: 2, minPercent: 50, minTextLength: 0}),
    )
    const input = `
      <div>
        <p>First news paragraph with substantial content.</p>
        <p>Second paragraph continuing the story.</p>
        <table>
          <thead>
            <tr>
              <th scope="col">Person</th>
              <th scope="col">Most interest in</th>
              <th scope="col">Age</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Chris</th>
              <td>HTML tables</td>
              <td>22</td>
            </tr>
            <tr>
              <th scope="row">Dennis</th>
              <td>Web accessibility</td>
              <td>45</td>
            </tr>
            <tr>
              <th scope="row">Sarah</th>
              <td>JavaScript frameworks</td>
              <td>29</td>
            </tr>
            <tr>
              <th scope="row">Karen</th>
              <td>Web performance</td>
              <td>36</td>
            </tr>
          </tbody>
        </table>
        <p>Third paragraph with more details.</p>
        <p>Fourth paragraph expanding on the topic.</p>
      </div>
    `

    const html = await parser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toMatchSnapshot()

    const markdown = await parser.parse({
      url: 'http://example.com',
      html: input,
    })
    expect(markdown).toMatchSnapshot()
  })

  test('handles news style all paragraphs', async () => {
    const input = `
  <div id="maincontent">
    <p>First news paragraph with substantial content.</p>
    <p>Second paragraph continuing the story.</p>
    <p>Third paragraph with more details.</p>
    <p>Fourth paragraph expanding on the topic.</p>
    <p>Fifth paragraph with quotes.</p>
    <p>Sixth paragraph with analysis.</p>
    <p>Seventh paragraph with background.</p>
    <p>Eighth paragraph with context.</p>
    <p>Ninth paragraph with implications.</p>
    <p>Tenth paragraph with conclusion.</p>
    <p>Eleventh paragraph wrapping up.</p>
  </div>
  `
    const html = await testDefaultParser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toMatchSnapshot()
  })

  test('finds article when each paragraph is wrapped in its own single-child div', async () => {
    const input = `
  <div class="page">
    <div id="content">
      <div class="block"><p>First paragraph of content.</p></div>
      <div class="block"><p>Second paragraph of content.</p></div>
      <div class="block"><p>Third paragraph of content.</p></div>
      <div class="block"><p>Fourth paragraph of content.</p></div>
      <div class="block"><p>Fifth paragraph of content.</p></div>
      <div class="block"><p>Sixth paragraph of content.</p></div>
    </div>
  </div>
  `
    const html = await testDefaultParser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toContain('First paragraph')
    expect(html).toContain('Sixth paragraph')
  })

  test('handles nested article container', async () => {
    const input = `
  <div class="page">
    <div class="wrapper">
      <div id="content">
        <p>Article starts here.</p>
        <p>More content.</p>
        <h2>Section</h2>
        <p>Section content.</p>
        <ul><li>Point</li></ul>
        <pre><code>code</code></pre>
        <p>More text.</p>
        <h3>Subsection</h3>
        <p>More text.</p>
        <p>More text.</p>
        <p>Conclusion.</p>
      </div>
    </div>
  </div>
  `
    const html = await testDefaultParser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toMatchSnapshot()
  })

  test('finds article text separated by br elements instead of paragraphs', async () => {
    const sentence = 'Article text written as plain text between line breaks. '
    const pagination = `
      <div class="comment-nav">
        <div class="navlabel">Pages</div>
        <ul><li><a href="?p=1">1</a></li><li><a href="?p=2">2</a></li></ul>
      </div>
    `
    const input = `
  <section>
    <article class="news-article">
      ${sentence.repeat(3)}<br><br>
      ${sentence.repeat(3)}<br><br>
      <font size="5">Section heading</font><br><br>
      ${sentence.repeat(3)}<br>
      ${sentence.repeat(3)}<br><br>
      ${sentence.repeat(3)}<br><br>
      ${sentence.repeat(3)}
    </article>
    <div class="container comments">
      <h2>2 comments</h2>
      ${pagination}
      <ol>
        <li>${'Reader comment text. '.repeat(10)}</li>
        <li>${'Reader comment text. '.repeat(10)}</li>
      </ol>
      ${pagination}
    </div>
  </section>
  `
    const html = await createTestParser(new DefaultParser()).parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    const text = html.replace(/\s+/g, ' ')
    expect(text.match(/Article text written/g)).toHaveLength(18)
    expect(html).not.toContain('Pages')
  })
})

describe('content filtering', () => {
  test('rejects sidebar with paragraphs but mostly links', async () => {
    const input = `
  <aside>
    <p>Related Articles:</p>
    <a href="#">Article 1</a>
    <a href="#">Article 2</a>
    <a href="#">Article 3</a>
    <a href="#">Article 4</a>
    <a href="#">Article 5</a>
    <a href="#">Article 6</a>
    <a href="#">Article 7</a>
    <a href="#">Article 8</a>
    <a href="#">Article 9</a>
    <a href="#">Article 10</a>
  </aside>
  <article>
    <p>Real content.</p>
    <p>More content.</p>
    <h2>Heading</h2>
    <p>Content.</p>
    <ul><li>Item</li></ul>
    <p>More.</p>
    <pre><code>code</code></pre>
    <p>More.</p>
    <p>More.</p>
    <p>Final.</p>
  </article>
  `
    const html = await testDefaultParser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toMatchSnapshot()
  })
})

describe('code block handling', () => {
  test('handles wrapper divs around code blocks', async () => {
    const input = `
  <article>
    <p>Introduction paragraph.</p>
    <h2>Code Example</h2>
    <p>Here's how it works:</p>
    <div class="code-wrapper">
      <pre><code>function test() { return true; }</code></pre>
    </div>
    <p>Explanation of code.</p>
    <div class="code-wrapper">
      <pre><code>const x = 10;</code></pre>
    </div>
    <h2>More Content</h2>
    <p>Additional paragraph.</p>
    <ul><li>Item one</li><li>Item two</li></ul>
    <p>Conclusion.</p>
  </article>
  `
    const html = await testDefaultParser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toMatchSnapshot()
  })
})

describe('element density handling', () => {
  test('handles other dense element types', async () => {
    const input = `
  <article>
    <h2>Real content.</h2>
    <h2>Real content.</h2>
    <h2>Real content.</h2>
    <h2>Real content.</h2>
    <h3>Real content.</h3>
    <h3>Real content.</h3>
    <h3>Real content.</h3>
    <h3>Real content.</h3>
    <h3>Real content.</h3>
    <h3>Real content.</h3>
    <h3>Real content.</h3>
  </article>
  `
    const html = await testDefaultParser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toMatchSnapshot()
  })
})

describe('astro pre tag handling', () => {
  test('extracts content from astro-pre fixture', async () => {
    const fixture = readFileSync(
      join(import.meta.dirname, 'fixtures/astro-pre.html'),
      'utf-8',
    )
    const markdown = await testDefaultParser.parse({
      url: 'http://example.com',
      html: fixture,
    })

    expect(markdown).toBeTruthy()
    expect(markdown.length).toBeGreaterThan(1000)

    expect(markdown).toContain('Time makes fools of us all')
    expect(markdown).toContain('JavaScript has _character_')

    expect(markdown).toMatch(/```js/)

    expect(markdown).toContain('new Date(2026, 1, 1)')
    expect(markdown).toContain('Temporal.Now.plainDateISO()')
    expect(markdown).toContain('const theDate = new Date()')
  })
})

test('keeps code from read-only code editor widgets', async () => {
  const fixture = readFileSync(
    join(import.meta.dirname, 'fixtures/react-simple-code-editor.html'),
    'utf-8',
  )
  const parser = createTestParser(new DefaultParser())
  const markdown = await parser.parse({
    url: 'https://www.rob.directory/blog/react-from-scratch',
    html: fixture,
  })

  const $ = cheerio.load(fixture)
  const textareaCode = $('textarea')
    // markdown code blocks drop trailing newlines
    .map((_i, el) => $(el).text().replace(/\n+$/, ''))
    .get()
  const codeBlocks = [...markdown.matchAll(/^```\n([\s\S]*?)\n```$/gm)].map(
    (match) => match[1],
  )

  expect(textareaCode).toHaveLength(34)
  expect(codeBlocks).toEqual(textareaCode)
})

test('extracts the document main beside fixed navigation and a sidebar', async () => {
  const paragraph =
    'This paragraph contains enough prose to model the document content on a page with a sidebar. '.repeat(
      3,
    )
  const html = `
    <body class="nav-fixed light-theme">
      <header id="page-header" class="fixed-header">
        <nav class="navigation">
          <ul class="navigation-list">
            <li><a href="/">Home</a></li>
          </ul>
        </nav>
      </header>
      <div id="page-content" class="page-layout">
        <aside class="sidebar">
          <nav aria-label="Table of contents">
            <h2>On this page</h2>
            <ul><li><a href="#first-section">First section</a></li></ul>
          </nav>
        </aside>
        <main class="content page-columns" id="document-content">
          <header class="title-block"><h1>Article title</h1></header>
          <p>${paragraph}</p>
          <h2 id="first-section">First section</h2>
          <p>${paragraph}</p>
          <h2>Second section</h2>
          <p>${paragraph}</p>
        </main>
      </div>
    </body>
  `

  const parser = createTestParser(new DefaultParser())
  const markdown = await parser.parse({url: 'http://example.com', html})

  expect(markdown).toContain('First section')
  expect(markdown).toContain('Second section')
  expect(markdown).not.toContain('On this page')
})

describe('sibling container detection', () => {
  test('extracts article content split across sibling containers', async () => {
    const input = `
      <main>
        <div class="container">
          <article class="inner">
            <div class="one">
              <p>first section content</p>
              <p>first section content</p>
              <p>first section content</p>
              <p>first section content</p>
              <p>first section content</p>
              <p>first section content</p>
            </div>
            <section class="two">
              <p>second section content</p>
              <p>second section content</p>
              <p>second section content</p>
              <p>second section content</p>
              <p>second section content</p>
              <p>second section content</p>
            </section>
            <div class="three">
              <div class="three-inner">
                <p>third section content</p>
                <p>third section content</p>
                <p>third section content</p>
                <p>third section content</p>
                <p>third section content</p>
                <p>third section content</p>
              </div>
            </div>
          </article>
          <aside>
            <p>sidebar content</p>
          </aside>
        </div>
      </main>
    `
    const html = await testDefaultParser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toMatchSnapshot()
  })

  test('extracts article content split across typed sibling divs with interleaved headings and images', async () => {
    const input = `
      <div class="content-blocks">
        <div class="text-container">
          <div class="text">
            <p>first paragraph of article content here</p>
            <p>second paragraph of article content here</p>
            <p>third paragraph of article content here</p>
            <p>fourth paragraph of article content here</p>
            <p>fifth paragraph of article content here</p>
            <p>sixth paragraph of article content here</p>
          </div>
          <div class="heading">
            <h2>Section one heading</h2>
          </div>
          <div class="text">
            <p>seventh paragraph of article content here</p>
            <p>eighth paragraph of article content here</p>
            <p>ninth paragraph of article content here</p>
            <p>tenth paragraph of article content here</p>
            <p>eleventh paragraph of article content here</p>
            <p>twelfth paragraph of article content here</p>
          </div>
          <div class="image">
            <figure><img src="photo.jpg" alt="a photo"></figure>
          </div>
          <div class="heading">
            <h2>Section two heading</h2>
          </div>
          <div class="text">
            <p>thirteenth paragraph of article content here</p>
            <p>fourteenth paragraph of article content here</p>
            <p>fifteenth paragraph of article content here</p>
            <p>sixteenth paragraph of article content here</p>
            <p>seventeenth paragraph of article content here</p>
            <p>eighteenth paragraph of article content here</p>
          </div>
        </div>
      </div>
    `
    const parser = createTestParser(
      new DefaultParser({minTextLength: 0, minChildren: 6, minPercent: 75}),
    )
    const html = await parser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toContain('first paragraph')
    expect(html).toContain('seventh paragraph')
    expect(html).toContain('thirteenth paragraph')
    expect(html).toContain('Section one heading')
    expect(html).toContain('Section two heading')
  })

  test('keeps every sibling section when one section is much longer than the rest', async () => {
    const fixture = readFileSync(
      join(import.meta.dirname, 'fixtures/react-blog-split-sections.html'),
      'utf-8',
    )
    const parser = createTestParser(new DefaultParser())
    const markdown = await parser.parse({
      url: 'https://react.dev/blog/2026/09/09/react-19-3',
      html: fixture,
    })

    expect(markdown).toContain('React 19.3 is now available on npm!')
    expect(markdown).toContain('animates with a smooth cross-fade')
    expect(markdown).toContain(
      'One of the most exciting things about View Transitions',
    )
    expect(markdown).toContain('animations with Suspense work best')
    expect(markdown).toContain('Other notable changes')
  })

  test('keeps every sibling section when one section is mostly a long prompt block', async () => {
    const fixture = readFileSync(
      join(import.meta.dirname, 'fixtures/claude-blog-split-sections.html'),
      'utf-8',
    )
    const parser = createTestParser(new DefaultParser())
    const markdown = await parser.parse({
      url: 'https://claude.dev/blog/rethinking-claude-code-best-practices/',
      html: fixture,
    })

    expect(markdown).toContain(
      'Our best practices for Claude Code have shifted a lot this year.',
    )
    expect(markdown).toContain('Part 1 of 4: Steering')
    expect(markdown).toContain('Part 3 of 4: Checking')
    expect(markdown).toContain('GIVE CLAUDE A BIGGER TASK')
  })
})

describe('multi pass extraction', () => {
  test('short article fails defaults (542 text length)', async () => {
    const input = `
      <body>
        <div class="post">
          <p>Package managers have tradeoffs. Here is what matters.</p>
          <h2>Speed</h2>
          <p>bun install is fast because it uses a binary lockfile and aggressive caching.</p>
          <h2>Compatibility</h2>
          <p>npm has the widest compatibility surface. Most tooling assumes it.</p>
          <h2>Compatibility</h2>
          <p>npm has the widest compatibility surface. Most tooling assumes it.</p>
          <h2>Verdict</h2>
          <p>Use bun for greenfield projects, npm when you need certainty.</p>
          <p>Use bun for greenfield projects, npm when you need certainty.</p>
        </div>
      </body>
    `
    const parser = createTestParser(new DefaultParser())
    const html = await parser.parseToHtml({
      url: 'http://example.com',
      html: input,
    })
    expect(html).toContain('Package managers')
    expect(html).toContain('Use bun')
  })

  test('throws when no candidate passes scoring', async () => {
    const input = `
      <body>
        <nav>
          <a href="/">Home</a>
          <a href="/about">About</a>
        </nav>
        <article>
          <p>Short article that has too few children to score.</p>
          <p>Second paragraph.</p>
          <p>Third paragraph.</p>
        </article>
      </body>
    `
    const parser = createTestParser(new DefaultParser())
    await expect(
      parser.parseToHtml({url: 'http://example.com', html: input}),
    ).rejects.toThrowError('no article found')
  })
})

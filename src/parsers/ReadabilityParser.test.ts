import {expect, test} from 'vitest'
import {createTestParser} from '../test/createTestParser'
import {ReadabilityParser} from './ReadabilityParser'

const parser = createTestParser(new ReadabilityParser())

const paragraph =
  'Automatic programming dramatically speeds up writing software in certain use cases and changes how teams plan their work. '.repeat(
    4,
  )

test('extracts article content and drops the page wrapper', async () => {
  const input = `
      <html>
      <head><title>A new era for software testing</title></head>
      <body>
        <nav>
          <a href="/">Home</a>
          <a href="/about">About</a>
        </nav>
        <div class="wrapper">
          <h1>A new era for software testing</h1>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
        </div>
        <footer><a href="/privacy">Privacy</a></footer>
      </body>
      </html>
    `
  const html = await parser.parseToHtml({
    url: 'http://example.com/news/168',
    html: input,
  })
  expect(html).toContain('readstack-content')
  expect(html).not.toContain('readability-page-1')
  expect(html).toContain('Automatic programming')
  expect(html).not.toContain('Privacy')
  // the title heading is dropped like the other parsers do, because the
  // title comes from the page head instead
  expect(html).not.toContain('A new era for software testing')
  expect(html).toMatchSnapshot()
})

test('keeps the data-language attribute on code blocks', async () => {
  const input = `
      <html>
      <body>
        <div class="wrapper">
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <pre data-language="ts"><code>const answer = 42</code></pre>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
        </div>
      </body>
      </html>
    `
  const markdown = await parser.parse({
    url: 'http://example.com/post',
    html: input,
  })
  expect(markdown).toContain('```ts\nconst answer = 42\n```')
})

test('throws for a very short article', async () => {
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
  await expect(
    parser.parseToHtml({url: 'http://example.com', html: input}),
  ).rejects.toThrow('no article found')
})

test('throws when readable text is below the minimum length', async () => {
  // the page passes the readerable check, so the length check has to reject it
  const strictParser = createTestParser(
    new ReadabilityParser({minTextLength: 5000}),
  )
  const input = `
      <body>
        <div class="wrapper">
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
        </div>
      </body>
    `
  await expect(
    strictParser.parseToHtml({url: 'http://example.com', html: input}),
  ).rejects.toThrow('no article found')
})

test('picks the comment body over a short article heading', async () => {
  const firstParagraph =
    'Automatic programming dramatically speeds up writing software in certain use cases. '.repeat(
      25,
    )
  const secondParagraph =
    'Language models can support quality assurance by checking release behavior from the user point of view. '.repeat(
      25,
    )
  const input = `
      <body>
        <div id="content">
          <section id="newslist">
            <article data-news-id="168">
              <h2><a href="/news/168">A new era for software testing</a></h2>
            </article>
          </section>
          <topcomment>
            <article class="comment" data-comment-id="168-" id="168-">
              <span class="info">antirez 9 days ago.</span>
              <pre>${firstParagraph}

${secondParagraph}</pre>
            </article>
          </topcomment>
        </div>
      </body>
    `
  const html = await parser.parseToHtml({
    url: 'http://example.com/news/168',
    html: input,
  })
  expect(html).toContain('Automatic programming')
  expect(html).not.toContain('A new era for software testing')

  const markdown = await parser.parse({
    url: 'http://example.com/news/168',
    html: input,
  })
  expect(markdown).toContain('Automatic programming')
  expect(markdown).not.toContain('```')
})

import {afterEach, describe, expect, test, vi} from 'vitest'
import {DefaultParser} from './DefaultParser'
import {ReadabilityParser} from './ReadabilityParser'
import {parseArticle} from './registry'

const paragraph =
  'Automatic programming dramatically speeds up writing software in certain use cases and changes how teams plan their work. '.repeat(
    4,
  )

describe('parser order', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('readability is not used when the default parser succeeds', async () => {
    const readabilitySpy = vi.spyOn(ReadabilityParser.prototype, 'parse')
    const input = `
      <html>
      <head><title>Six paragraphs</title></head>
      <body>
        <div class="article">
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
        </div>
      </body>
      </html>
    `
    const output = await parseArticle({url: 'http://example.com', html: input})
    expect(output.markdown).toContain('Automatic programming')
    expect(readabilitySpy).not.toHaveBeenCalled()
  })

  test('readability runs after the default parser throws', async () => {
    const defaultSpy = vi.spyOn(DefaultParser.prototype, 'parse')
    const readabilitySpy = vi.spyOn(ReadabilityParser.prototype, 'parse')
    const input = `
      <html>
      <head><title>Short article</title></head>
      <body>
        <article>
          <p>${paragraph}</p>
          <p>${paragraph}</p>
        </article>
      </body>
      </html>
    `
    const output = await parseArticle({url: 'http://example.com', html: input})
    expect(output.markdown).toContain('Automatic programming')
    expect(defaultSpy).toHaveBeenCalledTimes(1)
    await expect(defaultSpy.mock.results[0]!.value).rejects.toThrow(
      'no article found',
    )
    expect(readabilitySpy).toHaveBeenCalledTimes(1)
  })
})

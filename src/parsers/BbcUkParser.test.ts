import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {expect, test} from 'vitest'
import {BbcUkParser} from './BbcUkParser'

const parser = new BbcUkParser()

test('removes byline, metadata, and link blocks from the article', async () => {
  const html = readFileSync(
    join(import.meta.dirname, 'fixtures/bbc-uk-news.html'),
    'utf-8',
  )
  const {markdown} = await parser.parse({
    url: 'https://www.bbc.co.uk/news/articles/cmx28pdqp3r3o',
    html,
  })

  expect(markdown).toMatchSnapshot()
})

test('matches bbc.co.uk urls only', () => {
  expect(parser.canParse('https://www.bbc.co.uk/news/articles/x')).toBe(true)
  expect(parser.canParse('https://bbc.co.uk/news/articles/x')).toBe(true)
  expect(parser.canParse('https://www.bbc.com/news/articles/x')).toBe(false)
  expect(parser.canParse('https://example.com/?u=bbc.co.uk')).toBe(false)
})

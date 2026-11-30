import * as cheerio from 'cheerio'
import {expect, test} from 'vitest'
import {convertStyledSvgsToImages} from './styledSvgToImage'

test('replaces a pre holding a styled svg with an image of the svg', () => {
  const html = `<p>Diagram:</p><pre class="mermaid"><svg id="chart" width="100%" viewBox="0 0 200 100" aria-label="Event loop"><style>#chart rect{fill:red}</style><script>alert(1)</script><rect width="10" height="10"></rect><text>Label&nbsp;one</text></svg></pre>`
  const $ = cheerio.load(convertStyledSvgsToImages(html))

  expect($('pre')).toHaveLength(0)
  expect($('body > svg')).toHaveLength(0)

  const $img = $('body > img')
  expect($img.attr('alt')).toBe('Event loop')

  const src = $img.attr('src') ?? ''
  const prefix = 'data:image/svg+xml;base64,'
  expect(src.startsWith(prefix)).toBe(true)

  const svg = Buffer.from(src.slice(prefix.length), 'base64').toString('utf8')
  const $svg = cheerio.load(svg, {xml: true})('svg')
  expect($svg.attr('xmlns')).toBe('http://www.w3.org/2000/svg')
  expect($svg.attr('width')).toBe('200')
  expect($svg.attr('height')).toBe('100')
  expect($svg.attr('style')).toBe('background-color: white;')
  expect(svg).toContain('<style>#chart rect{fill:red}</style>')
  expect(svg).not.toContain('<script')
  expect(svg).not.toContain('&nbsp;')
})

test('keeps an svg without a style block inline', () => {
  const html = `<p>Icon:</p><svg viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"></circle></svg>`

  expect(convertStyledSvgsToImages(html)).toBe(html)
})

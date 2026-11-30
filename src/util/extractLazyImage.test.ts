import * as cheerio from 'cheerio'
import {describe, expect, test} from 'vitest'
import {extractLazyImage} from './extractLazyImage'

function getImgSrc(html: string) {
  const $ = cheerio.load(html)
  return extractLazyImage($('img')).attr('src')
}

describe('data attributes', () => {
  test('handles valid src attribute value', () => {
    expect(getImgSrc('<img src="/images/example.png">')).toBe(
      '/images/example.png',
    )
    expect(
      getImgSrc(
        `<img src="data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%201400%20803'%3E%3Crect%20width='1400'%20height='803'%20fill='%23e5e7eb'/%3E%3Ctext%20x='50%25'%20y='50%25'%20fill='%239ca3af'%20font-size='48'%20text-anchor='middle'%3ELoading%3C/text%3E%3C/svg%3E">`,
      ),
    ).toBe(
      `data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%201400%20803'%3E%3Crect%20width='1400'%20height='803'%20fill='%23e5e7eb'/%3E%3Ctext%20x='50%25'%20y='50%25'%20fill='%239ca3af'%20font-size='48'%20text-anchor='middle'%3ELoading%3C/text%3E%3C/svg%3E`,
    )
  })

  test('handles invalid src attribute value', () => {
    expect(getImgSrc('<img src="" data-src="/images/example.png">')).toBe(
      '/images/example.png',
    )
    expect(getImgSrc('<img src="#" data-src="/images/example.png">')).toBe(
      '/images/example.png',
    )
    expect(
      getImgSrc(
        `<img src="data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%201400%20803'%3E%3C/svg%3E" data-src="/images/example.png">`,
      ),
    ).toBe('/images/example.png')
  })

  test('image is a single string in a data attr', () => {
    expect(
      getImgSrc('<img src="#" data-lazy-srcset="/images/example.png">'),
    ).toBe('/images/example.png')
  })

  test('data attr can contain multiple images', () => {
    expect(
      getImgSrc(
        '<img src="#" data-lazy-srcset="/images/example1x.png, /images/example2x.png">',
      ),
    ).toBe('/images/example2x.png')
  })
})

describe('srcset', () => {
  test('uses only image present in the srcset attribute', () => {
    expect(
      getImgSrc(
        `<img src="/images/original.png" srcset="/images/example2x.png">`,
      ),
    ).toBe('/images/example2x.png')
  })

  test('multiple images in srcset', () => {
    expect(
      getImgSrc(
        `<img src="/images/original.png" srcset="/images/example1x.png, /images/example2x.png">`,
      ),
    ).toBe('/images/example2x.png')
  })
})

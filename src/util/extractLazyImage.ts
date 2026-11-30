import type {Cheerio} from 'cheerio'
import type {Element} from 'domhandler'
import {last} from 'es-toolkit/array'
import {camelCase, trim} from 'es-toolkit/string'

export const dataSrcAttributes = [
  'src',
  'srcset',
  'actualsrc',
  'original',
  'lazy',
  'lazy-src',
  'lazyload',
  'lazy-srcset',
  'runner-src',
  'img-src',
  'url',
]

export function extractLazyImage($img: Cheerio<Element>) {
  const hasSrcAttr = hasValidSrcAttr($img.attr('src') || '')

  if (hasSrcAttr) {
    const src = getSrcFromSrcset($img.attr('srcset'))
    if (src) {
      $img.attr('src', src)
      return $img
    }
  }

  const src =
    getSrcFromData($img.data()) ?? getSrcFromSrcset($img.attr('srcset'))

  if (src) {
    $img.attr('src', src)
    return $img
  }

  return $img
}

function hasValidSrcAttr(src: string) {
  if (!src || src === '#') {
    return false
  }
  if (src.startsWith('data:image') && src.length <= 200) {
    return false
  }
  return true
}

function getSrcFromSrcset(srcset?: string) {
  if (!srcset) {
    return null
  }
  // cdn urls can contain commas, so only split on a comma before whitespace
  const src = trim(last(srcset.split(/,\s+/)) ?? '')
  // drop the width or density descriptor, e.g. `800w` or `2x`
  return src.split(/\s+/)[0] || null
}

function getSrcFromData(data: Record<string, unknown>) {
  const keys = Object.keys(data)
  if (keys.length === 0) {
    return null
  }

  // cheerio already strips off the `data-` prefix
  const srcAttrs = new Set(dataSrcAttributes.map((key) => camelCase(key)))
  const attrName = keys.find((k) => srcAttrs.has(k))
  if (!attrName) {
    return null
  }
  const value = data[attrName]

  // cheerio converts numbers and json in data attributes
  if (typeof value !== 'string') {
    return null
  }

  // some attributes use srcset style comma separated lists
  return getSrcFromSrcset(value)
}

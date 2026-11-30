import type {Cheerio, CheerioAPI} from 'cheerio'
import type {AnyNode, Element} from 'domhandler'
import {isArticleElementOrContainer} from './candidates'

export function createArticleContainerElement(
  $: CheerioAPI,
  children: Cheerio<AnyNode>,
) {
  const container = $('<div/>').addClass('readstack-content')
  container.append(children)
  return container
}

export function prepareArticleChildren(
  $: CheerioAPI,
  $container: Cheerio<AnyNode>,
): Cheerio<AnyNode> {
  const keepUnlessLeadingHeading = ($: CheerioAPI) => {
    return (i: number, node: Element) => {
      if (i !== 0) {
        return true
      }

      const $node = $(node)
      if ($node.is('h1, h2, h3, h4, h5, h6')) {
        return false
      }
      // only remove containers that are shallow wrappers around a heading
      if (
        $node.children().length <= 2 &&
        $node.find('h1, h2, h3, h4, h5, h6').length > 0
      ) {
        return false
      }
      return true
    }
  }

  // move figcaption text to img alt and remove figcaption as this will render
  // better in the final markdown
  $container.find('figure').each((_i, el) => {
    const $figure = $(el)
    const $img = $figure.find('img').first()
    const $figcaption = $figure.find('figcaption').first()

    if ($img.length && $figcaption.length) {
      const captionText = $figcaption.text().trim()
      if (captionText) {
        $img.attr('alt', captionText)
      }
      $figcaption.remove()
    }
  })

  $container
    .find('ul, ol')
    .not('li ul, li ol')
    .filter((_i, list) => isTocElement($, list))
    .remove()

  return (
    $container
      .children()
      .filter((_i, node) => isArticleElementOrContainer(node))
      .filter(keepUnlessLeadingHeading($))
      // strip a bare heading element that becomes first after TOC removal
      .filter((i, node) => {
        if (i !== 0) {
          return true
        }
        return !$(node).is('h1, h2, h3, h4, h5, h6')
      })
  )
}

// a lot of articles include lists of "helpful" navigation links, such as a
// table of contents. Remove only the list, not the section around it
function isTocElement($: CheerioAPI, list: Element) {
  const minItems = 3
  const minLinksPercent = 0.8 // 80%

  const $list = $(list)
  const $items = $list.children('li')

  if ($items.length < minItems) {
    return false
  }

  const $links = $list.find('li a')
  // are most of the links hash? e.g #some-link
  // this is usually a sign that we have an internal TOC list
  if ($links.length > 0) {
    const hashLinksLength = $links.filter((_i, a) => {
      return $(a).attr('href')?.startsWith('#') ?? false
    }).length
    if (hashLinksLength / $links.length >= minLinksPercent) {
      return true
    }
  }

  // see if the list just consists of link elements
  const navLikeElementsCount = $items.filter((_i, li) => {
    const $li = $(li)
    const allText = $li.text().trim()
    const linkText = $li.find('a').text().trim()
    return allText === linkText && linkText.length > 0
  }).length

  return navLikeElementsCount / $items.length >= minLinksPercent
}

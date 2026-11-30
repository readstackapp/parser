import * as cheerio from 'cheerio'
import type {Cheerio} from 'cheerio'
import type {Element} from 'domhandler'
import DOMPurify from 'isomorphic-dompurify'

// an svg with its own <style> block (such as a mermaid diagram) needs that
// style to render, but kept inline the style would apply to the whole reader
// page, so purify removes it. as an image the style only applies inside the
// svg, and the browser runs no scripts and loads nothing external
export function convertStyledSvgsToImages(html: string) {
  const $ = cheerio.load(html)
  const $svgs = $('svg:has(style)').not('svg svg')

  if (!$svgs.length) {
    return html
  }

  $svgs.each((_i, el) => {
    const $svg = $(el)
    const alt = $svg.attr('aria-label') || $svg.children('title').text()

    prepareForImage($svg)

    const svg = DOMPurify.sanitize($.html($svg), {USE_PROFILES: {svg: true}})
      // html entities are not valid xml, and an svg image must be xml
      .replaceAll('&nbsp;', '&#160;')

    const $img = $('<img>')
      .attr(
        'src',
        `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`,
      )
      .attr('alt', alt.trim())

    // a pre that holds only the svg would become a code block
    const $pre = $svg.parent('pre')
    const svgOnlyInPre =
      $pre.length > 0 &&
      $pre
        .contents()
        .toArray()
        .every((node) => node === el || !$(node).text().trim())

    if (svgOnlyInPre) {
      $pre.replaceWith($img)
    } else {
      $svg.replaceWith($img)
    }
  })

  return $.html()
}

function prepareForImage($svg: Cheerio<Element>) {
  // inline svg in html can leave this out, an svg image cannot
  $svg.attr('xmlns', 'http://www.w3.org/2000/svg')

  // the image has no natural size when the width is relative, such as
  // mermaid's width="100%", so use the size from the viewBox
  const [, , width, height] = ($svg.attr('viewBox') || '')
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  if (width && height) {
    $svg.attr('width', String(width))
    $svg.attr('height', String(height))
  }

  // these svgs often have dark text on a transparent background, which
  // cannot be read in dark mode
  $svg.css('background-color', 'white')
}

import type {CheerioAPI} from 'cheerio'
import {type AnyNode, Text} from 'domhandler'
import {extractLanguage} from '../util/extractLanguage'
import {extractLazyImage} from '../util/extractLazyImage'

// an element marked as a comment is kept when it is a content container with
// at least this much text
const minimumCommentContentLength = 400

// a pre with no code markers and at least this much text is treated as
// paragraph text
const minimumParagraphTextPreLength = 400

export class PreProcessHtml {
  private $: CheerioAPI
  private processed = false
  private url: string
  private languages: Set<string>
  private commonContentSelector =
    'article, main, [role="article"], [role="main"], [itemprop="articleBody"]'

  constructor(cheerio: CheerioAPI, url: string) {
    this.$ = cheerio
    this.url = url
    this.languages = new Set<string>()
  }

  public process() {
    // runs before clean(), which removes the hidden pre the editor uses
    this.normaliseCodeEditorTextarea()
    this.clean()
    this.convertBrsToParagraphs()
    this.removeCitationAnchors()
    this.unwrapHeaders()

    // runs before normaliseTorchlight(), which drops the class this step
    // looks for and would leave the numbers in the code
    //
    this.removeVisualLineNumbers()

    // runs before resolveRelativeUrls(), so the real image url is resolved
    // and not the placeholder
    this.extractLazyLoadImages()

    this.resolveRelativeUrls()

    // runs before normaliseShiki(), whose broad pre .line selector would add
    // a second newline to each line and collapse blank lines
    this.unwrapLineNumberTables()

    // one step per syntax highlighter
    // each turns its line elements into
    // plain lines of text
    this.normalisePrism()
    this.normaliseShiki()
    this.normaliseSandpack()
    this.normaliseGatsby()
    this.normaliseTorchlight()
    this.normaliseExpressiveCode()

    this.unwrapPreElement()
    this.unwrapCodeAroundPre()

    // runs after clean(), which skips anything inside a pre. once this step
    // moves article content out of a pre, clean() could remove it
    this.convertNonCodePreElements()
    this.unwrapBlockquote()
    // runs after the highlighter steps, which add the line breaks. it
    // flattens each pre to text, so leftover line elements would run together
    this.rebuildCodeBlocksAsPlainText()

    this.processed = true

    return this
  }

  public getHtml() {
    this.throwIfNotProcessed()
    return this.$.html()
  }

  public getCheerio() {
    this.throwIfNotProcessed()
    return this.$
  }

  public getCodeLanguages() {
    this.throwIfNotProcessed()
    return Array.from<string>(this.languages)
  }

  private throwIfNotProcessed() {
    if (!this.processed) {
      throw new Error('Call process() first')
    }
  }

  private setCodeLanguage(language: string) {
    this.languages.add(language)
  }

  // read-only code editors (such as react-simple-code-editor) keep the plain
  // code in a textarea, with a highlighted copy in a hidden pre beside it
  private normaliseCodeEditorTextarea() {
    this.$('pre[aria-hidden="true"] + textarea[readonly]').each((_i, el) => {
      const $textarea = this.$(el)
      $textarea.prev().remove()
      const $code = this.$('<code/>').text($textarea.text())
      $textarea.replaceWith(this.$('<pre/>').append($code))
    })
  }

  // removes elements that are never article content: page chrome, ads, and
  // share, author and comment widgets. anything inside a pre or code is kept
  private clean() {
    this.$(
      'button, header, head, details, style, script, nav, noscript, iframe, aside, footer, [hidden], [aria-hidden="true"], [role="dialog"][aria-modal="true"]',
    ).remove()

    const prefixPatterns = ['ad', 'carousel']
    const suffixPatterns = ['carousel']
    const wholeWordPatterns = [
      'advertisement',
      'sponsor',
      'carousel',
      'share',
      'social',
      'author',
      'author-post',
      'post-meta',
      'post-tags',
      'tags',
      'comment',
      'disqus',
      'related',
      'recommended',
    ]

    suffixPatterns.forEach((pattern) => {
      this.$(`[class$="${pattern}"], [id$="${pattern}"]`)
        .not('pre *, code *, html, body')
        .remove()
    })

    prefixPatterns.forEach((pattern) => {
      this.$('[class], [id]')
        .not(`pre *, code *, html, body, ${this.commonContentSelector}`)
        .filter(
          (_i, el) =>
            this.hasHyphenPrefixToken(el.attribs.class, pattern) ||
            this.hasHyphenPrefixToken(el.attribs.id, pattern),
        )
        .remove()
    })

    wholeWordPatterns.forEach((pattern) => {
      this.$(`[class~="${pattern}"], [id~="${pattern}"]`)
        .not('pre *, code *, html, body')
        .filter((_i, el) => {
          // do some extra checks to ensure that if an element does get marked with
          // `comment` then we don't just blindly delete it
          if (pattern === 'comment') {
            const $el = this.$(el)
            return !(
              $el.is(this.commonContentSelector) &&
              $el.text().trim().length >= minimumCommentContentLength
            )
          }
          return true
        })
        .remove()
    })
  }

  // true when a class or id token is the pattern or starts with `pattern-`,
  // so `ad` matches `ad-slot` but not `adapter`
  private hasHyphenPrefixToken(value: string | undefined, pattern: string) {
    if (!value) {
      return false
    }
    return value
      .split(/\s+/)
      .some((token) => token === pattern || token.startsWith(`${pattern}-`))
  }

  // some sites write paragraphs as text separated by <br><br> instead of <p>.
  // candidate checks count only elements, so wrap each run of text in a <p>
  private convertBrsToParagraphs() {
    // block elements end a paragraph, so text after a list or figure gets its own <p>
    const breakSelector =
      'hr, p, div, section, article, figure, blockquote, ul, ol, dl, table, pre, h1, h2, h3, h4, h5, h6'

    this.$('br + br')
      .parent('article, section, main, div, blockquote')
      .not('pre *, code *')
      .toArray()
      // innermost first, so rewriting a parent keeps its children's paragraphs
      .reverse()
      .forEach((el) => {
        const $el = this.$(el)
        const html = $el.html() ?? ''

        const marked = html.replace(
          /(?:<br\s*\/?>\s*){2,}/g,
          '<hr data-br-run>',
        )

        if (marked === html) {
          return
        }

        $el.html(marked)

        // collect text and inline elements until a break, then wrap them
        let run: AnyNode[] = []
        const wrapRun = () => {
          // skip runs that are only whitespace or a lone <br>
          if (this.$(run).text().trim()) {
            this.$(run).wrapAll('<p></p>')
          }
          run = []
        }

        for (const node of $el.contents().toArray()) {
          if (this.$(node).is(breakSelector)) {
            wrapRun()
          } else {
            run.push(node)
          }
        }

        wrapRun()

        $el.children('hr[data-br-run]').remove()
      })
  }

  // removes footnote and citation markers such as [1] or †
  private removeCitationAnchors() {
    const isBracketedCitationNumber = /^\[?\d{1,3}\]?$/
    const isCitationSymbolOnly = /^[*†‡§¶#]+$/

    this.$('a[href^="#"]').each((_i, el) => {
      const $anchor = this.$(el)
      const href = $anchor.attr('href') || ''
      const text = $anchor.text().trim()
      const normalisedHref = href.toLowerCase()

      const isFootnoteLink =
        normalisedHref.startsWith('#footnote') ||
        normalisedHref.startsWith('#fn') ||
        normalisedHref.startsWith('#cite') ||
        normalisedHref.startsWith('#ref')

      const isCitationText =
        isBracketedCitationNumber.test(text) || isCitationSymbolOnly.test(text)

      if (isFootnoteLink || isCitationText) {
        const $parent = $anchor.parent()
        $anchor.remove()

        if (
          $parent.length &&
          $parent.text().trim() === '' &&
          !$parent.is('body')
        ) {
          $parent.remove()
        }
      }
    })

    this.$('sup').each((_i, el) => {
      const $sup = this.$(el)
      const text = $sup.text().trim()

      if (
        isBracketedCitationNumber.test(text) ||
        isCitationSymbolOnly.test(text)
      ) {
        $sup.remove()
      }
    })
  }

  // many articles have hash links inside headers - remove those
  // they also like to mix up `h2 > a` or `a > h2`
  private unwrapHeaders() {
    this.$('h1, h2, h3, h4, h5, h6').each((_i, el) => {
      const $header = this.$(el)
      $header.removeAttr('id')

      $header.find('a').each((_, a) => {
        const $anchor = this.$(a)

        // remove any child elements that only contain decoration characters
        // this catches spans, divs, or any element used for decoration
        $anchor.find('*').each((_, child) => {
          const $child = this.$(child)
          const childText = $child.text().trim()
          // if element only contains decoration characters, remove it
          if (childText && /^[#¶§]+$/.test(childText)) {
            $child.remove()
          }
        })

        // get direct text of header
        const directText = $header
          .contents()
          .filter((_i, node) => node.type === 'text')
          .text()
          .trim()

        // if there's substantial text outside the anchor, the anchor is decoration
        if (directText.length > 5) {
          const $parent = $anchor.parent()
          $anchor.remove()
          // if parent is now empty (was just wrapping the anchor), remove it too
          if (
            $parent.text().trim() === '' &&
            !$parent.is('h1, h2, h3, h4, h5, h6')
          ) {
            $parent.remove()
          }
        } else {
          // otherwise the anchor contains the heading text
          $header.empty().text($anchor.text())
        }
      })

      // if header itself is wrapped in an anchor, deal with that
      if ($header.parent('a').length) {
        $header.unwrap()
      }
    })
  }

  // some highlighters (hexo, pygments, rouge) put line numbers and code in
  // the two cells of a one row table. keep only the code pre
  private unwrapLineNumberTables() {
    this.$('table').each((_i, el) => {
      const $cells = this.$(el).find('td')
      const $numbers = $cells.first().find('pre')
      const $code = $cells.last().find('pre')

      if (
        $cells.length !== 2 ||
        $numbers.length !== 1 ||
        $code.length !== 1 ||
        !/^[\d\s]+$/.test($numbers.text())
      ) {
        return
      }

      // lines end in a br. flatten to text here, so the line steps below
      // don't add a second newline per line
      $code.find('br').replaceWith('\n')
      $code.text($code.text())
      this.$(el).replaceWith($code)
    })
  }

  // removes the line number elements some highlighters add inside a pre
  private removeVisualLineNumbers() {
    const $elements = this.$('pre').find('[class*="line-number"]')
    if (!$elements.children().length) {
      $elements.remove()
    }
  }

  // swaps lazy loading placeholders for the real image url
  private extractLazyLoadImages() {
    this.$('img').each((_, el) => {
      extractLazyImage(this.$(el))
    })
  }

  // makes relative image and link urls absolute
  private resolveRelativeUrls() {
    const baseURL = new URL(this.url)

    this.$('img[src], a[href]').each((_, el) => {
      const $el = this.$(el)
      const type = $el.prop('tagName')?.toLowerCase()
      const path = $el.attr('src') || $el.attr('href')

      if (!path) {
        return
      }

      if (
        path.startsWith('http') ||
        path.startsWith('data:') ||
        path.startsWith('//') ||
        path.startsWith('#') ||
        path.startsWith('mailto:')
      ) {
        return
      }

      let attr = 'href'
      if (type === 'img') {
        attr = 'src'
      }

      $el.attr(attr, new URL(path, baseURL).href)
    })
  }

  // prism - https://prismjs.com/
  private normalisePrism() {
    // prism lines are elements that surround multiple `token-lines`
    // these elements will leave multiple newlines if not removed first
    this.$('pre[class*="prism"] .token-line').each((_i, el) => {
      const $line = this.$(el)

      let content = ''
      $line.children().each((_i, child) => {
        content += this.$(child).html()
      })

      if (content) {
        $line.replaceWith(content + '\n')
        return
      }

      $line.replaceWith($line.text() + '\n')
    })
  }

  // shiki - https://shiki.matsu.io/
  //
  // this uses an intentionally broad selector (pre .line) because
  // some sites (e.g., next.js docs) don't add obvious identifiers like .shiki class.
  //
  // this broad selector will also match torchlight's .line elements, and the
  // cleanup step that collapses multiple newlines would destroy blank lines in other
  // highlighters (prism, torchlight, etc.).
  //
  // we track which <pre> blocks actually contain .line elements that we process,
  // then only run the cleanup on those specific blocks. this prevents us from accidentally
  // cleaning up prism/torchlight blocks that happen to have blank lines in the code.
  private normaliseShiki() {
    const processedPres = new Set<AnyNode>()

    this.$('.shiki .line, pre .line, pre .highlighted-line').each((_i, el) => {
      if (this.$(el).closest('.torchlight').length > 0) {
        return
      }

      // track which pre blocks we actually processed before replacing
      const $pre = this.$(el).closest('pre')
      const preEl = $pre.get(0)
      if (preEl) {
        processedPres.add(preEl)
      }

      let content = ''

      this.$(el)
        .children()
        .each((_i, child) => {
          content += this.$(child).html()
        })

      if (content) {
        this.$(el).replaceWith(content + '\n')
      } else {
        // if the line has only whitespace, treat it as a blank line (\n only)
        const text = this.$(el).text()
        if (text.trim() === '') {
          this.$(el).replaceWith('\n')
        } else {
          this.$(el).replaceWith(text + '\n')
        }
      }
    })

    // only cleanup the pre blocks that shiki actually processed
    processedPres.forEach((preEl) => {
      const $pre = this.$(preEl)
      const cleaned =
        $pre
          .html()
          ?.replace(/^[ \t]+\n/gm, '\n') // remove lines with only spaces/tabs
          .replace(/\n{2,}/g, '\n') || ''
      $pre.html(cleaned)
    })
  }

  // sandpack (used in React docs) - https://sandpack.codesandbox.io/docs
  private normaliseSandpack() {
    this.$('div.sp-code-editor .cm-line').each((_i, el) => {
      // a string is parsed as HTML, which turns <Component /> into an element
      this.$(el).replaceWith(new Text(this.$(el).text() + '\n'))
    })

    // captures the playgrounds often found on things like react.dev
    this.$('.sp-wrapper').each((_i, el) => {
      const $wrapper = this.$(el)
      const $editor = $wrapper.find('.sp-code-editor .sp-cm').first()
      if (!$editor.length || $editor.is('pre')) {
        return
      }

      const code = $editor
        .find('.cm-content, pre.sp-pre-placeholder')
        .first()
        .text()
        .replace(/\n+$/, '')
      const $code = this.$('<code/>').text(code)
      const lang = extractLanguage($editor.attr('class'))
      if (lang) {
        $code.addClass(`language-${lang}`)
      }
      $wrapper.replaceWith(this.$('<pre/>').append($code))
    })
  }

  // gatsby-remark-prismjs wraps each highlighted line in an element
  private normaliseGatsby() {
    this.$('.gatsby-highlight-code-line').each((_i, el) => {
      this.$(el).replaceWith(this.$(el).text() + '\n')
    })
  }

  // torchlight - https://torchlight.dev/
  private normaliseTorchlight() {
    this.$('.torchlight .torchlight-copy-target').remove()
    this.$('.torchlight .line').each((_i, el) => {
      let content = ''
      this.$(el)
        .children()
        .each((_i, child) => {
          content += this.$(child).html()
        })

      if (content) {
        this.$(el).replaceWith(content + '\n')
        return
      }
      this.$(el).replaceWith(this.$(el).text() + '\n')
    })
  }

  // expressive code - https://expressive-code.com/
  private normaliseExpressiveCode() {
    this.$('pre .ec-line > .code').each((_i, el) => {
      const $code = this.$(el)
      // blank line wrappers can already contain a newline
      const content = ($code.html() || '').replace(/\n$/, '')
      $code.parent().replaceWith(content + '\n')
    })
  }

  // flattens a pre nested inside another pre
  private unwrapPreElement() {
    while (this.$('pre pre').length > 0) {
      this.$('pre pre').unwrap()
    }
  }

  // some sites reverse the usual nesting as <code><pre>, which turndown
  // would convert to inline code around a fenced block
  private unwrapCodeAroundPre() {
    this.$('code > pre:only-child').unwrap()
  }

  // this is rare but sometimes the whole article could be inside a pre
  // can't do much more than just split it into paragraphs
  private convertNonCodePreElements() {
    this.$('pre').each((_i, el) => {
      const $pre = this.$(el)
      const $children = $pre.children()

      if (
        $children.length === 1 &&
        $children.first().is(this.commonContentSelector)
      ) {
        $children.first().unwrap()
        return
      }

      if (this.isParagraphTextPreElement($pre)) {
        const paragraphs = $pre
          .text()
          .trim()
          .split(/\n\s*\n/)
          .map((paragraph) => paragraph.trim())
          .filter((paragraph) => paragraph.length > 0)

        const $container = this.$('<div/>')
        paragraphs.forEach((paragraph) => {
          const $paragraph = this.$('<p/>')
          $paragraph.text(paragraph)
          $container.append($paragraph)
        })

        $pre.replaceWith($container.children())
      }
    })
  }

  // long text with blank lines and no sign of code is article text
  private isParagraphTextPreElement($pre: ReturnType<CheerioAPI>) {
    const text = $pre.text().trim()
    if (text.length < minimumParagraphTextPreLength || !/\n\s*\n/.test(text)) {
      return false
    }

    return (
      $pre.find('> code').length === 0 &&
      !extractLanguage($pre.attr('class')) &&
      !extractLanguage($pre.attr('data-lang')) &&
      !extractLanguage($pre.attr('data-language'))
    )
  }

  // flattens a blockquote nested inside another blockquote
  private unwrapBlockquote() {
    while (this.$('blockquote blockquote').length > 0) {
      this.$('blockquote blockquote').unwrap()
    }
  }

  // reduces every pre to plain text, records its language, and strips all
  // other attributes
  private rebuildCodeBlocksAsPlainText() {
    this.$('pre').each((_i, el) => {
      const $pre = this.$(el)
      const $code = $pre.find('> code').first()

      // check multiple places for language information because each highlighter
      // does it differently
      const lang =
        extractLanguage($pre.attr('class')) ||
        extractLanguage($code.attr('class')) ||
        extractLanguage($pre.parent('[class*="highlight"]').attr('class')) ||
        extractLanguage($pre.parent('[class*="language"]').attr('class')) ||
        extractLanguage($code.attr('data-lang')) ||
        extractLanguage($pre.attr('data-lang'))

      if (lang) {
        this.setCodeLanguage(lang)
      }

      // replace <br> elements with newlines before extracting text
      // some highlighters (e.g. Prism on certain sites) use <br> as line separators
      $pre.find('br').replaceWith('\n')

      // get all the content of the `pre` as text which removes useless elements
      // like `span`
      let codeText = $pre.text()

      // try and deal with extra new lines that are left over
      codeText = codeText.replace(/\n{3,}/g, '\n\n')
      codeText = codeText.replace(/\n+$/, '') // remove all trailing \n

      // empty the whole `pre` because it guarantees no more extra elements
      $pre.empty()

      // rebuild it from scratch with just the pure text
      if ($code.length) {
        const $newCode = this.$('<code></code>')
        $newCode.text(codeText)
        $pre.append($newCode)
      } else {
        $pre.text(codeText)
      }

      // mark it as done
      $pre.attr('data-code-block', 'true')

      if (lang) {
        $pre.attr('data-language', lang)
      }

      // also clean up various noise from the `pre` like tailwind classes or
      // other meta
      const attrs = Object.keys(el.attribs)
      attrs.forEach((attr) => {
        if (attr !== 'data-code-block' && attr !== 'data-language') {
          $pre.removeAttr(attr)
        }
      })

      // ensure that someone cannot sneak code that would be parsed in the
      // browser in the value
      const dataLanguage = $pre.attr('data-language')
      if (dataLanguage && !/^[\w#+.-]+$/.test(dataLanguage)) {
        $pre.removeAttr('data-language')
      }
    })
  }
}

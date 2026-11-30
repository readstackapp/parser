import {Readability, isProbablyReaderable} from '@mozilla/readability'
import {JSDOM} from 'jsdom'
import {ParseError} from '../ParseError'
import {
  createArticleContainerElement,
  prepareArticleChildren,
} from '../findArticle'
import {BaseParser, type ExtractParams} from './BaseParser'

type ReadabilityParserOptions = {
  minTextLength: number
}

class ReadabilityParser extends BaseParser<ReadabilityParserOptions> {
  constructor(options?: Partial<ReadabilityParserOptions>) {
    super({minTextLength: 400}, options)
  }

  canParse() {
    return true
  }

  protected async extract({$, url, onDebug}: ExtractParams) {
    const {document} = new JSDOM($.html(), {url}).window

    if (!isProbablyReaderable(document)) {
      throw new ParseError('no article found', {
        parser: this.constructor.name,
      })
    }

    const article = new Readability(document, {
      charThreshold: this.options.minTextLength,
    }).parse()

    if (
      !article?.content ||
      (article.length ?? 0) < this.options.minTextLength
    ) {
      throw new ParseError('no article found', {
        parser: this.constructor.name,
      })
    }

    // every other parser has given up on this page, so record it to see how
    // often the last resort is doing the work
    onDebug?.(`readability parser used: ${url}`)

    // readability wraps its output in a page div and often keeps the original
    // wrapper inside it. Walk down single-child wrappers so the shared article
    // filtering sees the real article children
    let $container = $(article.content)
    while (
      $container.children().length === 1 &&
      $container.children().first().is('div, section, article')
    ) {
      $container = $container.children().first()
    }

    const $articleChildren = prepareArticleChildren($, $container)
    if ($articleChildren.length === 0) {
      throw new ParseError('no article content', {
        parser: this.constructor.name,
      })
    }
    return createArticleContainerElement($, $articleChildren)
  }
}

export {ReadabilityParser}

import * as cheerio from 'cheerio'
import type {Cheerio} from 'cheerio'
import type {AnyNode} from 'domhandler'
import * as prettier from 'prettier'
import type {BaseParser, ExtractParams} from '../parsers/BaseParser'
import {PreProcessHtml} from '../preprocess/PreProcessHtml'

type Args = {
  url: string
  html: string
}

type ParserWithExtract = BaseParser & {
  extract(args: ExtractParams): Promise<Cheerio<AnyNode>>
}

/**
 * allows us to pass any parser in and patch a `parseToHtml`
 * method on so we can test HTML output instead of markdown
 */
export function createTestParser(parser: BaseParser) {
  // unprotect extract
  const typedParser = parser as ParserWithExtract

  return {
    // for html tests
    async parseToHtml({url, html}: Args) {
      const $ = cheerio.load(html)
      new PreProcessHtml($, url).process()

      const content = await typedParser.extract({$, url})

      const rawHtml = content.prop('outerHTML') || ''
      return await prettier.format(rawHtml, {parser: 'html'})
    },

    // for markdown tests
    async parse({url, html}: Args) {
      const output = await parser.parse({url, html})
      return output.markdown
    },

    canParse: typedParser.canParse.bind(typedParser),
  }
}

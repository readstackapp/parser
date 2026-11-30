import * as cheerio from 'cheerio'
import type {Cheerio, CheerioAPI} from 'cheerio'
import type {AnyNode} from 'domhandler'
import type {OnDebug} from '../OnDebug'
import {ParseError} from '../ParseError'
import {PreProcessHtml} from '../preprocess/PreProcessHtml'
import {convertHtmlToMarkdown} from '../util/convertMarkdown'
import {type OgMeta, extractOgMeta} from '../util/extractOgMeta'
import {extractTitle} from '../util/extractTitle'
import {purify} from '../util/purify'
import {calculateReadingTimeInSeconds} from '../util/readingTime'
import type {ParserOutput} from '../util/schema'
import {convertStyledSvgsToImages} from '../util/styledSvgToImage'

export type ExtractParams = {
  $: CheerioAPI
  url: string
  onDebug?: OnDebug
}

export abstract class BaseParser<TOptions extends object = object> {
  protected options: TOptions

  // subclass field initialisers run after this constructor, so defaults are
  // passed in rather than read from the subclass
  constructor(defaults: TOptions, overrides: Partial<TOptions> = {}) {
    this.options = {...defaults, ...overrides}
  }

  // new parsers need to implement these methods
  public abstract canParse(url: string): boolean
  protected abstract extract(args: ExtractParams): Promise<Cheerio<AnyNode>>

  public async parse({
    url,
    html,
    onDebug,
  }: {
    url: string
    html: string
    onDebug?: OnDebug
  }): Promise<ParserOutput> {
    // runs before purify, which removes every style block
    const $ = cheerio.load(purify(convertStyledSvgsToImages(html)))
    const rawTitle = $('head title').text()
    // read before preprocessing and extract() change the document
    const heading = $('h1').first().text()
    const ogMeta = await extractOgMeta(html, url)

    const processor = new PreProcessHtml($, url).process()
    const content = await this.extract({$, url, onDebug})
    const readingTimeInSeconds = calculateReadingTimeInSeconds(content)

    // ogMeta will check several places for the title, but often the
    // `<title>` element contains the best version. some pages have no
    // title at all, so fall back to the url
    const title =
      extractTitle(rawTitle || ogMeta.title || '', heading) ||
      formatUrlAsTitle(url)

    const processedHtml = content.prop('outerHTML')
    if (!processedHtml) {
      throw new ParseError('extract() did not return html')
    }

    const markdown = convertHtmlToMarkdown(processedHtml)

    return this.buildOutput({
      markdown,
      url,
      readingTimeInSeconds,
      codeLanguages: processor.getCodeLanguages(),
      title,
      ogMeta,
    })
  }

  private buildOutput({
    markdown,
    url,
    codeLanguages,
    readingTimeInSeconds,
    title,
    ogMeta,
  }: {
    markdown: string
    url: string
    readingTimeInSeconds: number
    codeLanguages: string[]
    title: string
    ogMeta: OgMeta
  }): ParserOutput {
    const domain = new URL(url).host.replace('www.', '').trim()
    return {
      title,
      markdown,
      meta: {
        url,
        domain,
        readingTimeInSeconds,
        processedAt: new Date().toISOString(),
        codeLanguages,
        ogImage: ogMeta.image || null,
        ogDescription: ogMeta.description || null,
      },
    }
  }
}

function formatUrlAsTitle(url: string) {
  const {host, pathname} = new URL(url)
  return `${host.replace('www.', '')}${pathname}`.replace(/\/$/, '')
}

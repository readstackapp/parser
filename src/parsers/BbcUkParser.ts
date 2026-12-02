import type {ExtractParams} from './BaseParser'
import {DefaultParser} from './DefaultParser'

// bbc.co.uk tags each article section with `data-block`. these hold the
// byline, publish metadata, related links, and topics, not article text
const removedBlocks = ['byline', 'metadata', 'links', 'topicList']

class BbcUkParser extends DefaultParser {
  canParse(url: string) {
    const {hostname} = new URL(url)
    return hostname === 'bbc.co.uk' || hostname.endsWith('.bbc.co.uk')
  }

  protected async extract(params: ExtractParams) {
    const {$} = params
    const selector = removedBlocks
      .map((block) => `[data-block="${block}"]`)
      .join(', ')
    $(selector).remove()
    return super.extract(params)
  }
}

export {BbcUkParser}

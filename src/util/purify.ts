import DOMPurify from 'isomorphic-dompurify'
import {dataSrcAttributes} from './extractLazyImage'

export function purify(html: string) {
  return DOMPurify.sanitize(html, {
    USE_PROFILES: {svg: true, html: true},
    ALLOW_DATA_ATTR: false,
    ADD_ATTR: [
      // keep the code-block language hints; their values are validated in preprocessing.
      'data-language',
      'data-lang',
      // keep site section markers for site specific parsers
      'data-block',
      // keep lazy image urls so preprocess can use them
      ...dataSrcAttributes.map((name) => `data-${name}`),
    ],
  })
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/[\u200B\u200C\u200D\u200E\u200F\uFEFF]/g, '')
    .trim()
}

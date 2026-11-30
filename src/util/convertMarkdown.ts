import turndownPluginGfm from '@joplin/turndown-plugin-gfm'
import TurndownService from 'turndown'

const {gfm} = turndownPluginGfm

function normaliseGeneratedTableWrappers(markdown: string) {
  return markdown.replaceAll(
    'class="joplin-table-wrapper"',
    'class="table-container"',
  )
}

export function convertHtmlToMarkdown(html: string) {
  const turndownService = new TurndownService({
    codeBlockStyle: 'fenced',
    fence: '```',
  })
  turndownService.use(gfm)
  turndownService.keep(['video'])
  // @ts-ignore — 'svg' is not in HTMLElementTagNameMap but is valid for Turndown
  turndownService.keep(['svg'])

  turndownService.addRule('code', {
    filter: ['pre'],
    replacement(_content, node, options) {
      const element = node as Element
      const codeLanguage = element.getAttribute('data-language') || ''
      const fence = options.fence

      // use textContent directly to avoid default escape logic
      const rawCode = node.textContent || ''
      return `\n\n${fence}${codeLanguage}\n${rawCode}\n${fence}\n\n`
    },
  })

  // a link around block content (a card link wrapping a paragraph) converts
  // to link text with blank lines, which markdown does not treat as a link.
  // join the text onto one line and let the built-in rule build the link
  // added before linkedImage, since turndown checks later rules first
  const {inlineLink} = (
    turndownService.options as {rules: Record<string, TurndownService.Rule>}
  ).rules
  turndownService.addRule('singleLineLink', {
    filter: inlineLink.filter,
    replacement(content, node, options) {
      const text = content.replace(/\s*\n\s*/g, ' ').trim()
      return inlineLink.replacement?.(text, node, options) ?? text
    },
  })

  // when a link contains an image, only include the image, not other nested
  // elements
  turndownService.addRule('linkedImage', {
    filter: (node, options) => {
      const containsImg = (n: Node): boolean => {
        if (n.nodeName === 'IMG') {
          return true
        }
        return Array.from(n.childNodes).some(containsImg)
      }
      return (
        node.nodeName === 'A' &&
        containsImg(node) &&
        options.linkStyle === 'inlined'
      )
    },
    replacement(_content, node) {
      const element = node as Element
      const img = element.querySelector('img')

      if (!img) {
        return ''
      }

      const alt = img.getAttribute('alt') || ''
      const src = img.getAttribute('src') || ''

      // generate markdown: ![alt](src)
      // no newlines, just the linked image
      return `![${alt}](${src})`
    },
  })

  return normaliseGeneratedTableWrappers(turndownService.turndown(html)).trim()
}

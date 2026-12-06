# @readstack/parser

Extracts the main article from a web page and converts it to Markdown. Used by
[readstack.io](https://readstack.io) to parse web content.

<!-- START doctoc generated TOC please keep comment here to allow auto update -->
<!-- DON'T EDIT THIS SECTION, INSTEAD RE-RUN doctoc TO UPDATE -->

**Contents**

- [What it does](#what-it-does)
- [Install](#install)
- [Usage](#usage)
- [API](#api)
  - [`parseArticle({url, html, onDebug?})`](#parsearticleurl-html-ondebug)
  - [`ParserOutput`](#parseroutput)
  - [Markdown output](#markdown-output)
  - [`ParseError`](#parseerror)
  - [Exported types](#exported-types)
- [Contributing](#contributing)
  - [Writing a custom parser](#writing-a-custom-parser)
    - [Extend DefaultParser](#extend-defaultparser)
    - [Extend BaseParser](#extend-baseparser)
    - [Steps to add your parser](#steps-to-add-your-parser)
  - [Fixture pages](#fixture-pages)
- [License](#license)

<!-- END doctoc generated TOC please keep comment here to allow auto update -->

## What it does

Pass in a web page's HTML and URL. The parser finds the main article, removes unrelated content, and returns the article as Markdown with page metadata.

It does not download web pages. Fetch the HTML yourself, then pass it in. The article must already be in that HTML. If a page builds its content in the browser with JavaScript, render it first.

To find the article, it tries three strategies in order and uses the first one that succeeds:

1. A custom parser for that specific website, if one exists.
2. Default article detection, which handles most pages.
3. [Mozilla Readability](https://github.com/mozilla/readability), as a fallback.

Many sites misuse tags like `<article>` and `<main>`, so default detection does not trust them. It counts paragraphs, headings, lists, images, tables, and code blocks, and picks the part of the page with the most. It then removes leftovers such as a repeated title or lists made mostly of links.

## Install

```sh
npm install @readstack/parser
# or
pnpm add @readstack/parser
```

The package is ESM only and needs Node.js 24 or later.

With pnpm, the install ends with an `ERR_PNPM_IGNORED_BUILDS` error for `re2`. The package is still installed and works.

One of the parser's dependencies uses [re2](https://github.com/uhop/node-re2) to match URLs safely on untrusted pages. re2 has to build itself during the install, and pnpm blocks that by default. To allow it, run `pnpm approve-builds` and pick `re2`. Without re2, URL matching uses JavaScript regular expressions, which a crafted page can make very slow.

## Usage

```ts
import {parseArticle} from '@readstack/parser'

const url = 'https://example.com/blog/my-post'
const html = await (await fetch(url)).text()

const article = await parseArticle({url, html})

console.log(article.title)
console.log(article.markdown)
console.log(article.meta.readingTimeInSeconds)
```

## API

### `parseArticle({url, html, onDebug?})`

Finds the article in `html` and resolves to a `ParserOutput` object.

| Option    | Type                        | Description                                                                                                   |
| --------- | --------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `url`     | `string`                    | Used to pick a site parser, set `meta.domain`, and convert relative links and image paths into absolute URLs. |
| `html`    | `string`                    | Full HTML of the page.                                                                                        |
| `onDebug` | `(message: string) => void` | Optional callback that receives debug messages.                                                               |

The parser never logs to the console on its own. To inspect what it is doing, pass an `onDebug` callback:

```ts
await parseArticle({url, html, onDebug: (message) => console.log(message)})
```

### `ParserOutput`

Returned by `parseArticle`:

```json5
{
  title: 'My post',
  markdown: 'Some article text...',
  meta: {
    url: 'https://example.com/blog/my-post',
    domain: 'example.com',
    readingTimeInSeconds: 240,
    processedAt: '2026-12-02T10:00:00.000Z',
    codeLanguages: ['javascript'],
    ogImage: 'https://example.com/images/my-post.png',
    ogDescription: 'A short summary of the post.',
  },
}
```

| Field                       | Type             | Description                                                  |
| --------------------------- | ---------------- | ------------------------------------------------------------ |
| `title`                     | `string`         | Page title, or the URL's host and path if the page has none. |
| `markdown`                  | `string`         | The article. See [Markdown output](#markdown-output).        |
| `meta.url`                  | `string`         | The `url` passed in.                                         |
| `meta.domain`               | `string \| null` | Host of `url`, without `www.`.                               |
| `meta.readingTimeInSeconds` | `number`         | Estimated reading time.                                      |
| `meta.processedAt`          | `string`         | ISO 8601 time of parsing.                                    |
| `meta.codeLanguages`        | `string[]`       | Languages found in code blocks.                              |
| `meta.ogImage`              | `string \| null` | Preview image URL, if the page has one.                      |
| `meta.ogDescription`        | `string \| null` | Page description, if the page has one.                       |

### Markdown output

The Markdown is [GitHub Flavored Markdown](https://github.github.com/gfm/). Code blocks are fenced and carry the language when it was detected. Relative links and image paths are converted to absolute URLs.

`<video>` and `<svg>` elements are kept as raw HTML, because Markdown has no syntax for them.

The page is sanitised with [DOMPurify](https://github.com/cure53/DOMPurify) before the article is extracted. The output still comes from an untrusted page and can contain raw HTML, so sanitise it again when you render it.

### `ParseError`

Thrown when no article can be found on the page. Its `details` property is optional:

- `details.parser`: The name of the parser that failed.
- `details.candidate` _(optional)_: A `CandidateSnapshot` of the element that came closest to being the article, with the numbers detection measured for it.

| `CandidateSnapshot` field | Type     | Description                                             |
| ------------------------- | -------- | ------------------------------------------------------- |
| `tag`                     | `string` | Tag name.                                               |
| `id`                      | `string` | Element `id`. Left out if it has none.                  |
| `className`               | `string` | Element `class`. Left out if it has none.               |
| `textLength`              | `number` | Length of the text.                                     |
| `childrenCount`           | `number` | Number of child elements.                               |
| `articleChildrenCount`    | `number` | Number of child elements that are article elements.     |
| `articlePercent`          | `number` | Percentage of child elements that are article elements. |

Other errors (such as an invalid URL) are thrown as standard errors. Check the error type before reading `details`:

```ts
import {ParseError, parseArticle} from '@readstack/parser'

try {
  await parseArticle({url, html})
} catch (error) {
  if (error instanceof ParseError) {
    console.log(error.details?.candidate)
  }
  throw error
}
```

### Exported types

`ParserOutput`, `ParseErrorDetails`, `CandidateSnapshot`, and `OnDebug`.

## Contributing

This project uses [pnpm](https://pnpm.io/). Pull requests run all of the following checks:

```sh
pnpm test        # Run tests
pnpm typecheck   # Run TypeScript type checking
pnpm lint        # Run oxlint and ESLint
pnpm chk         # Check Prettier formatting (run `pnpm fmt` to fix)
pnpm build       # Build to dist/
```

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/), and pull requests fail if a commit message does not. The commit type decides the release when a pull request is merged:

| Commit type                                                           | Release |
| --------------------------------------------------------------------- | ------- |
| A breaking change                                                     | Major   |
| `feat`, such as a new site parser                                     | Minor   |
| `fix` or `perf`, such as a fix to how a page is parsed                | Patch   |
| `docs`, `style`, `refactor`, `test`, `build`, `ci`, `chore`, `revert` | None    |

If you add, remove, or rename a heading in this file, run `pnpm docs` to update the contents list.

### Writing a custom parser

Custom parsers live in this repository and are added by pull request. The package does not export `BaseParser` or the list of parsers, so a parser cannot be added from your own code.

Most pages need no custom parser. Write one only when a site keeps parsing badly and a fix in `DefaultParser` would only make sense for that one site.

A parser is a class in `src/parsers/` with two methods:

- `canParse(url)`: Returns `true` if this parser handles the given URL. Compare the parsed `hostname` rather than the raw URL string so that URLs like `https://example.com/?u=bbc.co.uk` do not match by mistake.
- `extract({$, url, onDebug})`: Receives the cleaned page loaded into [Cheerio](https://cheerio.js.org/) and returns the element containing the article. You can remove or change elements before returning it.

`BaseParser` handles the title, reading time, metadata, and Markdown conversion.

#### Extend DefaultParser

The simplest approach is to extend `DefaultParser`, remove the unwanted elements, and let default detection handle the rest. This example follows the same pattern as `BbcUkParser`:

```ts
import type {ExtractParams} from './BaseParser'
import {DefaultParser} from './DefaultParser'

class ExampleParser extends DefaultParser {
  canParse(url: string) {
    const {hostname} = new URL(url)
    return hostname === 'example.com' || hostname.endsWith('.example.com')
  }

  protected async extract(params: ExtractParams) {
    const {$} = params
    $('.author-box, .newsletter-signup').remove()
    return super.extract(params)
  }
}

export {ExampleParser}
```

#### Extend BaseParser

If a site has an unusual layout, extend `BaseParser` and select the article element manually. If no article is found, throw a `ParseError` so the next parser in line can try.

For example, take a site that marks up paragraphs as `<div class="para">` instead of `<p>`. Default detection looks for paragraphs, headings, and other article elements, so it finds no article on these pages.

This parser selects the story and turns those divs into paragraphs:

```ts
import {ParseError} from '../ParseError'
import {BaseParser, type ExtractParams} from './BaseParser'

class ExampleParser extends BaseParser {
  constructor() {
    // BaseParser takes default options, and this parser has none
    super({})
  }

  canParse(url: string) {
    const {hostname} = new URL(url)
    return hostname === 'example.com' || hostname.endsWith('.example.com')
  }

  protected async extract({$, url, onDebug}: ExtractParams) {
    const story = $('.story-body').first()

    if (story.length === 0) {
      throw new ParseError('no story body found', {
        parser: this.constructor.name,
      })
    }

    // the site uses div.para for paragraphs, which detection does not see
    const paragraphs = story.find('div.para')
    paragraphs.each((_, el) => {
      el.tagName = 'p'
    })

    onDebug?.(`converted ${paragraphs.length} paragraphs: ${url}`)
    return story
  }
}

export {ExampleParser}
```

#### Steps to add your parser

1. Register it. Add an instance of your parser to the `parsers` array in `src/parsers/registry.ts` before `DefaultParser`. Parsers are tried in order.
2. Add a test fixture. Save a real HTML page from the site in `src/parsers/fixtures/`.
3. Write tests. Create a test file next to your parser, such as `ExampleParser.test.ts`, modelled on `src/parsers/BbcUkParser.test.ts`. Include one test that checks the extracted Markdown against a snapshot, and one that verifies `canParse` URL matching.
4. Check the snapshot. Run `pnpm test` and review the generated file in `src/parsers/__snapshots__/` to make sure the Markdown contains only the article.

### Fixture pages

Test fixture pages contain third-party content. See [the fixtures notice](src/parsers/fixtures/NOTICE.md) for details.

## License

[MIT](LICENSE)

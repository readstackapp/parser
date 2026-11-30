import {type CandidateSnapshot, ParseError} from '../ParseError'
import {
  type Candidate,
  createArticleContainerElement,
  createCandidate,
  findArticle,
  findCandidateContainer,
  pickCandidateWithMostArticleChildrenThenMostText,
  prepareArticleChildren,
} from '../findArticle'
import {BaseParser, type ExtractParams} from './BaseParser'

type DefaultParserOptions = {
  minChildren: number
  minPercent: number
  minTextLength: number
}

class DefaultParser extends BaseParser<DefaultParserOptions> {
  constructor(options?: Partial<DefaultParserOptions>) {
    // a container must pass every rule to become a candidate
    super({minChildren: 4, minPercent: 60, minTextLength: 400}, options)
  }

  canParse(_url: string) {
    return true
  }

  protected async extract({$, onDebug}: ExtractParams) {
    let closestRejection: Candidate | null = null

    const $article = findArticle(
      $,
      ({$el}) => {
        const candidate = createCandidate(findCandidateContainer($el))
        const childrenCount = candidate.$container.children().length

        if (
          candidate.textLength >= this.options.minTextLength &&
          childrenCount >= this.options.minChildren &&
          candidate.articlePercent >= this.options.minPercent
        ) {
          return candidate
        }

        closestRejection = closestRejection
          ? pickCandidateWithMostArticleChildrenThenMostText([
              closestRejection,
              candidate,
            ])
          : candidate

        return null
      },
      onDebug,
    )

    if (!$article) {
      throw this.createParseError('no article found', closestRejection)
    }

    const $articleChildren = prepareArticleChildren($, $article)
    if ($articleChildren.length === 0) {
      throw this.createParseError('no article content', closestRejection)
    }
    return createArticleContainerElement($, $articleChildren)
  }

  private createParseError(message: string, candidate: Candidate | null) {
    if (!candidate) {
      return new ParseError(message, {parser: this.constructor.name})
    }

    const {$container} = candidate
    const id = $container.attr('id')
    const className = $container.attr('class')?.trim()

    const errorCandidate: CandidateSnapshot = {
      tag: $container.prop('tagName')?.toLowerCase() ?? 'unknown',
      articleChildrenCount: candidate.articleChildrenCount,
      textLength: candidate.textLength,
      childrenCount: $container.children().length,
      articlePercent: candidate.articlePercent,
    }
    if (id) {
      errorCandidate.id = id
    }
    if (className) {
      errorCandidate.className = className
    }
    return new ParseError(message, {
      parser: this.constructor.name,
      candidate: errorCandidate,
    })
  }
}

export {DefaultParser}

export type ParserOutput = {
  title: string
  markdown: string
  meta: {
    domain: string | null
    codeLanguages: string[]
    readingTimeInSeconds: number
    processedAt: string
    url: string
    ogImage: string | null
    ogDescription: string | null
  }
}

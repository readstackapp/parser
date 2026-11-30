import type {Cheerio} from 'cheerio'
import type {AnyNode} from 'domhandler'

const wordsPerMinute = 280
// code is generally a bit slower to read
const codeMultiplier = 1.5
const syntaxToRemove = /[{}()\[\]=+\-*\/<>!&|,;:.'"@#$^~%\\]/g

export function calculateReadingTimeInSeconds(cheerio: Cheerio<AnyNode>) {
  // we remove elements during this calculation so be sure not
  // to alter the original
  const $ = cheerio.clone()

  const codeElements = $.find('pre')
  const codeText = codeElements.text()

  codeElements.remove()

  const articleText = $.text()
  const codeCount = getWords(codeText).length
  const articleWordCount = getWords(articleText).length

  const totalCount = articleWordCount + codeCount * codeMultiplier
  const readingTime = totalCount / wordsPerMinute

  return Math.round(readingTime * 60)
}

function getWords(text: string) {
  return (
    text
      .replace(syntaxToRemove, ' ')
      // normalise all whitespace to single spaces
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter(Boolean)
  )
}

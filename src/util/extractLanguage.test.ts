import {expect, test} from 'vitest'
import {extractLanguage} from './extractLanguage'

test('extracts language from different formats', () => {
  expect(extractLanguage('language-javascript')).toBe('javascript')
  expect(extractLanguage('sp-cm sp-something sp-pristine sp-javascript')).toBe(
    'javascript',
  )
  expect(extractLanguage('hljs-python foo bar')).toBe('python')
  expect(extractLanguage('Perl')).toBe('perl')
  expect(extractLanguage('highlight-source-ruby')).toBe('ruby')
  expect(extractLanguage('lang-ruby')).toBe('ruby')
})

test('returns null when no language found', () => {
  expect(extractLanguage('some-random-class')).toBe(null)
  expect(extractLanguage('')).toBe(null)
  expect(extractLanguage()).toBe(null)
})

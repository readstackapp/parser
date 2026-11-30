import {expect, test} from 'vitest'
import {purify} from './purify'

test('removes disallowed elements like script', () => {
  const html = '<p>Safe text</p><script>alert("xss")</script>'

  expect(purify(html)).toBe('<p>Safe text</p>')
})

test('strips style blocks from svg', () => {
  const html = `<p>Chart:</p><svg viewBox="0 0 100 100"><style>.foo { fill: red }</style><circle cx="50" cy="50" r="40" /><text x="50" y="55">Label</text></svg><p>After</p>`
  const clean = purify(html)

  expect(clean).toContain('<svg')
  expect(clean).not.toContain('<style')
})

test('strips zero-width characters', () => {
  const zeroWidthJoiner = String.fromCharCode(0x200d)
  const html = `<p>${zeroWidthJoiner}</p><p>Article content.</p><p>${zeroWidthJoiner}</p>`
  const clean = purify(html)

  expect(clean).toContain('<p>Article content.</p>')
  expect(clean).not.toContain(zeroWidthJoiner)
})

test('strips data attributes but keeps code language hints', () => {
  const html = `<pre data-language="ts" data-code-block="true" data-theme="dark"><code data-lang="ts">const x = 1</code></pre>`

  expect(purify(html)).toBe(
    '<pre data-language="ts"><code data-lang="ts">const x = 1</code></pre>',
  )
})

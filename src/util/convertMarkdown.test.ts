import {expect, test} from 'vitest'
import {convertHtmlToMarkdown} from './convertMarkdown'

test('converts basic HTML to markdown', () => {
  const html = '<h1>Title</h1><p>Paragraph text.</p>'
  const markdown = convertHtmlToMarkdown(html)

  expect(markdown).toMatchInlineSnapshot(`
    "Title
    =====

    Paragraph text."
  `)
})

test('handles code blocks with language', () => {
  const html =
    '<pre data-language="javascript" data-code-block="true">const x = 1</pre>'
  const markdown = convertHtmlToMarkdown(html)

  expect(markdown).toMatchInlineSnapshot(`
    "\`\`\`javascript
    const x = 1
    \`\`\`"
  `)
})

test('handles table elements', () => {
  const html = `
  <table>
    <thead>
      <tr>
        <th scope="col">Person</th>
        <th scope="col">Most interest in</th>
        <th scope="col">Age</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th scope="row">Chris</th>
        <td>HTML tables</td>
        <td>22</td>
      </tr>
      <tr>
        <th scope="row">Dennis</th>
        <td>Web accessibility</td>
        <td>45</td>
      </tr>
      <tr>
        <th scope="row">Sarah</th>
        <td>JavaScript frameworks</td>
        <td>29</td>
      </tr>
      <tr>
        <th scope="row">Karen</th>
        <td>Web performance</td>
        <td>36</td>
      </tr>
    </tbody>
  </table>
  `
  const markdown = convertHtmlToMarkdown(html)
  expect(markdown).toMatchSnapshot()
})

test('normalises generated html table wrappers', () => {
  const html = `
  <table>
    <thead>
      <tr>
        <th scope="col">Person</th>
        <th scope="col">Most interest in</th>
        <th scope="col">Age</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th scope="row">Chris</th>
        <td>HTML tables <ul><li>this list breaks things</li></ul></td>
        <td>22</td>
      </tr>
      <tr>
        <th scope="row">Dennis</th>
        <td>Web accessibility</td>
        <td>45</td>
      </tr>
      <tr>
        <th scope="row">Sarah</th>
        <td>JavaScript frameworks</td>
        <td>29</td>
      </tr>
      <tr>
        <th scope="row">Karen</th>
        <td>Web performance</td>
        <td>36</td>
      </tr>
    </tbody>
  </table>
  `
  // https://github.com/laurent22/joplin/blob/1a2501e85f8666a6b2c741ccdd3742249a2f1fd5/packages/turndown-plugin-gfm/src/tables.js#L300-L324
  // there are some rules to just let the table exist as HTML and add a custom
  // wrapper class. Keep the table HTML, but normalise the wrapper to the class
  // used by the app renderer.
  const markdown = convertHtmlToMarkdown(html)
  expect(markdown).not.toContain('joplin-table-wrapper')
  expect(markdown).toContain('table-container')
  expect(markdown).toContain('<table>')
})

test('handles code blocks without language', () => {
  const html = '<pre>plain code</pre>'
  const markdown = convertHtmlToMarkdown(html)

  expect(markdown).toMatchInlineSnapshot(`
    "\`\`\`
    plain code
    \`\`\`"
  `)
})

test('does not escape brackets in code blocks', () => {
  const html =
    '<pre data-language="javascript">const [liked, setLiked] = useState(false);</pre>'
  const markdown = convertHtmlToMarkdown(html)

  expect(markdown).toMatchInlineSnapshot(`
    "\`\`\`javascript
    const [liked, setLiked] = useState(false);
    \`\`\`"
  `)
})

test('preserves svg elements', () => {
  const html = `<p>Before</p><svg viewBox="0 0 100 100" role="img"><circle cx="50" cy="50" r="40" fill="red" /><text x="50" y="55" text-anchor="middle">Hi</text></svg><p>After</p>`
  const markdown = convertHtmlToMarkdown(html)

  expect(markdown).toContain('<svg')
  expect(markdown).toContain('<circle')
  expect(markdown).toContain('<text')
})

test('preserves video elements', () => {
  const html = `<p>Before</p><video src="https://example.com/video.mp4" controls></video><p>After</p>`
  const markdown = convertHtmlToMarkdown(html)

  expect(markdown).toContain('<video')
  expect(markdown).toContain('src="https://example.com/video.mp4"')
})

test('converts linked images without extra newlines (Substack)', () => {
  const html = `
    <figure>
      <a href="https://example.com/full-image.jpg" class="image-link">
        <div class="image2-inset">
          <picture>
            <source type="image/webp" srcset="">
            <img src="https://example.com/image.jpg" alt="">
          </picture>
          <div class="image-link-expand">
            <div>
              <button>Button 1</button>
              <button>Button 2</button>
            </div>
          </div>
        </div>
      </a>
    </figure>
  `
  const markdown = convertHtmlToMarkdown(html)

  expect(markdown).toMatchInlineSnapshot(`"![](https://example.com/image.jpg)"`)
})

test('keeps a link around block content on one line', () => {
  const html = `
    <ul>
      <li>
        <a href="https://example.com/related">
          <span><p>Related article headline</p></span>
          <div><svg viewBox="0 0 32 32"><path d="M0 0z"></path></svg></div>
        </a>
      </li>
    </ul>
  `
  const markdown = convertHtmlToMarkdown(html)

  expect(markdown).toMatchInlineSnapshot(
    `"*   [Related article headline](https://example.com/related)"`,
  )
})

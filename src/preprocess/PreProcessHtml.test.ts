import * as cheerio from 'cheerio'
import {describe, expect, test} from 'vitest'
import {convertHtmlToMarkdown} from '../util/convertMarkdown'
import {purify} from '../util/purify'
import {PreProcessHtml} from './PreProcessHtml'

const url = 'http://www.example.com'

describe('noise removal', () => {
  const articleText = 'Actual article body. '.repeat(30)

  test.each([
    ['article element', `<article class="comment">${articleText}</article>`],
    ['main element', `<main class="comment">${articleText}</main>`],
    [
      'article role',
      `<div class="comment" role="article">${articleText}</div>`,
    ],
    ['main role', `<div class="comment" role="main">${articleText}</div>`],
    [
      'articleBody itemprop',
      `<div class="comment" itemprop="articleBody">${articleText}</div>`,
    ],
  ])('preserves long comment-class %s', (_name, container) => {
    const html = `
      <main>
        ${container}
      </main>
    `

    const processed = new PreProcessHtml(cheerio.load(html), url)
      .process()
      .getHtml()

    expect(processed).toContain('Actual article body.')
    expect(processed).toContain('class="comment"')
  })

  test('removes short article elements with a comment class', () => {
    const html = `
      <main>
        <article class="comment">Reader comment.</article>
      </main>
    `

    const processed = new PreProcessHtml(cheerio.load(html), url)
      .process()
      .getHtml()

    expect(processed).not.toContain('Reader comment.')
  })

  test('removes ordinary comment containers', () => {
    const html = `
      <main>
        <p>Actual article body.</p>
        <div class="comment">Reader comment.</div>
      </main>
    `

    const processed = new PreProcessHtml(cheerio.load(html), url)
      .process()
      .getHtml()

    expect(processed).toContain('Actual article body.')
    expect(processed).not.toContain('Reader comment.')
  })

  test('removes hidden, modal, and carousel interface content', () => {
    const html = `
      <main>
        <p>Actual article body.</p>
        <div hidden>Hidden article duplicate.</div>
        <div inert>Inactive interface content.</div>
        <div aria-hidden="true">Screen reader hidden content.</div>
        <div role="dialog" aria-modal="true">Modal interface content.</div>
        <div class="shorts-carousel">Carousel interface content.</div>
        <div class="carousel-thing">Carousel interface content.</div>
      </main>
    `

    const processed = new PreProcessHtml(cheerio.load(html), url)
      .process()
      .getHtml()

    expect(processed).toContain('Actual article body.')
    expect(processed).toContain('Inactive interface content.')
    expect(processed).not.toContain('Hidden article duplicate.')
    expect(processed).not.toContain('Screen reader hidden content.')
    expect(processed).not.toContain('Modal interface content.')
    expect(processed).not.toContain('Carousel interface content.')
  })
})

describe('language detection', () => {
  test('parent divs with language hints (like GitHub)', () => {
    const html = `
    <main>
      <div class="highlight highlight-source-js notranslate position-relative overflow-auto" dir="auto">
        <pre>
          <span class="pl-en">$</span>
          <span class="pl-c">//=&gt; &lt;li class="pear"&gt;Pear&lt;/li&gt;</span>
        </pre>
      </div>
    </main>
  `
    expect(
      new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
    ).toMatchSnapshot()
  })

  test('pre > code with language on code tag', () => {
    const html = `
    <main>
      <pre>
        <code class="language-python">
          def hello():
              print("world")
        </code>
      </pre>
    </main>
  `
    expect(
      new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
    ).toMatchSnapshot()
  })

  test('pre with language directly on pre tag', () => {
    const html = `
    <main>
      <pre class="lang-ruby">
        puts "Hello World"
      </pre>
    </main>
  `
    expect(
      new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
    ).toMatchSnapshot()
  })

  test('hljs- prefixed language classes', () => {
    const html = `
    <main>
      <pre class="hljs">
        <code class="javascript">
          console.log('test')
        </code>
      </pre>
    </main>
  `
    expect(
      new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
    ).toMatchSnapshot()
  })

  test('nested wrapper divs', () => {
    const html = `
    <main>
      <div class="code-block">
        <div class="highlight-source-typescript">
          <pre>
            <code>const x: string = "test"</code>
          </pre>
        </div>
      </div>
    </main>
  `
    expect(
      new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
    ).toMatchSnapshot()
  })

  test('multiple code blocks in same document', () => {
    const html = `
    <main>
      <pre class="language-js">
        <code>const a = 1</code>
      </pre>
      <p>Some text</p>
      <div class="highlight-source-python">
        <pre>print("hello")</pre>
      </div>
    </main>
  `
    expect(
      new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
    ).toMatchSnapshot()
  })

  test('keeps a plain source data-language token', () => {
    const html = `
    <main>
      <pre data-language="ts"><code>const answer = 42</code></pre>
    </main>
  `
    const processed = new PreProcessHtml(cheerio.load(html), url)
      .process()
      .getHtml()

    expect(processed).toContain('data-language="ts"')
  })

  test('drops a source data-language that is not a plain token', () => {
    const html = `
    <main>
      <pre data-language='js"><img/src=x/onerror=alert(1)>'><code>const answer = 42</code></pre>
    </main>
  `
    const processed = new PreProcessHtml(cheerio.load(html), url)
      .process()
      .getHtml()

    expect(processed).not.toContain('data-language')
    expect(processed).not.toContain('onerror')
  })
})

describe('unwraping elements', () => {
  test('unwrap nested blockquote into a single', () => {
    const html = `
    <main>
      <p>testing</p>
      <blockquote>
        <blockquote>this is some quoted text</blockquote>
      </blockquote>
      <blockquote>
        <blockquote>
          <blockquote>
            <blockquote>this one is super nested</blockquote>
          </blockquote>
        </blockquote>
      </blockquote>
    </main>
  `
    expect(
      new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
    ).toMatchSnapshot()
  })

  test('unwrap nested pre into a single', () => {
    const html = `
    <main>
      <p>testing</p>
      <pre>
        <pre><code>this is some code text</code></pre>
      </pre>
      <pre>
        <pre>
          <pre>
            <pre><code>this one is super nested</code></pre>
          </pre>
        </pre>
      </pre>
    </main>
  `
    expect(
      new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
    ).toMatchSnapshot()
  })

  test('unwraps a code element wrapped around a pre', () => {
    const html = `
    <main>
      <figure><code><pre class="language-go hljs">x := 1
fmt.Println(x)
</pre></code></figure>
    </main>
  `
    const processor = new PreProcessHtml(
      cheerio.load(purify(html)),
      url,
    ).process()

    expect(convertHtmlToMarkdown(processor.getHtml())).toBe(
      '```go\nx := 1\nfmt.Println(x)\n```',
    )
  })

  test('unwraps article content wrapped in a pre element', () => {
    const html = `
    <main>
      <pre>
        <article class="comment">
          <p>Actual article body.</p>
        </article>
      </pre>
    </main>
  `
    const processed = new PreProcessHtml(cheerio.load(html), url)
      .process()
      .getHtml()

    expect(processed).toContain('<article class="comment">')
    expect(processed).toContain('<p>Actual article body.</p>')
    expect(processed).not.toContain('<pre><article')
  })

  test('converts long paragraph text pre content into paragraphs', () => {
    const firstParagraph =
      'Automatic programming dramatically speeds up writing software in certain use cases. '.repeat(
        8,
      )
    const secondParagraph =
      'There are domains where language models open more powerful ways to automate quality assurance. '.repeat(
        8,
      )
    const html = `
    <main>
      <article>
        <pre>${firstParagraph}

${secondParagraph}</pre>
      </article>
    </main>
  `
    const processed = new PreProcessHtml(cheerio.load(html), url)
      .process()
      .getHtml()

    expect(processed).toContain('<p>Automatic programming')
    expect(processed).toContain('<p>There are domains')
    expect(processed).not.toContain('<pre')
  })
})

test('resolve relative URLs in markdown content', () => {
  const html = `
    <main>
      <img src="${url}/hello.png" />
      <a href="../relative">link</a>
      <img src="./hello.png" />
      <img src="data:123456" />
      <a href="${url}/dir">link</a>
      <img src="../hello.png" />
      <a href="#testing">link</a>
      <a href="mailto:testing">email</a>
    </main>
  `
  expect(
    new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
  ).toMatchSnapshot()
})

test('replaces lazy image placeholders before resolving relative URLs', () => {
  const html = `
    <main>
      <img src="#" data-src="/images/lazy.png" />
    </main>
  `

  const processed = new PreProcessHtml(cheerio.load(html), url)
    .process()
    .getHtml()

  expect(processed).toContain(`src="${url}/images/lazy.png"`)
})

test('removes footnote citation anchors and superscript markers', () => {
  const html = `
    <main>
      <p>
        The report was updated
        <a href="#footnote_123">12</a>
        <a href="#fn:1">*</a>
        <sup><a href="#cite-9">9</a></sup>
        but this <a href="#section-2">section link</a> should remain.
      </p>
    </main>
  `

  const processed = new PreProcessHtml(cheerio.load(html), url)
    .process()
    .getHtml()

  expect(processed).not.toContain('#footnote_123')
  expect(processed).not.toContain('#fn:1')
  expect(processed).not.toContain('#cite-9')
  expect(processed).toContain('section link')
  expect(processed).toContain('#section-2')
})

describe('code blocks without language', () => {
  test('marks plain pre tags as code blocks', () => {
    const html = `
    <main>
      <pre>
        some code without language
      </pre>
    </main>
  `
    expect(
      new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
    ).toMatchSnapshot()
  })

  test('preserves inline code tags', () => {
    const html = `
    <main>
      <p>Use the <code>forEach</code> method here.</p>
    </main>
  `
    expect(
      new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
    ).toMatchSnapshot()
  })
})

describe('syntax highlighters', () => {
  describe('expressive code', () => {
    test.each(['\n', ''])(
      'preserves line breaks, blank lines and indentation with blank line %j',
      (blankLine) => {
        const lines = [
          '<span style="--0:#F5776E">&lt;?</span><span style="--0:#6CB6FF">php</span>',
          blankLine,
          String.raw`<span>namespace</span><span> </span><span>App\Jobs</span><span>;</span>`,
          blankLine,
          '<span>use</span><span> </span><span>DateTime</span><span>;</span>',
          '<span>use</span><span> </span><span>Queueable</span><span>;</span>',
          blankLine,
          '<span class="indent">    </span><span>public function retryUntil(): DateTime</span>',
          '<span class="indent"><span>    </span></span><span>{</span>',
          '<span class="indent">        </span><span>return now()</span><span>-&gt;</span><span>addMinutes(10);</span>',
          '<span class="indent"><span>    </span></span><span>}</span>',
          blankLine,
          '<span>SendAbandonedCartReminder::dispatch($cart)-&gt;delay(now()-&gt;addDay());</span>',
        ]
        const html = `<figure class="frame"><figcaption class="header"></figcaption><pre data-language="php"><code>${lines
          .map(
            (line) =>
              `<div class="ec-line"><div class="code">${line}</div></div>`,
          )
          .join(
            '',
          )}</code></pre><div class="copy"><button>Copy to clipboard</button></div></figure><pre><code>plain code\n  keeps its indentation</code></pre>`

        const processor = new PreProcessHtml(
          cheerio.load(purify(html)),
          url,
        ).process()
        const $ = processor.getCheerio()
        const expectedCode = String.raw`<?php

namespace App\Jobs;

use DateTime;
use Queueable;

    public function retryUntil(): DateTime
    {
        return now()->addMinutes(10);
    }

SendAbandonedCartReminder::dispatch($cart)->delay(now()->addDay());`

        expect($('pre').first().text()).toBe(expectedCode)
        expect($('pre').first().find('.ec-line, span')).toHaveLength(0)
        expect(convertHtmlToMarkdown(processor.getHtml())).toBe(
          '```php\n' +
            expectedCode +
            '\n```\n\n```\nplain code\n  keeps its indentation\n```',
        )
      },
    )
  })

  describe('prism', () => {
    test('with line numbers', () => {
      const html = `
        <pre class="language-js grid"><code class="language-js code-highlight"><span class="code-line line-number" line="1"><span class="token punctuation">(</span><span class="token keyword">async</span> <span class="token punctuation">(</span><span class="token punctuation">)</span> <span class="token arrow operator">=&gt;</span> <span class="token punctuation">{</span>
        </span><span class="code-line line-number" line="2">  <span class="token keyword">const</span> controller <span class="token operator">=</span> <span class="token keyword">new</span> <span class="token class-name">AbortController</span><span class="token punctuation">(</span><span class="token punctuation">)</span><span class="token punctuation">;</span>
        </span><span class="code-line line-number" line="3">
        </span><span class="code-line line-number" line="4">  <span class="token keyword">const</span> done <span class="token operator">=</span> <span class="token function">task</span><span class="token punctuation">(</span>controller<span class="token punctuation">.</span><span class="token property-access">signal</span><span class="token punctuation">)</span><span class="token punctuation">.</span><span class="token keyword control-flow">catch</span><span class="token punctuation">(</span><span class="token punctuation">(</span><span class="token parameter">e</span><span class="token punctuation">)</span> <span class="token arrow operator">=&gt;</span> <span class="token punctuation">{</span>
        </span><span class="code-line line-number" line="5">    <span class="token console class-name">console</span><span class="token punctuation">.</span><span class="token method function property-access">log</span><span class="token punctuation">(</span><span class="token string">"task ended with:"</span><span class="token punctuation">,</span> e<span class="token punctuation">.</span><span class="token property-access">message</span><span class="token punctuation">)</span><span class="token punctuation">;</span>
        </span><span class="code-line line-number" line="6">  <span class="token punctuation">}</span><span class="token punctuation">)</span><span class="token punctuation">;</span>
        </span></code></pre>
      `
      expect(
        new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
      ).toMatchSnapshot()
    })

    test('uses <br> elements for line break', () => {
      const html = `
        <pre class="language-jsx"><code class="language-jsx"><span class="token comment">// Original</span><br><span class="token keyword">import</span> <span class="token operator">*</span> <span class="token keyword">as</span> React <span class="token keyword">from</span> <span class="token string">'react'</span><span class="token punctuation">;</span><br><span class="token keyword">const</span> styles <span class="token operator">=</span> <span class="token function">createStyles</span><span class="token punctuation">(</span><span class="token punctuation">{</span><span class="token comment">/*...*/</span><span class="token punctuation">}</span><span class="token punctuation">)</span><span class="token punctuation">;</span><br><span class="token keyword">export</span> <span class="token keyword">function</span> <span class="token function">Component</span><span class="token punctuation">(</span><span class="token punctuation">)</span> <span class="token punctuation">{</span><br>  <span class="token keyword">return</span> <span class="token punctuation">(</span><br>    <span class="token tag"><span class="token tag"><span class="token punctuation">&lt;</span></span><span class="token punctuation">&gt;</span></span><span class="token plain-text"><br>      </span><span class="token tag"><span class="token tag"><span class="token punctuation">&lt;</span>div</span> <span class="token attr-name">className</span><span class="token script language-javascript"><span class="token script-punctuation punctuation">=</span><span class="token punctuation">{</span>styles<span class="token punctuation">.</span>root<span class="token punctuation">}</span></span> <span class="token attr-name">role</span><span class="token attr-value"><span class="token punctuation attr-equals">=</span><span class="token punctuation">"</span>presentation<span class="token punctuation">"</span></span> <span class="token punctuation">/&gt;</span></span><span class="token plain-text"><br>      </span><span class="token tag"><span class="token tag"><span class="token punctuation">&lt;</span>label</span> <span class="token attr-name">htmlFor</span><span class="token attr-value"><span class="token punctuation attr-equals">=</span><span class="token punctuation">"</span>id<span class="token punctuation">"</span></span> <span class="token punctuation">/&gt;</span></span><span class="token plain-text"><br>    </span><span class="token tag"><span class="token tag"><span class="token punctuation">&lt;/</span></span><span class="token punctuation">&gt;</span></span><br>  <span class="token punctuation">)</span><span class="token punctuation">;</span><br><span class="token punctuation">}</span><br><br><span class="token comment">// Transformed</span><br><span class="token keyword">import</span> <span class="token operator">*</span> <span class="token keyword">as</span> React <span class="token keyword">from</span> <span class="token string">'react'</span><span class="token punctuation">;</span><br><span class="token keyword">import</span> <span class="token punctuation">{</span>css<span class="token punctuation">,</span> html<span class="token punctuation">}</span> <span class="token keyword">from</span> <span class="token string">'react-strict-dom'</span><span class="token punctuation">;</span><br><span class="token keyword">const</span> styles <span class="token operator">=</span> css<span class="token punctuation">.</span><span class="token function">create</span><span class="token punctuation">(</span><span class="token punctuation">{</span><span class="token comment">/*...*/</span><span class="token punctuation">}</span><span class="token punctuation">)</span><span class="token punctuation">;</span><br><span class="token keyword">export</span> <span class="token keyword">function</span> <span class="token function">Component</span><span class="token punctuation">(</span><span class="token punctuation">)</span> <span class="token punctuation">{</span><br>  <span class="token keyword">return</span> <span class="token punctuation">(</span><br>    <span class="token tag"><span class="token tag"><span class="token punctuation">&lt;</span></span><span class="token punctuation">&gt;</span></span><span class="token plain-text"><br>      </span><span class="token tag"><span class="token tag"><span class="token punctuation">&lt;</span>html.div</span> <span class="token attr-name">role</span><span class="token attr-value"><span class="token punctuation attr-equals">=</span><span class="token punctuation">"</span>none<span class="token punctuation">"</span></span> <span class="token attr-name">style</span><span class="token script language-javascript"><span class="token script-punctuation punctuation">=</span><span class="token punctuation">{</span>styles<span class="token punctuation">.</span>root<span class="token punctuation">}</span></span> <span class="token punctuation">/&gt;</span></span><span class="token plain-text"><br>      </span><span class="token tag"><span class="token tag"><span class="token punctuation">&lt;</span>html.label</span> <span class="token attr-name">for</span><span class="token attr-value"><span class="token punctuation attr-equals">=</span><span class="token punctuation">"</span>id<span class="token punctuation">"</span></span> <span class="token punctuation">/&gt;</span></span><span class="token plain-text"><br>    </span><span class="token tag"><span class="token tag"><span class="token punctuation">&lt;/</span></span><span class="token punctuation">&gt;</span></span><br>  <span class="token punctuation">)</span><span class="token punctuation">;</span><br><span class="token punctuation">}</span></code></pre>
      `
      expect(
        new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
      ).toMatchSnapshot()
    })
  })

  describe('torchlight', () => {
    test('with line elements', () => {
      const html = `
      <pre><code data-theme="olaolu-palenight" data-lang="php" class="torchlight" style="background-color: #292D3E; --theme-selection-background: #7580B850;"><!-- Syntax highlighted by torchlight.dev --><div class="line"><span style="color:#4c5374; text-align: right; -webkit-user-select: none; user-select: none;" class="line-number">1</span><span style="color: #C792EA;">use</span><span style="color: #BFC7D5;"> App\Models\</span><span style="color: #FFCB8B;">Order</span><span style="color: #BFC7D5;">;</span></div><div class="line"><span style="color:#4c5374; text-align: right; -webkit-user-select: none; user-select: none;" class="line-number">2</span><span style="color: #C792EA;">use</span><span style="color: #BFC7D5;"> App\Models\</span><span style="color: #FFCB8B;">User</span><span style="color: #BFC7D5;">;</span></div><div class="line"><span style="color:#4c5374; text-align: right; -webkit-user-select: none; user-select: none;" class="line-number">3</span>&nbsp;</div><div class="line"><span style="color:#4c5374; text-align: right; -webkit-user-select: none; user-select: none;" class="line-number">4</span><span style="color: #FFCB8B;">Broadcast</span><span style="color: #89DDFF;">::</span><span style="color: #82AAFF;">channel</span><span style="color: #BFC7D5;">(</span><span style="color: #D9F5DD;">'</span><span style="color: #C3E88D;">orders.{orderId}</span><span style="color: #D9F5DD;">'</span><span style="color: #BFC7D5;">, </span><span style="color: #C792EA;">function</span><span style="color: #BFC7D5;"> </span><span style="color: #D9F5DD;">(</span><span style="color: #FFCB8B;">User</span><span style="color: #BFC7D5;"> </span><span style="color: #BEC5D4;">$user</span><span style="color: #BFC7D5;">, </span><span style="color: #C792EA;">int</span><span style="color: #BFC7D5;"> </span><span style="color: #BEC5D4;">$orderId</span><span style="color: #D9F5DD;">)</span><span style="color: #BFC7D5;"> {</span></div><div class="line"><span style="color:#4c5374; text-align: right; -webkit-user-select: none; user-select: none;" class="line-number">5</span><span style="color: #BFC7D5;">    </span><span style="color: #C792EA;">return</span><span style="color: #BFC7D5;"> </span><span style="color: #BEC5D4;">$user</span><span style="color: #89DDFF;">-&gt;id</span><span style="color: #BFC7D5;"> </span><span style="color: #C792EA;">===</span><span style="color: #BFC7D5;"> </span><span style="color: #FFCB8B;">Order</span><span style="color: #89DDFF;">::</span><span style="color: #82AAFF;">findOrNew</span><span style="color: #BFC7D5;">(</span><span style="color: #BEC5D4;">$orderId</span><span style="color: #BFC7D5;">)</span><span style="color: #89DDFF;">-&gt;user_id</span><span style="color: #BFC7D5;">;</span></div><div class="line"><span style="color:#4c5374; text-align: right; -webkit-user-select: none; user-select: none;" class="line-number">6</span><span style="color: #BFC7D5;">});</span></div></code></pre>
    `

      expect(
        new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
      ).toMatchSnapshot()
    })

    test('with html code', () => {
      const html = `
        <pre><code data-theme="olaolu-palenight" data-lang="blade" class="torchlight" style="background-color: #292D3E; --theme-selection-background: #7580B850;"><!-- Syntax highlighted by torchlight.dev --><div class="line"><span style="color:#4c5374; text-align: right; -webkit-user-select: none; user-select: none;" class="line-number">1</span><span style="color: #89DDFF;">&lt;</span><span style="color: #FF5572;">h1</span><span style="color: #89DDFF;">&gt;</span><span style="color: #BFC7D5;">Laravel</span><span style="color: #89DDFF;">&lt;/</span><span style="color: #FF5572;">h1</span><span style="color: #89DDFF;">&gt;</span></div><div class="line"><span style="color:#4c5374; text-align: right; -webkit-user-select: none; user-select: none;" class="line-number">2</span>&nbsp;</div><div class="line"><span style="color:#4c5374; text-align: right; -webkit-user-select: none; user-select: none;" class="line-number">3</span><span style="color: #BFC7D5;">Hello, </span><span style="color: #FFCB6B;">@</span><span style="color: #89DDFF;">{{</span><span style="color: #BFC7D5;"> </span><span style="color: #82AAFF;">name</span><span style="color: #BFC7D5;"> </span><span style="color: #89DDFF;">}}</span><span style="color: #BFC7D5;">.</span></div><div aria-hidden="true" hidden="" tabindex="-1" style="display: none;" class="torchlight-copy-target">
        &lt;h1&gt;Laravel&lt;/h1&gt;

        Hello, @{{ name }}.</div></code></pre>
      `
      expect(
        new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
      ).toMatchSnapshot()
    })
  })

  describe('shiki', () => {
    test('with line elements', () => {
      const html = `
      <pre class="language-ts shiki shiki-themes nord"><code><span class="line" line="1"><span style="--shiki-default: #81A1C1;">const</span><span style="--shiki-default: #D8DEE9;"> job</span><span style="--shiki-default: #81A1C1;"> =</span><span style="--shiki-default: #ECEFF4;"> {
      </span></span><span class="line" line="2"><span style="--shiki-default: #D8DEE9;">  title</span><span style="--shiki-default: #ECEFF4;">:</span><span style="--shiki-default: #ECEFF4;"> '</span><span style="--shiki-default: #A3BE8C;">Frontend Developer</span><span style="--shiki-default: #ECEFF4;">'</span><span style="--shiki-default: #ECEFF4;">,
      </span></span><span class="line" line="3"><span style="--shiki-default: #88C0D0;">  display</span><span style="--shiki-default: #ECEFF4;">()</span><span style="--shiki-default: #ECEFF4;"> {
      </span></span><span class="line" line="4"><span style="--shiki-default: #D8DEE9;">    console</span><span style="--shiki-default: #ECEFF4;">.</span><span style="--shiki-default: #88C0D0;">log</span><span style="--shiki-default: #D8DEE9FF;">(</span><span style="--shiki-default: #81A1C1;">this</span><span style="--shiki-default: #ECEFF4;">.</span><span style="--shiki-default: #D8DEE9;">title</span><span style="--shiki-default: #D8DEE9FF;">)
      </span></span><span class="line" line="5"><span style="--shiki-default: #ECEFF4;">  },
      </span></span><span class="line" line="6"><span style="--shiki-default: #ECEFF4;">}
      </span></span><span class="line" line="7"><span emptylineplaceholder="true">
      </span></span><span class="line" line="8"><span style="--shiki-default: #D8DEE9;">job</span><span style="--shiki-default: #ECEFF4;">.</span><span style="--shiki-default: #88C0D0;">display</span><span style="--shiki-default: #D8DEE9FF;">() </span><span style="--shiki-default: #616E88;">// Frontend Developer
      </span></span></code></pre>
    `

      expect(
        new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
      ).toMatchSnapshot()
    })

    test('other line style variants', () => {
      const html = `
      <main>
        <pre class="code-block-module__vF3MAa__pre"><code class="grid text-[var(--ds-gray-1000)] text-left whitespace-pre break-normal !text-[13px] leading-[20px] font-mono hyphens-none" style="font-feature-settings:&quot;liga&quot; off"><span class="line"><span style="color:var(--shiki-token-keyword)">import</span><span style="color:var(--shiki-color-text)"> </span><span style="color:var(--shiki-token-string-expression)">'server-only'</span></span>
        <span class="line"> </span>
        <span class="line"><span style="color:var(--shiki-token-keyword)">export</span><span style="color:var(--shiki-color-text)"> </span><span style="color:var(--shiki-token-keyword)">async</span><span style="color:var(--shiki-color-text)"> </span><span style="color:var(--shiki-token-keyword)">function</span><span style="color:var(--shiki-color-text)"> </span><span style="color:var(--shiki-token-function)">getData</span><span style="color:var(--shiki-color-text)">() {</span></span>
        <span class="line"><span style="color:var(--shiki-color-text)">  </span><span style="color:var(--shiki-token-keyword)">const</span><span style="color:var(--shiki-color-text)"> </span><span style="color:var(--shiki-token-constant)">res</span><span style="color:var(--shiki-color-text)"> </span><span style="color:var(--shiki-token-keyword)">=</span><span style="color:var(--shiki-color-text)"> </span><span style="color:var(--shiki-token-keyword)">await</span><span style="color:var(--shiki-color-text)"> </span><span style="color:var(--shiki-token-function)">fetch</span><span style="color:var(--shiki-color-text)">(</span><span style="color:var(--shiki-token-string-expression)">'https://external-service.com/data'</span><span style="color:var(--shiki-token-punctuation)">,</span><span style="color:var(--shiki-color-text)"> {</span></span>
        <span class="line"><span style="color:var(--shiki-color-text)">    headers</span><span style="color:var(--shiki-token-keyword)">:</span><span style="color:var(--shiki-color-text)"> {</span></span>
        <span class="line"><span style="color:var(--shiki-color-text)">      authorization</span><span style="color:var(--shiki-token-keyword)">:</span><span style="color:var(--shiki-color-text)"> </span><span style="color:var(--shiki-token-constant)">process</span><span style="color:var(--shiki-color-text)">.</span><span style="color:var(--shiki-token-constant)">env</span><span style="color:var(--shiki-color-text)">.</span><span style="color:var(--shiki-token-constant)">API_KEY</span><span style="color:var(--shiki-token-punctuation)">,</span></span>
        <span class="line"><span style="color:var(--shiki-color-text)">    }</span><span style="color:var(--shiki-token-punctuation)">,</span></span>
        <span class="line"><span style="color:var(--shiki-color-text)">  })</span></span>
        <span class="line"> </span>
        <span class="line"><span style="color:var(--shiki-color-text)">  </span><span style="color:var(--shiki-token-keyword)">return</span><span style="color:var(--shiki-color-text)"> </span><span style="color:var(--shiki-token-constant)">res</span><span style="color:var(--shiki-token-function)">.json</span><span style="color:var(--shiki-color-text)">()</span></span>
        <span class="line"><span style="color:var(--shiki-color-text)">}</span></span></code></pre>
      </main>
      `

      expect(
        new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
      ).toMatchSnapshot()
    })

    test('escaped markup in code examples', () => {
      const html = `
        <pre class="code-block-module__vF3MAa__pre"><code>
          <span class="line"><span style="color: var(--shiki-color-text);">    &lt;</span><span style="color: var(--shiki-token-string-expression);">div</span><span style="color: var(--shiki-color-text);">&gt;</span></span>
          <span class="highlighted-line"><span style="color: var(--shiki-color-text);">  params</span><span style="color: var(--shiki-token-keyword);">:</span><span style="color: var(--shiki-color-text);"> </span><span style="color: var(--shiki-token-function);">Promise</span><span style="color: var(--shiki-color-text);">&lt;{ id</span><span style="color: var(--shiki-token-keyword);">:</span><span style="color: var(--shiki-color-text);"> </span><span style="color: var(--shiki-token-constant);">string</span><span style="color: var(--shiki-color-text);"> }&gt;</span></span>
          <span class="line"><span style="color: var(--shiki-color-text);">  </span><span style="color: var(--shiki-token-keyword);">const</span><span style="color: var(--shiki-color-text);"> { </span><span style="color: var(--shiki-token-constant);">id</span><span style="color: var(--shiki-color-text);"> } </span><span style="color: var(--shiki-token-keyword);">=</span><span style="color: var(--shiki-color-text);"> </span><span style="color: var(--shiki-token-keyword);">await</span><span style="color: var(--shiki-color-text);"> params</span></span>
        </code></pre>
      `

      expect(
        new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
      ).toMatchSnapshot()
    })
  })

  describe('sandpack', () => {
    test('basic example', () => {
      const html = `
      <div class="sp-wrapper"><div class="sp-stack"><div class="sp-code-editor"><pre class="sp-cm sp-pristine sp-javascript flex align-start"><code class="sp-pre-placeholder grow-[2]"><div class="cm-line "><span class="sp-syntax-keyword">function</span> <span class="sp-syntax-definition">TodoList</span><span class="sp-syntax-punctuation">(</span><span class="sp-syntax-punctuation">{</span> <span class="sp-syntax-property">todos</span><span class="sp-syntax-punctuation">,</span> <span class="sp-syntax-property">filter</span> <span class="sp-syntax-punctuation">}</span><span class="sp-syntax-punctuation">)</span> <span class="sp-syntax-punctuation">{</span><br></div><div class="cm-line ">  <span class="sp-syntax-keyword">const</span> <span class="sp-syntax-punctuation">[</span><span class="sp-syntax-plain">newTodo</span><span class="sp-syntax-punctuation">,</span> <span class="sp-syntax-plain">setNewTodo</span><span class="sp-syntax-punctuation">]</span> = <span class="sp-syntax-definition">useState</span><span class="sp-syntax-punctuation">(</span><span class="sp-syntax-string">''</span><span class="sp-syntax-punctuation">)</span><span class="sp-syntax-punctuation">;</span><br></div><div class="cm-line "><br></div><div class="cm-line bg-github-highlight dark:bg-opacity-10">  <span class="sp-syntax-comment">// 🔴 Avoid: redundant state and unnecessary Effect</span><br></div><div class="cm-line bg-github-highlight dark:bg-opacity-10">  <span class="sp-syntax-keyword">const</span> <span class="sp-syntax-punctuation">[</span><span class="sp-syntax-plain">visibleTodos</span><span class="sp-syntax-punctuation">,</span> <span class="sp-syntax-plain">setVisibleTodos</span><span class="sp-syntax-punctuation">]</span> = <span class="sp-syntax-definition">useState</span><span class="sp-syntax-punctuation">(</span><span class="sp-syntax-punctuation">[</span><span class="sp-syntax-punctuation">]</span><span class="sp-syntax-punctuation">)</span><span class="sp-syntax-punctuation">;</span><br></div><div class="cm-line bg-github-highlight dark:bg-opacity-10">  <span class="sp-syntax-definition">useEffect</span><span class="sp-syntax-punctuation">(</span><span class="sp-syntax-punctuation">(</span><span class="sp-syntax-punctuation">)</span> <span class="sp-syntax-punctuation">=&gt;</span> <span class="sp-syntax-punctuation">{</span><br></div><div class="cm-line bg-github-highlight dark:bg-opacity-10">    <span class="sp-syntax-definition">setVisibleTodos</span><span class="sp-syntax-punctuation">(</span><span class="sp-syntax-definition">getFilteredTodos</span><span class="sp-syntax-punctuation">(</span><span class="sp-syntax-plain">todos</span><span class="sp-syntax-punctuation">,</span> <span class="sp-syntax-plain">filter</span><span class="sp-syntax-punctuation">)</span><span class="sp-syntax-punctuation">)</span><span class="sp-syntax-punctuation">;</span><br></div><div class="cm-line bg-github-highlight dark:bg-opacity-10">  <span class="sp-syntax-punctuation">}</span><span class="sp-syntax-punctuation">,</span> <span class="sp-syntax-punctuation">[</span><span class="sp-syntax-plain">todos</span><span class="sp-syntax-punctuation">,</span> <span class="sp-syntax-plain">filter</span><span class="sp-syntax-punctuation">]</span><span class="sp-syntax-punctuation">)</span><span class="sp-syntax-punctuation">;</span><br></div><div class="cm-line "><br></div><div class="cm-line ">  <span class="sp-syntax-comment">// ...</span><br></div><div class="cm-line "><span class="sp-syntax-punctuation">}</span></div></code></pre></div></div></div>
    `

      expect(
        new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
      ).toMatchSnapshot()
    })

    test('more advanced example', () => {
      const html = `
        <pre class="sp-c-fWymNx sp-pre-placeholder" style="margin-left:var(--sp-space-11)"><span class="sp-syntax-keyword">import</span> <span class="sp-syntax-punctuation">{</span> <span class="sp-syntax-plain">useState</span><span class="sp-syntax-punctuation">,</span> <span class="sp-syntax-plain">useRef</span> <span class="sp-syntax-punctuation">}</span> <span class="sp-syntax-keyword">from</span> <span class="sp-syntax-string">&#x27;react&#x27;</span><span class="sp-syntax-punctuation">;</span>
        <span class="sp-syntax-keyword">import</span> <span class="sp-syntax-punctuation">{</span> <span class="sp-syntax-plain">toggleLike</span> <span class="sp-syntax-punctuation">}</span> <span class="sp-syntax-keyword">from</span> <span class="sp-syntax-string">&#x27;./api&#x27;</span><span class="sp-syntax-punctuation">;</span>
        <span class="sp-syntax-keyword">import</span> <span class="sp-syntax-punctuation">{</span> <span class="sp-syntax-plain">Heart</span> <span class="sp-syntax-punctuation">}</span> <span class="sp-syntax-keyword">from</span> <span class="sp-syntax-string">&#x27;lucide-react&#x27;</span><span class="sp-syntax-punctuation">;</span>
        <span class="sp-syntax-keyword">import</span> <span class="sp-syntax-punctuation">{</span> <span class="sp-syntax-plain">NetworkPanel</span> <span class="sp-syntax-punctuation">}</span> <span class="sp-syntax-keyword">from</span> <span class="sp-syntax-string">&#x27;./NetworkPanel&#x27;</span><span class="sp-syntax-punctuation">;</span>
        <span class="sp-syntax-keyword">import</span> <span class="sp-syntax-string">&#x27;./styles.css&#x27;</span><span class="sp-syntax-punctuation">;</span>

        <span class="sp-syntax-keyword">export</span> <span class="sp-syntax-keyword">default</span> <span class="sp-syntax-keyword">function</span> <span class="sp-syntax-definition">App</span><span class="sp-syntax-punctuation">(</span><span class="sp-syntax-punctuation">)</span> <span class="sp-syntax-punctuation">{</span>
        <span class="sp-syntax-keyword">const</span> <span class="sp-syntax-punctuation">[</span><span class="sp-syntax-plain">serverLiked</span><span class="sp-syntax-punctuation">,</span> <span class="sp-syntax-plain">setServerLiked</span><span class="sp-syntax-punctuation">]</span> = <span class="sp-syntax-definition">useState</span><span class="sp-syntax-punctuation">(</span><span class="sp-syntax-static">false</span><span class="sp-syntax-punctuation">)</span><span class="sp-syntax-punctuation">;</span>
        <span class="sp-syntax-keyword">const</span> <span class="sp-syntax-punctuation">[</span><span class="sp-syntax-plain">optimisticLiked</span><span class="sp-syntax-punctuation">,</span> <span class="sp-syntax-plain">setOptimisticLiked</span><span class="sp-syntax-punctuation">]</span> = <span class="sp-syntax-definition">useState</span><span class="sp-syntax-punctuation">(</span><span class="sp-syntax-static">false</span><span class="sp-syntax-punctuation">)</span><span class="sp-syntax-punctuation">;</span>
        <span class="sp-syntax-keyword">const</span> <span class="sp-syntax-plain">callIdRef</span> = <span class="sp-syntax-definition">useRef</span><span class="sp-syntax-punctuation">(</span><span class="sp-syntax-keyword">null</span><span class="sp-syntax-punctuation">)</span><span class="sp-syntax-punctuation">;</span>
        </span></pre>
      `

      expect(
        new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
      ).toMatchSnapshot()
    })

    test('keeps escaped JSX tags as code text', () => {
      const html = `
      <div class="sp-code-editor"><pre class="sp-cm sp-pristine sp-javascript flex align-start"><code class="sp-pre-placeholder grow-[2]"><div class="cm-line "><span class="sp-syntax-keyword">import</span> <span class="sp-syntax-punctuation">{</span> <span class="sp-syntax-plain">ViewTransition</span> <span class="sp-syntax-punctuation">}</span> <span class="sp-syntax-keyword">from</span> <span class="sp-syntax-string">'react'</span><span class="sp-syntax-punctuation">;</span><br></div><div class="cm-line "><br></div><div class="cm-line "><span class="sp-syntax-punctuation">{</span><span class="sp-syntax-plain">isShowing</span> &amp;&amp; <span class="sp-syntax-punctuation">(</span><br></div><div class="cm-line ">  <span class="sp-syntax-punctuation">&lt;</span><span class="sp-syntax-definition">ViewTransition</span><span class="sp-syntax-punctuation">&gt;</span><br></div><div class="cm-line ">    <span class="sp-syntax-punctuation">&lt;</span><span class="sp-syntax-definition">Component</span> <span class="sp-syntax-punctuation">/&gt;</span><br></div><div class="cm-line ">  <span class="sp-syntax-punctuation">&lt;/</span><span class="sp-syntax-definition">ViewTransition</span><span class="sp-syntax-punctuation">&gt;</span><br></div><div class="cm-line "><span class="sp-syntax-punctuation">)</span><span class="sp-syntax-punctuation">}</span></div></code></pre></div>
    `

      const $ = new PreProcessHtml(cheerio.load(html), url)
        .process()
        .getCheerio()

      expect($('pre code').text()).toBe(
        [
          "import { ViewTransition } from 'react';",
          '',
          '{isShowing && (',
          '  <ViewTransition>',
          '    <Component />',
          '  </ViewTransition>',
          ')}',
        ].join('\n'),
      )
    })

    // a page fetched by the parser service has a placeholder pre
    test('keeps only the code of a fetched playground', () => {
      const html = `
      <div class="sp-wrapper">
        <div class="sp-tabs">
          <button class="sp-tab-button" data-active="true">App.js</button>
        </div>
        <a href="https://codesandbox.io/api/v1/sandboxes/define">Fork</a>
        <div class="sp-layout">
          <div class="sp-code-editor">
            <div class="sp-cm sp-javascript" role="textbox">
              <pre class="sp-pre-placeholder"><span>export</span> <span>default</span> <span>function</span> <span>App</span>() {
  <span>return</span> <span>&lt;</span><span>Video</span> <span>/&gt;</span>;
}
</pre>
            </div>
          </div>
          <iframe title="Sandbox Preview"></iframe>
        </div>
      </div>
    `

      const $ = new PreProcessHtml(cheerio.load(html), url)
        .process()
        .getCheerio()

      expect($('body').children().length).toBe(1)
      expect($('body > pre').attr('data-language')).toBe('javascript')
      expect($('body > pre code').text()).toBe(
        ['export default function App() {', '  return <Video />;', '}'].join(
          '\n',
        ),
      )
    })

    // a page rendered in the browser has codemirror lines and line numbers
    test('keeps only the code of a rendered playground', () => {
      const html = `
      <div class="sp-wrapper">
        <div class="sp-tabs">
          <button class="sp-tab-button" data-active="true">App.js</button>
        </div>
        <button>Fork</button>
        <div class="sp-layout">
          <div class="sp-code-editor">
            <div class="sp-cm sp-javascript" role="textbox">
              <div class="cm-editor">
                <div class="cm-gutters">
                  <div class="cm-gutterElement">1</div>
                  <div class="cm-gutterElement">2</div>
                  <div class="cm-gutterElement">3</div>
                </div>
                <div class="cm-content" data-language="javascript"><div class="cm-line"><span>export</span> <span>default</span> <span>function</span> <span>App</span>() {</div><div class="cm-line">  <span>return</span> <span>&lt;</span><span>Video</span> <span>/&gt;</span>;</div><div class="cm-line">}</div></div>
              </div>
            </div>
          </div>
          <iframe title="Sandbox Preview"></iframe>
        </div>
      </div>
    `

      const $ = new PreProcessHtml(cheerio.load(html), url)
        .process()
        .getCheerio()

      expect($('body').children().length).toBe(1)
      expect($('body > pre').attr('data-language')).toBe('javascript')
      expect($('body > pre code').text()).toBe(
        ['export default function App() {', '  return <Video />;', '}'].join(
          '\n',
        ),
      )
    })
  })

  describe('line number tables', () => {
    test('keeps only the code of a table with a line number column', () => {
      // markup via https://nee.lv/2021/02/28/How-I-cut-GTA-Online-loading-times-by-70/
      const html = `<figure class="highlight plain"><span class="btn-copy tooltipped tooltipped-sw" aria-label="Copy to clipboard!"><i class="far fa-clone"></i></span><table><tbody><tr><td class="gutter"><pre><span class="line">1</span><br><span class="line">2</span><br><span class="line">3</span><br><span class="line">4</span><br></pre></td><td class="code"><pre><span class="line">Story mode load time:  ~1m 10s</span><br><span class="line">Online mode load time: ~6m flat</span><br><span class="line"></span><br><span class="line">Old but decent CPU:   AMD FX-8350</span><br></pre></td></tr></tbody></table></figure>`

      const processed = new PreProcessHtml(
        cheerio.load(purify(html)),
        url,
      ).process()

      expect(convertHtmlToMarkdown(processed.getHtml())).toBe(
        [
          '```',
          'Story mode load time:  ~1m 10s',
          'Online mode load time: ~6m flat',
          '',
          'Old but decent CPU:   AMD FX-8350',
          '```',
        ].join('\n'),
      )
    })

    test('keeps a data table whose cells hold code', () => {
      const html = `<table><tbody><tr><td>install</td><td><pre><code>npm install</code></pre></td></tr><tr><td>build</td><td><pre><code>npm run build</code></pre></td></tr></tbody></table>`

      const $ = new PreProcessHtml(cheerio.load(purify(html)), url)
        .process()
        .getCheerio()

      expect($('table')).toHaveLength(1)
      expect($('td')).toHaveLength(4)
      expect($('pre')).toHaveLength(2)
    })
  })
})

describe('header cleanup', () => {
  test('removes anchor links from headers', () => {
    const html = `
    <p>article text</p>
    <h2 id="introducing-this-to-typescript">
      <a href="#introducing-this-to-typescript">Introducing <code class="">this</code> to TypeScript</a>
    </h2>
    <p>article text</p>
    <h3 id="the-first-guideline">
      <a href="#the-first-guideline">The first guideline</a>
    </h3>
    <p>article text</p>
    <a href="#handling-and-throwing-errors" class="anchor-heading *:scroll-my-20 *:lg:scroll-my-4">
      <h2 id="handling-and-throwing-errors" class=" block">Handling and Throwing Errors</h2>
    </a>
    <p>more text</p>
    <h2>The Goal
      <span>
        <a href="#link">#</a>
      </span>
    </h2>
    <h2 id="browser-support">
      <a id="browser-support-2" href="#browser-support-2" class="aax5dne">
        <span class="wlgbkjj">Link to this heading</span>
      </a>
      Browser support
    </h2>
    <h2 id="swimming-against-the-tide" class="group relative text-3xl font-bold mt-2">
      <a href="#swimming-against-the-tide" class="no-underline text-inherit">
        <span aria-hidden="true" class="absolute -translate-x-[1em] opacity-0 group-hover:opacity-70 group-focus-within:opacity-70 group-[:target]:opacity-70">#</span>
        Swimming Against the Tide
      </a>
    </h2>
  `

    expect(
      new PreProcessHtml(cheerio.load(html), url).process().getHtml(),
    ).toMatchSnapshot()
  })
})

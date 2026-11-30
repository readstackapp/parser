import * as cheerio from 'cheerio'
import {expect, test} from 'vitest'
import {calculateReadingTimeInSeconds} from './readingTime'

test('simple mixed content', () => {
  const input = `
    <p>Laravel's service container manages dependencies automatically.</p>
    <pre data-language="php"><code>$app->singleton(PaymentGateway::class, function ($app) {
        return new StripeGateway(config('services.stripe'));
    });</code></pre>
    <p>This registers a singleton instance.</p>
    <p>Some more content here</p>
    <p>And more here</p>
    <pre data-language="php"><code>use App\\Http\\Controllers\\UserController;

Route::get('/user/{id}', [UserController::class, 'show']);</code></pre>

  `
  expect(calculateReadingTimeInSeconds(cheerio.load(input).root())).toBe(12)
})

test('code returns a longer time compared to normal text', () => {
  const words = Array(250).fill('word').join(' ')
  const textTime = calculateReadingTimeInSeconds(
    cheerio.load(`<p>${words}</p>`).root(),
  )
  const codeTime = calculateReadingTimeInSeconds(
    cheerio.load(`<pre><code>${words}</code></pre>`).root(),
  )
  expect(textTime).toBe(54)
  expect(codeTime).toBe(80)
})

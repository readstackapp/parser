import {expect, test} from 'vitest'
import {extractTitle} from './extractTitle'

test('handles different titles', () => {
  expect(extractTitle('Reactivity Fundamentals | Vue.js')).toBe(
    'Reactivity Fundamentals',
  )
  expect(extractTitle('Getting Started - React Docs')).toBe('Getting Started')
  expect(extractTitle('API Reference')).toBe('API Reference')
  expect(extractTitle('Tutorial Basics')).toBe('Tutorial Basics')
  expect(extractTitle('Introduction to TypeScript')).toBe(
    'Introduction to TypeScript',
  )
  expect(
    extractTitle(
      'Integrating CSS Cascade Layers To An Existing Project — Smashing Magazine',
    ),
  ).toBe('Integrating CSS Cascade Layers To An Existing Project')

  expect(extractTitle('Home | Site')).toBe('Home')
  expect(extractTitle('You Might Not Need an Effect – React')).toBe(
    'You Might Not Need an Effect',
  )
  expect(extractTitle('Docs | Getting Started | Site')).toBe('Getting Started')
  expect(extractTitle('MDN | JavaScript Arrays')).toBe('JavaScript Arrays')
  expect(
    extractTitle(
      'HTTP Requests - Laravel 12.x - The PHP Framework For Web Artisans',
    ),
  ).toBe('HTTP Requests')
})

test('prefers the title section that matches the page heading', () => {
  const title =
    'Facades | Laravel 13.x - The clean stack for Artisans and agents'
  const fallback = 'Laravel 13.x - The clean stack for Artisans and agents'

  expect(extractTitle(title, '  facades \n')).toBe('Facades')
  expect(extractTitle(title)).toBe(fallback)
  expect(extractTitle(title, 'Facade')).toBe(fallback)
})

import tsParser from '@typescript-eslint/parser'

export default [
  {
    files: ['**/*.{js,ts}'],
    languageOptions: {
      parser: tsParser,
    },
    rules: {
      'capitalized-comments': ['error', 'never'],
    },
  },
  {
    files: ['**/*.test.ts', '**/*.spec.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "CallExpression > MemberExpression.callee > Identifier.property[name='only']",
          message: 'Remove .only from tests before committing',
        },
      ],
    },
  },
]

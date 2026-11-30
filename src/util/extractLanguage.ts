export function extractLanguage(className?: string) {
  if (!className) {
    return null
  }

  const knownLanguages = [
    'javascript',
    'typescript',
    'python',
    'java',
    'ruby',
    'go',
    'rust',
    'php',
    'cpp',
    'c',
    'csharp',
    'swift',
    'kotlin',
    'scala',
    'dart',
    'elixir',
    'clojure',
    'haskell',
    'lua',
    'r',
    'blade',
    'perl',
    'matlab',

    'jsx',
    'tsx',
    'html',
    'css',
    'scss',
    'graphql',

    'markdown',
    'json',
    'yaml',
    'xml',
    'toml',

    'bash',
    'shell',
    'powershell',
    'dockerfile',
    'nginx',
    'makefile',

    'sql',
    'diff',
    'protobuf',
    'vim',
    'git',
  ]

  const patterns = [
    /language-(\w+)/,
    /lang-(\w+)/,
    /hljs-(\w+)/,
    // bit of extra effort here to ensure sandpack is handled
    new RegExp(`\\bsp-(${knownLanguages.join('|')})\\b`),
    /highlight-source-(\w+)/,
  ]

  for (const pattern of patterns) {
    const match = className.match(pattern)
    if (match) {
      return match[1]?.toLowerCase()
    }
  }

  const bare = className.trim().toLowerCase()
  if (knownLanguages.includes(bare)) {
    return bare
  }

  return null
}

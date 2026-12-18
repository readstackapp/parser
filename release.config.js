// the conventionalcommits preset matches commitlint and treats `feat!:` as a
// breaking change, which the default angular preset does not
const preset = 'conventionalcommits'

export default {
  branches: ['master'],
  plugins: [
    ['@semantic-release/commit-analyzer', {preset}],
    ['@semantic-release/release-notes-generator', {preset}],
    '@semantic-release/changelog',
    '@semantic-release/npm',
    // commits CHANGELOG.md and the package.json version back to master
    [
      '@semantic-release/git',
      {
        assets: ['CHANGELOG.md', 'package.json'],
        message:
          'chore(release): ${nextRelease.version} [skip ci]\n\n${nextRelease.notes}',
      },
    ],
    '@semantic-release/github',
  ],
}

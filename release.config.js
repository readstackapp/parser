import {fileURLToPath} from 'node:url'

// the conventionalcommits preset matches commitlint and treats `feat!:` as a
// breaking change, which the default angular preset does not
const preset = 'conventionalcommits'

// the notes generator looks for a preset beside itself first, where pnpm
// hoists the version 10 that commitlint needs. version 10 needs a newer
// changelog writer than semantic-release 25 ships, so load this package's
// version 9 by path
const notesPreset = fileURLToPath(
  import.meta.resolve('conventional-changelog-conventionalcommits'),
)

export default {
  branches: ['master'],
  plugins: [
    ['@semantic-release/commit-analyzer', {preset}],
    ['@semantic-release/release-notes-generator', {config: notesPreset}],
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

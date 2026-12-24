import path from 'node:path'

import fg from 'fast-glob'

const workspaceScopes = fg
    .sync(['packages/*/package.json', 'apps/frontend/*/package.json', 'apps/backend/*/package.json'])
    .map(packageJsonPath => path.basename(path.dirname(packageJsonPath)))

const scopes = [...new Set([...workspaceScopes, 'project', 'style', 'docs', 'ci', 'dev', 'docker', 'deploy', 'deps', 'other'])]

/** @type {import('cz-git').UserConfig} */
export default {
    extends: ['@commitlint/config-conventional'],
    rules: {
        'header-max-length': [2, 'always', 100],
        'scope-enum': [2, 'always', scopes],
    },
    prompt: {
        useEmoji: true,
        confirmColorize: true,
        emojiAlign: 'center',
        types: [
            { value: 'feat', name: 'feat:     ✨  A new feature', emoji: '✨' },
            { value: 'fix', name: 'fix:      🐛  A bug fix', emoji: '🐛' },
            { value: 'docs', name: 'docs:     📝  Documentation only changes', emoji: '📝' },
            { value: 'style', name: 'style:    💄  Code style changes', emoji: '💄' },
            { value: 'refactor', name: 'refactor: 📦  A code change without a feature or bug fix', emoji: '📦' },
            { value: 'perf', name: 'perf:     🚀  A performance improvement', emoji: '🚀' },
            { value: 'test', name: 'test:     🚨  Test changes', emoji: '🚨' },
            { value: 'build', name: 'build:    🛠️  Build system or dependency changes', emoji: '🛠️' },
            { value: 'ci', name: 'ci:       🎡  CI configuration changes', emoji: '🎡' },
            { value: 'chore', name: 'chore:    🔨  Other maintenance changes', emoji: '🔨' },
            { value: 'revert', name: 'revert:   ⏪  Revert a previous commit', emoji: '⏪' },
        ],
    },
}

// https://eslint.org/docs/user-guide/configuring
module.exports = {
  root: true,
  env: {
    node: true,
    browser: true,
    es2022: true
  },
  extends: [
    'eslint:recommended',
    'plugin:vue/vue3-essential'
  ],
  parserOptions: {
    // Which parser vue-eslint-parser uses for a component's <script> and <script lang="ts">.
    parser: { js: 'espree', ts: '@typescript-eslint/parser', '<template>': 'espree' },
    ecmaVersion: 'latest',
    sourceType: 'module'
  },
  overrides: [
    {
      // TypeScript files (docs/plans/typescript.md). The generated API types are left as generated.
      files: ['*.ts'],
      parser: '@typescript-eslint/parser',
      plugins: ['@typescript-eslint'],
      extends: ['plugin:@typescript-eslint/recommended'],
      rules: {
        // TypeScript checks these itself, with types; ESLint's versions misfire on type-only names.
        'no-undef': 'off',
        'no-unused-vars': 'off',
        '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }]
      }
    }
  ],
  ignorePatterns: ['src/types/api.gen.ts'],
  rules: {
    'no-console': process.env.NODE_ENV === 'production' ? 'warn' : 'off',
    'no-debugger': process.env.NODE_ENV === 'production' ? 'error' : 'off',
    // this boilerplate's convention (Header, Footer, Login, single-word icon components)
    'vue/multi-word-component-names': 'off',
    'vue/no-reserved-component-names': 'off'
  }
}

// ESLint runs only for the Vue templates: the vue-uno-style rule reads them through
// vue-eslint-parser, which Oxlint cannot provide. Everything else is linted by `vp lint`
// (vite.config.ts). This also lints the published rule through the package export.
import vUnoStyle from 'vue-uno-style/eslint'
import babelParser from '@babel/eslint-parser'
import vueParser from 'vue-eslint-parser'
import { blockedProperties, properties } from './config/vue-uno-style.ts'

export default [
  { ignores: ['.nuxt/**', '.output/**', 'dist/**', 'node_modules/**'] },
  ...vUnoStyle.configs.recommended,
  {
    files: ['**/*.vue'],
    languageOptions: {
      parser: vueParser,
      parserOptions: {
        // `<script setup lang="ts">` blocks: Babel parses TypeScript syntax without type checking
        parser: babelParser,
        requireConfigFile: false,
        babelOptions: { plugins: ['@babel/plugin-syntax-typescript'] },
        ecmaVersion: 2022,
        sourceType: 'module'
      }
    },
    rules: {
      // `indent` is neither configured nor a default property: app.vue uses it on purpose to give
      // the DevTools Warnings tab an entry, so only the lint accepts it
      'vue-uno-style/no-multiple-v-style': ['error', { properties: [...properties, 'indent'], blockedProperties }]
    }
  }
]

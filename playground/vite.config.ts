// Vite+ settings for the playground's own checks. Nuxt builds the app from nuxt.config.ts and
// does not read this file; `vp lint` and `vp check` do.
import { defineConfig } from 'vite-plus'

export default defineConfig({
  // No formatter, as in the package itself
  check: {
    fmt: false
  },

  lint: {
    plugins: ['oxc', 'typescript', 'unicorn', 'vue'],
    // `pnpm lint` runs with `--deny-warnings`, so warnings fail it too
    categories: {
      correctness: 'warn'
    },
    env: {
      builtin: true
    },
    // fixtures/ breaks the vue-uno-style rule on purpose; scripts/check-lint.mjs lints it with ESLint
    ignorePatterns: ['.nuxt/**', '.output/**', 'dist/**', 'fixtures/**'],
    // Type information comes from .nuxt/tsconfig.*.json (tsconfig.json references them), which
    // `nuxt prepare` writes on install. tsrs checks the .ts files; `.vue` files are not
    // type-checked yet (oxc-project/oxc#30721).
    options: {
      typeAware: true,
      typeCheck: true
    },
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    rules: {
      'vite-plus/prefer-vite-plus-imports': 'error'
    }
  }
})

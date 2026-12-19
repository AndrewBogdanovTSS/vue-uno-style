import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite-plus'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string
}

export default defineConfig({
  // No formatter: the code keeps its hand-kept style, so `vp check` only lints and type-checks.
  check: {
    fmt: false
  },

  lint: {
    plugins: ['oxc', 'typescript', 'unicorn'],
    // Rules outside the list below warn; `pnpm lint` runs with `--deny-warnings`, so they fail too.
    categories: {
      correctness: 'warn'
    },
    env: {
      builtin: true
    },
    // The Nuxt playground is its own pnpm project with its own lint setup, which also lints the
    // shipped ESLint rule against real `.vue` files.
    ignorePatterns: ['dist/**', 'playground/**'],
    options: {
      reportUnusedDisableDirectives: 'error',
      typeAware: true,
      typeCheck: true
    },
    jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
    // `js.configs.recommended` from the ESLint setup, converted by `@oxlint/migrate`. Not carried
    // over: `no-dupe-args` and `no-octal` (strict mode covers both) and `comma-dangle` (stylistic).
    rules: {
      'constructor-super': 'error',
      'for-direction': 'error',
      'getter-return': 'error',
      'no-async-promise-executor': 'error',
      'no-case-declarations': 'error',
      'no-class-assign': 'error',
      'no-compare-neg-zero': 'error',
      'no-cond-assign': 'error',
      'no-const-assign': 'error',
      'no-constant-binary-expression': 'error',
      'no-constant-condition': 'error',
      'no-control-regex': 'error',
      'no-debugger': 'error',
      'no-delete-var': 'error',
      'no-dupe-class-members': 'error',
      'no-dupe-else-if': 'error',
      'no-dupe-keys': 'error',
      'no-duplicate-case': 'error',
      'no-empty': 'error',
      'no-empty-character-class': 'error',
      'no-empty-pattern': 'error',
      'no-empty-static-block': 'error',
      'no-ex-assign': 'error',
      'no-extra-boolean-cast': 'error',
      'no-fallthrough': 'error',
      'no-func-assign': 'error',
      'no-global-assign': 'error',
      'no-import-assign': 'error',
      'no-invalid-regexp': 'error',
      'no-irregular-whitespace': 'error',
      'no-loss-of-precision': 'error',
      'no-misleading-character-class': 'error',
      'no-new-native-nonconstructor': 'error',
      'no-nonoctal-decimal-escape': 'error',
      'no-obj-calls': 'error',
      'no-prototype-builtins': 'error',
      'no-redeclare': 'error',
      'no-regex-spaces': 'error',
      'no-self-assign': 'error',
      'no-setter-return': 'error',
      'no-shadow-restricted-names': 'error',
      'no-sparse-arrays': 'error',
      'no-this-before-super': 'error',
      'no-unassigned-vars': 'error',
      'no-undef': 'error',
      'no-unexpected-multiline': 'error',
      'no-unreachable': 'error',
      'no-unsafe-finally': 'error',
      'no-unsafe-negation': 'error',
      'no-unsafe-optional-chaining': 'error',
      'no-unused-labels': 'error',
      'no-unused-private-class-members': 'error',
      'no-unused-vars': 'error',
      'no-useless-assignment': 'error',
      'no-useless-backreference': 'error',
      'no-useless-catch': 'error',
      'no-useless-escape': 'error',
      'no-with': 'error',
      'preserve-caught-error': 'error',
      'require-yield': 'error',
      'use-isnan': 'error',
      'valid-typeof': 'error',
      // Test APIs come from `vite-plus/test`, not from `vitest`.
      'vite-plus/prefer-vite-plus-imports': 'error'
    },
    overrides: [
      {
        // The plain Vite app: a workspace member, linted and type-checked from here.
        // vue-tsc (its `build` script) type-checks its .vue files, which tsrs cannot read.
        files: ['playground-vite/**'],
        plugins: ['vue'],
        env: { browser: true }
      },
      {
        // TypeScript reports undefined names itself (TS2304), and `typeCheck` runs it.
        // `no-unused-vars` stays on: Oxlint reads TypeScript natively, so type-only uses count.
        files: ['**/*.ts'],
        rules: { 'no-undef': 'off' }
      }
    ]
  },

  // `vp staged`, run by .vite-hooks/pre-commit: lint with safe fixes, then type-check
  staged: {
    '*.{js,mjs,ts}': 'vp check --fix --deny-warnings'
  },

  test: {
    environment: 'node',
    include: ['test/**/*.test.ts']
  },

  pack: {
    entry: {
      index: 'src/index.ts',
      preset: 'src/preset.ts',
      eslint: 'src/eslint.ts',
      nuxt: 'src/nuxt.ts',
      devtools: 'src/devtools.ts',
      // The DevTools tab script. The module serves it as a file, so it must stay one
      // self-contained module: it imports only from src/devtools/clientUtils.ts.
      'devtools-client': 'src/devtools/client.ts'
    },
    format: ['esm'],
    platform: 'neutral',
    target: 'es2022',
    outDir: 'dist',
    deps: {
      neverBundle: [
        '@nuxt/kit',
        '@nuxt/schema',
        '@unocss/config',
        '@unocss/nuxt',
        'eslint',
        'node:fs',
        'node:http',
        'node:path',
        'node:process',
        'node:url',
        'unocss',
        'vue'
      ]
    },
    dts: true,
    clean: true,
    hash: false,
    outExtensions: () => ({ js: '.mjs', dts: '.d.mts' }),
    define: { __PACKAGE_VERSION__: JSON.stringify(pkg.version) },
    publint: true,
    attw: true
  }
})

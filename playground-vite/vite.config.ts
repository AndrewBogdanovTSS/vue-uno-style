import vue from '@vitejs/plugin-vue'
import UnoCSS from 'unocss/vite'
import process from 'node:process'
import { defineConfig, lazyPlugins } from 'vite-plus'

// The app's Vite, Vitest and task settings. Lint and type-check settings come from the root
// vite.config.ts, which `vp lint` and `vp check` apply across the workspace.
export default defineConfig({
  // The Pages workflow serves the app from /<repository>/vite/, next to the Nuxt playground
  base: process.env.PLAYGROUND_VITE_BASE ?? '/',

  plugins: lazyPlugins(() => [vue(), UnoCSS()]),

  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.ts']
  },

  run: {
    tasks: {
      // The app imports the package's dist/, so the package builds first. The order must be a
      // chain: two dependencies of one task run in parallel, and `vp pack` empties dist/ while
      // it builds.
      test: {
        command: 'vp test',
        dependsOn: ['vue-uno-style#build']
      },
      // Then the app's tests, a type check of its .vue files (vue-tsc; tsrs cannot read them), the
      // app, and a check of its CSS. Cached: with nothing changed, a second run replays the output.
      verify: {
        command: 'vue-tsc -b && vp build && node scripts/check-build.mjs',
        dependsOn: ['test']
      }
    }
  }
})

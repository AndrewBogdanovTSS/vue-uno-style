import { blockedProperties, properties } from './config/vue-uno-style.ts'

export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  devtools: { enabled: true },
  modules: ['@unocss/nuxt', 'vue-uno-style/nuxt'],
  vUnoStyle: { properties, blockedProperties },
  // The header links the Vite playground, deployed at vite/ next to this site. The prerender
  // crawler would follow that link and render this app there, in the folder the Vite build goes to.
  // The crawled route has the base URL in front, `/<repository>/vite/` on GitHub Pages.
  nitro: { prerender: { ignore: [/\/vite\/?$/] } }
})

// The README's declaration for an app without Nuxt: the directive is registered with
// app.directive() in main.ts, so vue-tsc only knows it, and checks its values, through this.
import type { VUnoStyleDirective } from 'vue-uno-style'

declare module 'vue' {
  interface GlobalDirectives {
    vUnoStyle: VUnoStyleDirective
  }
}

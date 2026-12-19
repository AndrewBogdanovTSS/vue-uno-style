/// <reference types="vite/client" />

// Lets tsrs (`vp check`), which cannot read .vue files, type-check the .ts files that import
// them. vue-tsc (`pnpm build`) reads the .vue files themselves and ignores this.
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}

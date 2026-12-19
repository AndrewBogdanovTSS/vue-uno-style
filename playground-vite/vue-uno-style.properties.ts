import type { PropertyConfig } from 'vue-uno-style'

// The README's "Vue and UnoCSS without Nuxt" setup. `mt` is set only by the CMS data in App.vue,
// which the preset cannot find in the source, so it must be listed; `c`, `bg` and `p` are listed
// as in the README, which safelists them always.
export const properties: PropertyConfig[] = ['c', 'bg', 'p', 'mt']

export const breakpoints = { sm: 0, md: '768px', lg: '1024px' }

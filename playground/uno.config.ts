// Outside Nuxt's generated TypeScript projects, so `vp lint` type-checks it with default settings
/// <reference types="node" />
import type { Preset, UserConfig } from 'unocss'
import process from 'node:process'
import { defineConfig, presetMini, presetWind3, presetWind4 } from 'unocss'
import { breakpoints } from './config/vue-uno-style.ts'

// A team rule against `order-*`. It also matches the directive's `vs:order-$order` once `vs:` is
// stripped, so the default property `order` gets no CSS: the DevTools tab lists it under
// "Removed by the UnoCSS blocklist". To forbid a property for the team, use `blockedProperties`.
const blocklist: UserConfig['blocklist'] = [[/^order-/, { message: 'Reorder the markup instead.' }]]

// presetWind3 and presetWind4 serve `object-position-$<variable>`; presetMini has no such rule.
// It comes as a preset rather than top-level `rules`: @unocss/nuxt applies this file over the
// vue-uno-style module's merged config, so a top-level `rules` would drop the `bgi`/`bgv` rules.
const presetObjectPosition: Preset = {
  name: 'playground-object-position',
  rules: [[/^object-position-\$([\w-]+)$/, ([, name]) => ({ 'object-position': `var(--${name})` })]]
}

/**
 * `PLAYGROUND_PRESET` picks the base preset, so CI can verify the playground under each one the
 * package supports. presetWind3 is the default, and the one GitHub Pages deploys.
 *
 * presetWind4 keeps breakpoints under `theme.breakpoint` (singular), the others under
 * `theme.breakpoints`. Its reset is off, to match the others, which ship none.
 *
 * Each preset gets its own `defineConfig` call, so each config takes its theme type from its
 * preset. One call over a union of the three cannot infer a theme all of them accept.
 */
const configs = {
  mini: () => defineConfig({
    presets: [presetMini({ preflight: 'on-demand' }), presetObjectPosition],
    blocklist,
    theme: { breakpoints }
  }),
  wind3: () => defineConfig({
    presets: [presetWind3({ preflight: 'on-demand' })],
    blocklist,
    theme: { breakpoints }
  }),
  wind4: () => defineConfig({
    presets: [presetWind4({ preflights: { reset: false } })],
    blocklist,
    theme: { breakpoint: breakpoints }
  })
}

const preset = process.env.PLAYGROUND_PRESET ?? 'wind3'

if (!Object.hasOwn(configs, preset)) {
  throw new Error(`PLAYGROUND_PRESET must be mini, wind3 or wind4, not "${process.env.PLAYGROUND_PRESET}".`)
}

export default configs[preset as keyof typeof configs]()

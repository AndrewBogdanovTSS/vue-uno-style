import { defineConfig, presetWind3 } from 'unocss'
import { presetVUnoStyle } from 'vue-uno-style/preset'
import { breakpoints, properties } from './vue-uno-style.properties.ts'

export default defineConfig({
  presets: [
    presetWind3(),
    presetVUnoStyle({ properties, breakpoints })
  ]
})

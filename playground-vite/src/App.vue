<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { breakpoints } from '../vue-uno-style.properties.ts'
import { cms } from './cms.ts'

const REPOSITORY = 'https://github.com/AndrewBogdanovTSS/vue-uno-style'
// The key the Nuxt playground uses too: both are on one origin, so they share the choice.
// index.html applies a saved theme before the first paint.
const THEME_KEY = 'vue-uno-style-theme'

// The theme follows the system until the toggle picks one, saved per browser.
const theme = ref<'light' | 'dark'>()
const toggleTheme = () => {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
  document.documentElement.dataset.theme = theme.value
  try {
    localStorage.setItem(THEME_KEY, theme.value)
  }
  catch {
    // Storage can be blocked; the theme still applies to this visit.
  }
}

// The breakpoint the window is in now, so the demos can be read against it. The widest match wins.
const breakpoint = ref<string>()
const queries = Object.entries(breakpoints)
  .filter(([, width]) => width !== 0)
  .map(([name, width]) => [name, `(min-width: ${width})`] as const)
  .reverse()
const updateBreakpoint = () => {
  breakpoint.value = queries.find(([, query]) => matchMedia(query).matches)?.[0] ?? 'sm'
}

// One segment per breakpoint, highlighted by the directive itself: each segment's colours are set
// per breakpoint. `c` and `bg` are configured properties, so their classes are safelisted.
const breakpointNames = Object.keys(breakpoints)
const ruler = breakpointNames.map((name) => ({
  name,
  styles: {
    c: Object.fromEntries(breakpointNames.map((other) => [other, other === name ? 'var(--on-primary)' : 'var(--text-muted)'])),
    bg: Object.fromEntries(breakpointNames.map((other) => [other, other === name ? 'var(--primary)' : 'transparent']))
  }
}))

// What the directive wrote on each demo element, read back from the element itself.
interface Written { classes: string[], variables: string[] }
const read = (el: HTMLElement | null): Written => ({
  classes: el ? [...el.classList].filter((name) => name.startsWith('vs:')) : [],
  variables: el ? [...el.style].filter((name) => name.startsWith('--')).map((name) => `${name}: ${el.style.getPropertyValue(name)}`) : []
})
const staticEl = ref<HTMLElement | null>(null)
const argumentEl = ref<HTMLElement | null>(null)
const cmsEl = ref<HTMLElement | null>(null)
const written = ref<Record<'static' | 'argument' | 'cms', Written>>()

onMounted(() => {
  const picked = document.documentElement.dataset.theme
  theme.value = picked === 'light' || picked === 'dark' ? picked : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  updateBreakpoint()
  addEventListener('resize', updateBreakpoint)
  written.value = { static: read(staticEl.value), argument: read(argumentEl.value), cms: read(cmsEl.value) }
})
onBeforeUnmount(() => removeEventListener('resize', updateBreakpoint))

// The CMS data as it would be written in code: `{ mt: { sm: '0.5rem', lg: '2rem' } }`
const cmsSource = JSON.stringify(cms.styles)
  .replace(/"(\w+)":/g, '$1: ')
  .replaceAll('"', "'")
  .replaceAll(',', ', ')
  .replaceAll('{', '{ ')
  .replaceAll('}', ' }')

const setup = {
  properties: `// vue-uno-style.properties.ts
export const properties = [
  'c', 'bg', 'p', 'mt'
]
export const breakpoints = {
  sm: 0, md: '768px', lg: '1024px'
}`,
  uno: `// uno.config.ts
export default defineConfig({
  presets: [
    presetWind3(),
    presetVUnoStyle({ properties, breakpoints })
  ]
})`,
  main: `// src/main.ts
createApp(App)
  .directive('uno-style', createVUnoStyle({
    properties, breakpoints
  }))
  .mount('#app')`,
  types: `// src/vue-uno-style.d.ts
declare module 'vue' {
  interface GlobalDirectives {
    vUnoStyle: VUnoStyleDirective
  }
}`
}
</script>

<template>
  <header class="topbar">
    <div class="container topbar-inner">
      <span class="brand">
        <!-- The logo's mark (docs/logo/logo.svg); the braces take the text colour, so they follow the theme -->
        <svg class="brand-mark" viewBox="0 0 64 64" aria-hidden="true">
          <g fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M15 8c-5 0-6 2.5-6 7v9c0 4-2 6-5 8 3 2 5 4 5 8v9c0 4.5 1 7 6 7" />
            <path d="M49 8c5 0 6 2.5 6 7v9c0 4 2 6 5 8-3 2-5 4-5 8v9c0 4.5-1 7-6 7" />
          </g>
          <rect x="19" y="18" width="11" height="7" rx="3.5" fill="#00dc82" />
          <rect x="19" y="28.5" width="18" height="7" rx="3.5" fill="#1fa2d8" />
          <rect x="19" y="39" width="26" height="7" rx="3.5" fill="#4f46e5" />
        </svg>
        vue-uno-style
      </span>
      <span class="breakpoint" :class="{ hidden: !breakpoint }" aria-live="polite">
        <!-- Keyed, so a new breakpoint replaces the element and replays its pop animation -->
        <span class="label">Breakpoint</span> <strong :key="breakpoint">{{ breakpoint ?? 'sm' }}</strong>
      </span>
      <nav class="links">
        <a class="wide" href="../">Nuxt playground</a>
        <a :href="`${REPOSITORY}#vue-and-unocss-without-nuxt`" target="_blank">Docs</a>
        <a :href="`${REPOSITORY}/tree/main/playground-vite`" target="_blank">GitHub</a>
      </nav>
      <button
        type="button"
        class="theme-toggle"
        :aria-label="theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
        @click="toggleTheme"
      >
        <span v-if="theme" aria-hidden="true">{{ theme === 'dark' ? '☀' : '☾' }}</span>
      </button>
    </div>
  </header>

  <div class="container">
    <section class="hero">
      <span class="pill">Vue · Vite · UnoCSS</span>
      <h1>The same directive, <br><span class="accent">without Nuxt</span></h1>
      <p>A plain Vite app: the preset in <code>uno.config.ts</code>, the directive registered with <code>app.directive()</code>, and one file of properties and breakpoints that both read.</p>
      <div class="actions">
        <a class="button primary" href="../">Every behaviour in the Nuxt playground →</a>
        <a class="button" :href="`${REPOSITORY}#vue-and-unocss-without-nuxt`" target="_blank">Setup in the README</a>
      </div>
      <div class="resize-hint" role="note">
        <p class="resize-text"><strong>Resize your window</strong> across 768px and 1024px</p>
        <ol class="ruler" aria-label="Breakpoints">
          <li v-for="segment in ruler" :key="segment.name" v-uno-style="segment.styles">{{ segment.name }}</li>
        </ol>
      </div>
    </section>

    <main class="cards">
      <section class="card">
        <h2>Static values</h2>
        <p>Written in the template, so the preset finds them in the source. Dark text on white on phones; white on indigo from <code>md</code>.</p>
        <!-- From the README's Usage section -->
        <article
          ref="staticEl"
          class="sample"
          data-demo="static"
          v-uno-style="{
            c: { sm: '#111827', md: '#ffffff' },
            bg: { sm: '#ffffff', md: '#4f46e5' }
          }"
        >
          <p ref="argumentEl" data-demo="argument" v-uno-style:p="'1rem'">
            A heading block, padded through the argument form <code>v-uno-style:p</code>
          </p>
        </article>
        <pre><code>&lt;article v-uno-style="{
  c: { sm: '#111827', md: '#ffffff' },
  bg: { sm: '#ffffff', md: '#4f46e5' }
}"&gt;
  &lt;p v-uno-style:p="'1rem'"&gt;…&lt;/p&gt;
&lt;/article&gt;</code></pre>
        <dl v-if="written" class="output">
          <dt>class</dt>
          <dd><code v-for="name in [...written.static.classes, ...written.argument.classes]" :key="name">{{ name }}</code></dd>
          <dt>style</dt>
          <dd><code v-for="variable in [...written.static.variables, ...written.argument.variables]" :key="variable">{{ variable }}</code></dd>
        </dl>
      </section>

      <section class="card">
        <h2>Values from a CMS</h2>
        <p>
          These arrive at runtime (<code>src/cms.ts</code> stands in for the response), so no template names <code>mt</code>.
          Only <code>properties</code> gives it CSS. The block's top margin grows from <code>lg</code>.
        </p>
        <div class="frame">
          <div ref="cmsEl" class="outlined" data-demo="cms" v-uno-style="cms.styles">
            {{ cms.title }}
          </div>
        </div>
        <pre><code>const cms = { styles: {{ cmsSource }} }
&lt;div v-uno-style="cms.styles"&gt;…&lt;/div&gt;</code></pre>
        <dl v-if="written" class="output">
          <dt>class</dt>
          <dd><code v-for="name in written.cms.classes" :key="name">{{ name }}</code></dd>
          <dt>style</dt>
          <dd><code v-for="variable in written.cms.variables" :key="variable">{{ variable }}</code></dd>
        </dl>
      </section>

      <section class="card">
        <h2>The setup</h2>
        <p>Without the Nuxt module nothing passes the properties along, so the preset and the directive import the same file. Two different lists would safelist one set and warn about another.</p>
        <div class="split">
          <pre><code>{{ setup.properties }}</code></pre>
          <pre><code>{{ setup.uno }}</code></pre>
          <pre><code>{{ setup.main }}</code></pre>
          <pre><code>{{ setup.types }}</code></pre>
        </div>
        <p class="note">The last file declares the directive for <code>vue-tsc</code>, which then checks every value bound to it. The Nuxt module writes it for a Nuxt app.</p>
      </section>
    </main>

    <footer>
      Built with Vite+ from <a :href="`${REPOSITORY}/tree/main/playground-vite`" target="_blank">playground-vite</a>.
      The directive writes its classes in the browser; the preset put their CSS in the bundle at build time.
    </footer>
  </div>
</template>

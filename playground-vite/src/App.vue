<script setup lang="ts">
import { cms } from './cms.ts'
</script>

<template>
  <main>
    <header>
      <h1>vue-uno-style without Nuxt</h1>
      <p>
        The README's plain Vite setup: the preset in <code>uno.config.ts</code> and the directive
        registered with <code>app.directive()</code>. Resize the window: the article below turns
        indigo from 768px, and the CMS block's top margin grows from 1024px.
      </p>
      <p>
        <a href="https://github.com/AndrewBogdanovTSS/vue-uno-style/tree/main/playground-vite">Source</a>
        ·
        <a href="../">The Nuxt playground</a>, with every behaviour of the directive
      </p>
    </header>

    <!-- From the README's Usage section: static values, which the preset finds in the source -->
    <article
      v-uno-style="{
        c: { sm: '#111827', md: '#ffffff' },
        bg: { sm: '#ffffff', md: '#4f46e5' }
      }"
    >
      <p v-uno-style:p="'1rem'">Body</p>
    </article>

    <!-- Values that arrive at runtime, as CMS data: only the configured properties have CSS -->
    <section v-uno-style="cms.styles">
      {{ cms.title }}
    </section>
  </main>
</template>

<script setup lang="ts">
import { cms } from './cms.ts'
</script>

<template>
  <main>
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

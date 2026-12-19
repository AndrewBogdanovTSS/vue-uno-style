# playground-vite

The README's [Vue and UnoCSS without Nuxt](../README.md#vue-and-unocss-without-nuxt) setup as a
plain Vite app: the preset in `uno.config.ts`, the directive registered with `app.directive()`, and
no Nuxt module to wire them. The Nuxt playground in [`../playground`](../playground) covers the
Nuxt module and every behaviour of the directive; this app covers only what differs without Nuxt.

It was created with `vp create vite:application` (template `vue-ts`) and runs on
[Vite+](https://viteplus.dev/guide/). It is the one member of the repository's pnpm workspace and
uses the package through `workspace:*`, so it runs against the local build in `../dist`.

Live: https://andrewbogdanovtss.github.io/vue-uno-style/vite/. The Pages workflow builds it with
`PLAYGROUND_VITE_BASE=/vue-uno-style/vite/` (the `base` in `vite.config.ts`) and serves it from the
`vite/` folder of the Nuxt playground's site.

## Run it

From the repository root:

```bash
pnpm install
pnpm build
pnpm exec vp run playground-vite#verify
pnpm --filter playground-vite dev
```

`pnpm build` writes `../dist`, which the app imports at runtime and for its types. `verify` builds
the package itself; `dev` and the root `pnpm check` do not, so build first and again after changing
the package's source. `pnpm --filter playground-vite preview` serves the built app.

## What it shows

| Where | What |
|-------|------|
| `vue-uno-style.properties.ts` | The properties (`c`, `bg`, `p`, `mt`) and breakpoints (`sm: 0`, `md`, `lg`), in one file. Without Nuxt nothing passes them along, so the preset and the directive must both import them: two different lists would safelist one set and warn about another. |
| `uno.config.ts` | `presetWind3()` and `presetVUnoStyle({ properties, breakpoints })`. |
| `src/main.ts` | Registers the directive with `createVUnoStyle({ properties, breakpoints })`, and loads `virtual:uno.css`. |
| `src/App.vue` | The page, in the Nuxt playground's look: the README's static values (an object and the argument form `v-uno-style:p`), a block styled by CMS data, the setup files, and under each demo the classes and variables the directive wrote, read back from the element. The breakpoint ruler under the title is coloured by the directive itself. |
| `src/style.css` | The Nuxt playground's design tokens, Outfit and Inter, and dark mode from the system until the header's toggle picks a theme. It sets no property that a demo element takes from the directive, which it would outrank. |
| `index.html` | Applies a theme saved by the toggle before the first paint. The Nuxt playground saves its theme under the same key, and both are on one origin on GitHub Pages, so they share the choice. |
| `src/cms.ts` | Stands in for a CMS response: `mt` appears in no template, so only `properties` gives it CSS. |
| `src/vue-uno-style.d.ts` | Declares the directive in Vue's `GlobalDirectives`, the README's snippet. Without it `vue-tsc` does not know `v-uno-style` and checks none of its values. The Nuxt module writes this declaration for a Nuxt app. |
| `src/env.d.ts` | `vite/client` types, and a `declare module '*.vue'` shim for tsrs (below). It stays separate from the declaration above: the shim needs a global script, and the declaration's `import` would make the file a module. |
| `test/App.test.ts` | Mounts the app in jsdom with the directive and checks its classes and variables, for the static values and the CMS data. |
| `scripts/check-build.mjs` | Checks the built CSS (below). |

## Checks

`verify` is a Vite+ task in `vite.config.ts`, a chain:

1. `vue-uno-style#build`: the package's `pnpm build`.
2. `test`: `vp test`, the app's tests (Vitest in jsdom).
3. `verify`: `vue-tsc -b`, `vp build` and `node scripts/check-build.mjs`.

The steps run in that order because each needs the previous one: two dependencies of one task run
in parallel, and `vp pack` empties `../dist` while it builds. Tasks are cached: with nothing
changed, a second run replays their output, and a cache miss names the file that changed.

`check-build.mjs` asserts that the built CSS has the rules the directive's runtime classes need:
`color:var(--c)` and `color:var(--c-md)` from static values, `padding:var(--p)` from the argument
form, and `margin-top:var(--mt)` and `margin-top:var(--mt-lg)` from the CMS data, the last inside
the 1024px media query. Vite 8's CSS minifier writes that query as `(width>=1024px)`, so the check
accepts both forms. It also checks that `index.html` loads its script and CSS from under
`PLAYGROUND_VITE_BASE` (default `/`), so a wrong base never deploys a blank page.

Two type checkers cover the app:

- `vue-tsc -b`, in `verify` and `pnpm build`, reads the `.vue` files. It needs TypeScript 6 (its
  `@volar/typescript` declares `typescript <7`), so the app pins `typescript ~6.0.3`, and a
  Renovate rule keeps it below 7.
- The root `pnpm check` (`vp check`: Oxlint and tsrs, TypeScript 7) lints and type-checks the
  app's `.ts` files with the root settings, plus Oxlint's `vue` plugin and browser globals. tsrs
  cannot read `.vue` files, so `src/env.d.ts` types their imports.

CI runs the `playground-vite` job (`vp run playground-vite#verify`) and, in the `build` job,
`pnpm check` after `pnpm build`. The Pages workflow runs `vp build` and `check-build.mjs` again
under the Pages base.

# Playground

A Nuxt app that uses `vue-uno-style` the way a project would, through its Nuxt module. One page shows every behaviour of the directive, each next to the markup and the output it produced. CI builds it to check the published package, and GitHub Pages serves it.

Live: https://andrewbogdanovtss.github.io/vue-uno-style/. [`.github/workflows/pages.yml`](../.github/workflows/pages.yml) deploys it on every push to `main`, with the [Vite playground](../playground-vite) at https://andrewbogdanovtss.github.io/vue-uno-style/vite/. The Pages build sets `NUXT_APP_BASE_URL=/vue-uno-style/` and the `github_pages` Nitro preset, and runs the SSR checks under that base before uploading.

## Run it

The playground links to the package in the folder above (`link:..`) and loads its built `dist/`, so build the package first:

```bash
pnpm install
pnpm build
pnpm playground:install
pnpm playground:dev
```

After changing the package's source, run `pnpm build` again and restart the dev server.

## Checks

`pnpm playground:verify` runs, in order:

1. `pnpm lint`: `vp lint` (Oxlint, with a type check by tsrs) over the TypeScript, then ESLint over the Vue templates with the package's `no-multiple-v-style` rule. Oxlint cannot read Vue templates, so the rule runs on ESLint, loaded from the package's `vue-uno-style/eslint` export.
2. `pnpm typecheck`: `nuxt typecheck`, which runs `vue-tsc` over the page, its components and the configs. The tsrs check in `vp lint` cannot read `.vue` files, so this one is needed. The Nuxt module declares `v-uno-style` in Vue's `GlobalDirectives`, so it checks the values bound to the directive too.
3. `pnpm verify:lint`: lints two fixtures in `fixtures/` that must fail, two directives on one element and a blocked property, and checks that the rule reports each.
4. `pnpm generate`, then `pnpm verify:ssr`: generates the static site into `playground/.output/public` and checks its HTML and CSS.

`pnpm playground:typecheck` runs step 2 alone.

The two type checks need the types Nuxt writes to `.nuxt/`: `postinstall` runs `nuxt prepare`. pnpm skips `postinstall` when the install is already up to date, so if `.nuxt/` is missing, run `pnpm --dir playground exec nuxt prepare` once. `vue-tsc` needs TypeScript 6 (its `@volar/typescript` declares `typescript <7`), so the playground pins `typescript ~6.0.3` and a Renovate rule keeps it below 7, while the package and tsrs are on 7.

The playground runs on [Vite+](https://viteplus.dev/guide/): Nuxt builds on its Vite (`@voidzero-dev/vite-plus-core`, from the `catalog` in `pnpm-workspace.yaml`). The playground is a separate pnpm project, not a member of the root workspace, so it installs with `pnpm playground:install`.

## Base presets

`PLAYGROUND_PRESET` picks the UnoCSS preset the playground runs on: `mini`, `wind3` (the default, and what Pages deploys) or `wind4`. CI runs `playground:verify` under all three.

```bash
PLAYGROUND_PRESET=wind4 pnpm playground:verify
```

The page needs one extra rule, under presetMini only: `object-position`, which presetWind3 and presetWind4 serve and `uno.config.ts` adds for presetMini. Its other properties are either in every preset or are `bgi` and `bgv`, whose rules the package's preset ships.

## What it shows

| Where | What |
|-------|------|
| `config/vue-uno-style.ts` | The breakpoints, properties and blocked properties, in one TypeScript file that `nuxt.config.ts`, `uno.config.ts`, `eslint.config.js` and the page all import. |
| `uno.config.ts` | The base preset chosen by `PLAYGROUND_PRESET`, and a `blocklist` entry against `order-*`. It also removes the CSS of the default property `order`, which the DevTools tab lists under "Removed by the UnoCSS blocklist". |
| `app/app.vue` | The page, one section per behaviour: values per breakpoint, argument and object forms, scalars and collapsed repeats, default properties, camelCase keys (`objectPosition`, `maxW`), value formats, updates, composition and the directive's layer. |
| `app/components/GeneratedOutput.vue` | Shows the classes and variables for a value, from the same `getStyle()` call the directive makes. |
| `app/components/StatusBadge.vue` | A component with its own directive on its root, for the composition demo. |

The rest is tooling:

| Where | What |
|-------|------|
| `nuxt.config.ts` | The two modules, `@unocss/nuxt` and `vue-uno-style/nuxt`, and the module's `properties` and `blockedProperties`. |
| `vite.config.ts` | Oxlint's settings for `vp lint`: its plugins, type-aware rules and type check, and what it ignores (`.nuxt`, `.output`, `dist`, `fixtures`). |
| `eslint.config.js` | ESLint for `.vue` files only (`pnpm lint` runs it on `app/`): `vue-eslint-parser` and the package's rule, with the playground's properties and blocked properties. |
| `tsconfig.json` | References the four configs Nuxt generates in `.nuxt/`, for both type checks. |
| `fixtures/` | Two `.vue` files the rule must reject; no other check reads them. |
| `scripts/check-lint.mjs`, `scripts/check-generated.mjs` | Steps 3 and 4 above. |

The header shows the breakpoint the window is in, so the responsive demos can be read against it while resizing.

## What only a browser can show

`playground:verify` reads files off disk, so it covers server rendering and the directive's first write, never its update path. The **Updates** section exists for that: **Switch palette** replaces the classes and variables, and the amber palette has no `md` padding, so `--p-md` and its class must disappear. The lists under the card are read from the element itself, so stale output would show up there.

## Known SSR difference

In the **Scope relationships and composition** demo, the pre-rendered HTML has the component's own values winning the shared `c` and `bg` keys, and its classes are listed twice. Vue's SSR compiler merges a component's own directive output after the attributes its parent passed down, and `getSSRProps` gets no vnode to look at the parent's binding. On the client the directive recombines both bindings when it mounts, so the usage site wins from then on. The first paint shows the component's colors until then.

## Checking a renamed directive

A project can register the directive as `v-style`. To see that end to end, set `vUnoStyle: { directiveName: 'style', properties }` in `nuxt.config.ts`, pass the same `directiveName` to the ESLint rule, rename the directives in `app/` to `v-style`, and run `pnpm playground:verify`: the generated classes and variables are identical. The module option is unit-tested in `test/nuxt.test.ts`; a second full build in CI would re-verify Nuxt rather than this package.

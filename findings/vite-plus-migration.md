# Vite+ migration findings

What moving this repository to Vite+ taught, written for migrating other projects. The migration
itself is planned and logged in [`docs/vite-plus-migration-plan.md`](../docs/vite-plus-migration-plan.md);
this file keeps only what transfers.

**Context.** `vue-uno-style`: a small TypeScript library (a Vue directive, a UnoCSS preset, an
ESLint plugin, a Nuxt module), about 50 linted files, 467 unit tests (473 by the end), pnpm 12,
TypeScript 7, a Nuxt playground as a separate pnpm project. Before: ESLint 10 with the Babel parser,
`tsc`, Vitest 5.1.2, tsdown 0.23.9, tsx, a `.githooks/pre-push` hook installed by hand. After:
`vite-plus` 1.11.1, which pins Oxlint 1.98.0, Oxfmt 0.83.0, Vitest 5.1.2, tsdown 0.23.10 and tsrs
7.1.0-rc.5. Done on 2026-12-19 and merged as #48, with a follow-up for Vue type checking in #49.

**Evidence labels.** *Observed*: seen in this repository, by a command run here.
*Docs*: stated by the Vite+ docs shipped in the `vite-plus` npm package (`docs/guide/*.md`).
*Inferred*: a conclusion from the two, not tested directly.

---

## Pilot outcome

The pilot's purpose was to learn Vite+ on a small repository before migrating larger ones. Its
result, as of 2026-12-19:

**What moved.** *Observed.* Lint, type check, tests, build, the scripts runner and the Git hooks run
on Vite+ (`vp check`, `vp test`, `vp pack`, `vpx`, `vp staged`), configured in one `vite.config.ts`
instead of three config files and a hand-installed hook, with 15 direct devDependencies instead of
21. CI installs through `setup-vp`. The Nuxt playground builds on Vite+, and a plain Vite app joined
as the first workspace member, checked by a cached `vp run` task graph.

**What did not move, and will not soon.** *Observed.* Everything that reads a Vue template or a
`.vue` file's types: the shipped ESLint rule and the playground's template lint stay on ESLint
(L2, N3), and `.vue` type checking stays on `vue-tsc`, which needs TypeScript 6 next to tsrs on
TypeScript 7 (N5, V4). A Vue project on Vite+ is a hybrid: Oxlint and tsrs for `.ts`, ESLint and
`vue-tsc` for `.vue`.

**Speed.** *Observed.* Lint plus type check fell from about 3.3 s to 0.5 s, which is what a
developer feels in hooks. Tests and builds did not change, and CI did not get faster: on `main`
the same seven jobs took 156 s before and 155 s after, and the wall time stayed at about a minute
(Measurements). *Inferred:* on a small code base the case for Vite+ is one toolchain and one
config, not speed; the speed case has to be measured on a large one.

**What it cost.** *Observed.* The output of `vp migrate` needed fixing in ten places (M1 to M10),
most of them silent: a disabled rule, a dropped option, a rewritten script; in the Nuxt app it also
deleted the ESLint setup that held the template rule (N1). Three traps cost a round of debugging
each: hooks that Vite+ would not install over `core.hooksPath` (H1), parallel `dependsOn` entries
racing on `dist/` (V3), and a root type check that needs the package built first (V6). Vite+ ships a
minor about every week, and minors break (R1).

**What it found that the old setup missed.** *Observed.* tsrs checks files that `tsc -b` skips,
and found a missing `@types/node` in the playground (N6). Declaring the directive for type
checkers, which the TypeScript 7.1 content mapper trial forced (V7), exposed a gap in the
package's own types and a runtime bug, both fixed in #49.

**For the larger migrations.** *Inferred from the above:*
- 🟢 Ready: a TypeScript library or a Vite app without `.vue` files; Nuxt as a build host; CI on
  `setup-vp`; hooks through `vp config` and `vp staged`.
- 🔴 Not ready: replacing ESLint or `vue-tsc` for Vue templates (R3, V7); a toolchain that can sit
  on one version for months (R1).
- Not tested here: Prettier or Husky migrations, a monorepo with several published packages,
  remote caching, and lint and type-check time on a large code base (Not covered yet). Measure
  the last one first: it decides whether the hybrid is worth its cost.

---

## Summary for the next migration

1. Run `vp migrate` on a scratch copy first and treat its output as a draft (M1 to M10).
2. After migrating, check that the lint gate can still fail: plant an unused variable, a `switch`
   fallthrough, a type error and an unused disable comment, and expect a non-zero exit (L1).
3. Oxlint does not lint Vue templates. Any ESLint rule that needs `vue-eslint-parser` must stay on
   ESLint (L2).
4. Exclude nested projects (apps, playgrounds, examples) in `lint.ignorePatterns`, or `vp check`
   type-checks them with the wrong setup (L6).
5. Before enabling Vite+ hooks, unset any non-Husky `core.hooksPath` in every clone (H1).
6. Expect the speed gain in lint and type check, not in tests or builds (S1).
7. Pin `vite-plus` and `setup-vp` exactly and treat every Vite+ minor as possibly breaking; minors
   ship about weekly (R1).
8. Plan to keep ESLint for Vue templates for months, not weeks (R3). In a Vue or Nuxt app,
   `vp migrate` deletes ESLint even when it holds template rules; restore it for `.vue` (N1, N3).
9. Nuxt runs on Vite+ without changes; its type check needs `nuxt prepare` and a
   `tsconfig.json` that references `.nuxt/` (N2, N5).
10. Type-check `.vue` files with `vue-tsc` on TypeScript 6, next to tsrs on TypeScript 7 (V4).
11. In `run.tasks`, two `dependsOn` entries run in parallel: chain tasks that share files (V3).
12. When a workspace member imports the root package, root `vp check` needs its `dist/` types:
    build before checking, in CI and in hooks (V6).
13. TypeScript 7.1 content mappers can replace `vue-tsc` (same errors, about 5x faster here),
    but the Vue mapper is alpha in December 2026; declare globally registered directives (V7).

---

## `vp migrate`

**M1. It fails when the ESLint config imports TypeScript through extensionless paths.** *Observed.*
`@oxlint/migrate` loads `eslint.config.js` with plain Node. This config imported
`./src/eslint.ts`, which imports `./core/properties`, and the run stopped with
`ERR_MODULE_NOT_FOUND`. Run it with a TypeScript loader:
`NODE_OPTIONS="--import tsx" npx --package=vite-plus vp migrate ...`.

**M2. It rewrote a path-based ESLint script wrongly.** *Observed.* The script
`tsx ./node_modules/eslint/bin/eslint.js src test ...` became `vpx ./node_modules/eslint/bin/eslint.js ...`:
still ESLint, while the migration deleted its config. Only `tsx` was rewritten, not the ESLint
call. *Inferred:* script rewriting matches the `eslint` command name, not a path to its binary.
Check every `lint` script by hand.

**M3. It disabled `no-unused-vars` for TypeScript.** *Observed.* The ESLint config turned
`no-undef` and `no-unused-vars` off for `**/*.ts` (needed with the Babel parser). The migration
copied both into a `**/*.ts` override. The Vite+ docs say not to do this: Oxlint aliases
`typescript/no-unused-vars` to the core rule, so the override turns off unused-variable checks for
all TypeScript. Oxlint parses TypeScript itself, so type-only uses count; keep the rule on and
delete the override line.

**M4. It added a `*.vue` module shim to a library with no `.vue` files.** *Observed.*
`src/env.d.ts` with `declare module '*.vue'`, inside the directory that gets built. Delete it in
projects that do not import `.vue` files from TypeScript. In a Vue app, keep it: it is what lets
tsrs, which cannot read `.vue` files, type-check the `.ts` files that import them (V4).

**M5. It dropped `reportUnusedDisableDirectives`.** *Observed.* ESLint's
`linterOptions.reportUnusedDisableDirectives: 'error'` was not carried over and nothing said so.
The Oxlint 1.98 equivalent is `lint.options.reportUnusedDisableDirectives: 'error'` (from Oxlint's
`configuration_schema.json`); with it, a stale `// oxlint-disable-next-line` is an error.

**M6. It writes `correctness: 'warn'`.** *Observed.* It lists every converted rule explicitly as
`'error'`, so those still fail the build, but the rest of Oxlint's `correctness` category only
warns, and warnings exit 0. *Docs:* this is Oxlint's default. Run lint with `--deny-warnings` (or
set the category to `'error'`).

**M7. Three rules were skipped as unsupported.** *Observed.* `comma-dangle` (stylistic; a formatter
job now), `no-dupe-args` and `no-octal` (strict mode covers both). It prints the list; read it.

**M8. It leaves `tsdown.config.ts` and `vitest.config.ts` in place.** *Observed.* It rewrites their
imports (`vite-plus/pack`, `vite-plus`) and wires the tsdown config in as `pack: tsdownConfig`,
and prints a note to merge by hand. Moving both into `vite.config.ts` is manual.

**M9. It strips JS plugins it cannot resolve.** *Observed.* The ESLint config loaded the package's
own plugin from source; the migration removed it from `lint.jsPlugins` with a warning, since no
installed package matched.

**M10. It changes files outside lint.** *Observed.* A pnpm `catalog` with `vite-plus`, an override
`vite@*: 'catalog:'` pointing every `vite` to `@voidzero-dev/vite-plus-core`, `group:vitePlus` in
`renovate.json`, `.vitest/` in `.gitignore`, and test imports from `vitest` rewritten to
`vite-plus/test` (19 files, imports only). It also starts a formatting pass at the end. Here that
pass failed (the `tsx` loader from M1 had just been uninstalled), so nothing was reformatted.
*Inferred:* where it succeeds, the migration diff also contains a full reformat; decide on Oxfmt
(F1) before migrating, or commit the reformat separately.

**M11. It left the nested project alone.** *Observed.* The playground has its own
`pnpm-workspace.yaml` and lockfile and is not a member of the root workspace; nothing in it changed.
*Docs:* in a real monorepo, the migration also removes ESLint configs and dependencies across all
workspace members, and must run from the workspace root.

What worked: the rule conversion itself (62 rules, severities kept), the dependency removal
(`@eslint/js`, `tsdown`, `tsx`, `vitest`), and keeping `eslint` and `vue-eslint-parser`, which the
package's own tests import.

---

## Lint (Oxlint)

**L1. Prove the gate fails.** *Observed.* After the migration, a planted file with an unused
variable, a `switch` fallthrough, a type error and an unused disable comment produced six errors
and exit 1 under `vp lint --deny-warnings`. Without `--deny-warnings`, anything reported only as a
warning would pass (M6).

**L2. Oxlint cannot run ESLint rules that need the Vue template.** *Observed.* An ESLint rule loaded
as an Oxlint JS plugin on a `.vue` file receives only the `<script>` block, and
`context.sourceCode.parserServices` is an empty object, so `defineTemplateBodyVisitor` from
`vue-eslint-parser` is missing. A rule that returns early in that case (like this package's) runs
and reports nothing, with no warning. Upstream: "Custom file formats and parsers (e.g. Svelte, Vue,
Angular) are not supported"
([oxc discussion #20245](https://github.com/oxc-project/oxc/discussions/20245)); template linting
is planned in [oxc issue #30721](https://github.com/oxc-project/oxc/issues/30721), open as of
2026-12-19. For projects using `eslint-plugin-vue` template rules: keep ESLint for `.vue`
templates next to Oxlint.

**L3. Type-aware rules work on TypeScript 7.** *Observed.* `typescript-eslint` does not support
TypeScript 7; Oxlint's type-aware rules (`lint.options.typeAware`) do. On this code base they
reported four warnings and no bug:

| Rule | Finding | Verdict |
|---|---|---|
| `unicorn/no-useless-fallback-in-spread` | `...(x ?? {})` | Correct; fixed |
| `typescript/no-base-to-string` | `String(value ?? '')` on `unknown` | Intended; disabled on the line |
| `typescript/no-implied-eval` | `new Function(...)` in a test | Intended; disabled on the line |

The value is preventive, for example `typescript/no-floating-promises` on async code.

**L4. Disable comments.** *Observed.* `// oxlint-disable-next-line typescript/no-base-to-string`
works; with `reportUnusedDisableDirectives` on, a disable comment that suppresses nothing is an
error.

**L5. Some ESLint autofixes do not exist in Oxlint.** *Observed.* `no-extra-boolean-cast` is
reported but `vp lint --fix` does not fix it; ESLint's rule is autofixable. `no-debugger` has no
safe fix either. A pre-commit hook with `--fix` therefore blocks on these instead of fixing them.

**L6. `vp lint` and `vp check` with no paths cover the whole working directory.** *Observed.* With
type checking on, `vp check` failed on the Nuxt playground (Nuxt auto-imports, a `link:`
dependency). `lint.ignorePatterns: ['playground/**']` fixed it; it also excludes the directory from
type checking.

**L7. Nothing to configure for TypeScript parsing.** *Observed.* The Babel parser and its three
packages went away; `no-undef` stays off for `**/*.ts` only, since TypeScript reports undefined
names itself.

---

## Type checking (tsrs)

**T1. tsrs matched `tsc` exactly on a planted set.** *Observed.* 13 type errors of 12 kinds across
`src`, `test` and `scripts`: TS2307, TS2322, TS7006, TS18048, TS2552, TS2345, TS4114, TS2561,
TS6133 (local and parameter), TS2355. `tsc --noEmit` (TypeScript 7) and
`vp check --no-fmt --no-lint` (tsrs 7.1.0-rc.5) reported the same codes at the same file, line and
column. tsrs took 0.45 to 0.6 s against 0.7 to 0.9 s for `tsc`, three runs each.

**T2. One command for lint and types.** *Observed.* With `lint.options.typeAware` and `typeCheck`
on, `vp lint` and `vp check` type-check too: `vp check --deny-warnings` ran lint and types over 49
files in about 0.5 s. `vp check --no-lint` (with formatting off) is a type check alone.

**T3. Caveat.** *Inferred.* 13 errors is a small sample and tsrs is a release candidate. This
repository dropped `tsc` from CI and hooks on that evidence; a larger project should compare both
on its own code for a while before doing the same.

---

## Tests, build and scripts

**B1. `vp pack` reproduced the tsdown build byte for byte.** *Observed.* The tsdown config moved
into `pack` unchanged; `dist/` matched the old build (bundled tsdown 0.23.10 against 0.23.9).
tsdown's `publint` and `attw` options still work; keep `publint` and `@arethetypeswrong/core` as
dependencies, tsdown loads them.

**B2. `vp test` is the same Vitest.** *Observed.* Same version (5.1.2), same 467 tests, similar
time. *Docs:* `vp test` runs once by default; watch mode is `vp test watch`.

**B3. `vpx` replaces `tsx` for scripts.** *Observed.* Scripts that import TypeScript through
extensionless paths ran unchanged under `vpx`.

**B4. Node versions.** *Observed.* `vite-plus` declares `^22.18.0 || ^24.11.0 || >=26.0.0`, yet
`vp test` passed on Node 24.0.0, and pnpm does not enforce `engines`. A CI matrix with an older
24.x kept working.

---

## Formatting (Oxfmt)

**F1. Adopting Oxfmt in a code base without a formatter rewrites most of it.** *Observed.* With
default options, all 49 files in `src`, `test` and `scripts` would change. Even with
`semi: false`, `singleQuote: true`, `trailingComma: 'none'` and `printWidth: 110`, 20 of 23 files
in `src` changed (about 1,400 diff lines): Oxfmt is Prettier-compatible and does not keep
`}` / `else` on separate lines or leading operators in wrapped expressions. This repository set
`check: { fmt: false }`. *Docs:* Oxfmt defaults differ from Prettier's (`printWidth` 100,
`sortPackageJson` true). A project already on Prettier converts with `vp fmt --migrate=prettier`;
not tested here.

---

## Git hooks

**H1. Vite+ never takes over a non-Husky `core.hooksPath`.** *Observed.* In a clone where
`core.hooksPath` was `.githooks` (set by the old `pnpm hooks:install`), `vp config` and
`vp hooks enable` both printed `core.hooksPath is already set to ".githooks", skipping` and exited
0, even after `.githooks/` was deleted. `--replace-husky` did not apply either; it only handles
Husky. So after the migration those clones run no hooks at all, silently. Fix once per clone:
`git config --unset core.hooksPath`, then `pnpm install` (or `vp config`). Tell the team.

**H2. The dispatcher.** *Observed.* `vp config` writes `.vite-hooks/_/` with its own `.gitignore`
(nothing to add to the root one), points `core.hooksPath` at it, and puts `node_modules/.bin` on
`PATH` for hook scripts, so hooks can call `vp` directly. Project hooks are plain `sh -e` scripts in
`.vite-hooks/` (`pre-commit`, `pre-push`) and are committed. `prepare: "vp config"` installs them on
every `pnpm install`. `VP_GIT_HOOKS=0` skips them.

**H3. `vp staged` is lint-staged 17 inside Vite+.** *Observed.* Rules live in the `staged` block of
`vite.config.ts`. On a failing task it reverts to the original state and the commit stops. Test a
hook without committing: `git hook run pre-commit`. *Docs:* it requires Node 22.22.1+ or 24.11.0+
and Git 2.32+. *Observed:* it still ran on Node 24.0.0 here, in one simple case.

**H4. A script named like a built-in adds noise.** *Observed.* With a `check` script in
`package.json`, every direct `vp check` prints
``note: You are running `vp check` as a Vite+ built-in command. If you meant to run the check npm script, use `vpr check` instead.``
Hooks here call `pnpm check` to keep one definition of the flags and avoid the note.

---

## Nuxt app (the playground)

The playground is a Nuxt 4.7.1 app, its own pnpm project, with an ESLint config that runs the
package's template rule through the package export.

**N1. `vp migrate` removed the template rule with ESLint.** *Observed.* It deleted `eslint` and
`eslint.config.js`, stripped the `vue-uno-style` plugin and its options from the converted config
with only a warning, and rewrote `lint` to `vp lint . --ignore-pattern fixtures/`. ESLint was there
only for a Vue template rule, which Oxlint cannot run (L2). Here a script that lints a failing
fixture through the ESLint API would have caught the loss; in a project without one it is silent.
It also kept the now unused Babel packages, added a root `env.d.ts` with a `*.vue` shim (Nuxt
generates its own types), wrote two identical empty `**/*.vue` overrides, and its formatting pass
reordered `package.json` keys and requoted `pnpm-workspace.yaml`.

**N2. Nuxt on Vite+ just works.** *Observed.* Nuxt 4.7.1 already used Vite 8.4.0 (Rolldown); the
`vite@*` override swapped it for `@voidzero-dev/vite-plus-core` 8.4.4001, and Nuxt's banner reads
"Vite 8.4.4 via Vite+ 8.4.4001". `nuxt generate` and the output checks passed under all three
UnoCSS presets (builds of 4.0 to 5.4 s, against 6.0 s once before), and `nuxt dev` served
server-rendered pages within 5 s. `nuxt dev` printed "The css.devSourcemap option is deprecated",
not checked against the old Vite. `vite.config.ts` in a Nuxt project only holds the Vite+ blocks;
Nuxt keeps reading `nuxt.config.ts`.

**N3. The split lint setup.** *Observed, working:* `eslint.config.js` keeps only a `**/*.vue` block
(`vue-eslint-parser`, Babel for `<script setup lang="ts">`, the template rule), run as
`eslint app`; `vite.config.ts` has `lint` with Oxlint's `vue` plugin for everything else; and
`pnpm lint` is `vp lint --deny-warnings && pnpm lint:vue`. A planted `.vue` file with two
directives and a `debugger` statement was caught by ESLint and Oxlint respectively.

**N4. Oxlint does not report unused bindings in `<script setup>`.** *Observed:* an unused `const`
in a `.vue` `<script setup>` was not reported, while the same in a `.ts` file was. *Inferred:*
Oxlint cannot see the template, so it cannot tell whether the template uses a binding. In Vue
projects keep `no-unused-vars` for `.vue` on the ESLint side (with `eslint-plugin-vue`).

**N5. Type-checking a Nuxt app.** *Observed:*
- Without a `tsconfig.json`, `vp lint` with `typeCheck` failed on `defineNuxtConfig` (TS2304). The
  standard Nuxt 4 `tsconfig.json` (`"files": []` and references to `.nuxt/tsconfig.app.json`,
  `server`, `shared` and `node`) fixed it.
- `.nuxt/` must exist first: `postinstall: "nuxt prepare"`. pnpm skips `postinstall` when the
  install is already up to date, so run `nuxt prepare` by hand once after adding it.
- A type error in a `.ts` file was reported, one in a `.vue` `<script setup>` was not: `.vue` files
  are not type-checked yet ([oxc#30721](https://github.com/oxc-project/oxc/issues/30721) phase 1).
  Keep `nuxt typecheck` (vue-tsc) where `.vue` type checking matters.
- So the playground runs both: `vp lint` (tsrs, TypeScript 7) in `pnpm lint`, and `nuxt typecheck`
  (vue-tsc on TypeScript `~6.0.3`) in `pnpm typecheck`, which `verify` and CI run. The second came
  from `main` (#49) and merged without changes to the Vite+ setup; the `tsconfig.json` both need is
  the same file. One Renovate rule keeps `typescript` below 7 in both playgrounds.

**N6. tsrs checks files that `tsc -b` skips.** *Observed.* `uno.config.ts` belongs to none of
Nuxt's generated projects. `tsc -b` does not check it at all (a planted error in a root `.ts` file
passed); tsrs checks every file it lints, with default settings for such files, and reported
TS2591 for `node:process`. The fix: `@types/node` (missing from the playground, a real gap) and
`/// <reference types="node" />` in the file. Expect a first run in a large app to surface errors
in files `tsc` never looked at.

---

## Plain Vite app and workspace (`playground-vite`)

A second playground: the README's "Vue and UnoCSS without Nuxt" setup as a Vue app, a member of
the repository's pnpm workspace that depends on the package through `workspace:*`.

**V1. `vp create` inside an existing project.** *Observed.*
`vp create vite:application --directory playground-vite --no-interactive -- --template vue-ts`
scaffolded the app with `create-vite` and added `packages: [playground-vite]` to the root
`pnpm-workspace.yaml`, turning a single package into a workspace without asking. The app's
`vite.config.ts` imports `defineConfig` and `lazyPlugins` from `vite-plus`, its scripts use
`vp dev`, `vp build` and `vp preview`, and its `vite` dependency points at the catalog.

**V2. One config file for Vite, Vitest and tasks.** *Observed.* The app's `vite.config.ts` holds
its plugins (`@vitejs/plugin-vue`, `unocss/vite`), a `test` block (jsdom) and `run.tasks`. Its lint
and type-check settings come from the root config, as the Vite+ docs recommend; an `overrides`
entry for `playground-vite/**` adds Oxlint's `vue` plugin and browser globals. Root `vp check`
then lint- and type-checks the member too (58 files instead of 49).

**V3. Task graph and cache.** *Observed:*
- `vp run playground-vite#verify` ran the package's `build` script, the app's tests, `vue-tsc`, the
  app build and a CSS check, in dependency order, across the two packages.
- Two entries in one `dependsOn` run **in parallel**. With
  `dependsOn: ['vue-uno-style#build', 'test']`, the tests loaded the package while `vp pack`
  (`clean: true`) was emptying `dist/`; they failed, and `vp run` then killed the build
  (exit 137). Two earlier runs had passed by luck. Chain instead: `test` depends on the build,
  `verify` on `test`.
- Tasks in `run.tasks` are cached; `package.json` scripts are not (`⊘ cache disabled`). With
  nothing changed, the build and the CSS check replayed from the cache. A task name cannot also be
  a script name, so `test` moved from `package.json` into `run.tasks`.
- A cache miss names its cause, for example
  `○ cache miss: 'playground-vite/vue-uno-style.properties.ts' modified` and
  `'index-CYkuGtt3.css' removed from 'playground-vite/dist/assets'`. Each step of an `&&` chain is
  cached on its own.

**V4. Type-checking `.vue` needs `vue-tsc` on TypeScript 6.** *Observed:*
- The `vue-ts` template pins `typescript ~6.0.3` and `vue-tsc`. vue-tsc's `@volar/typescript`
  declares `typescript <7`. Once `vue-tsc` was in the workspace, pnpm attached it as an optional
  peer of `@voidzero-dev/vite-plus-core` at the root too, and `pnpm install` warns of an unmet
  `typescript <7` peer there (the root is on 7.1.2). It does not fail the install.
- A type error in a `.vue` `<script setup>`: `vue-tsc -b` reported it, tsrs did not (L3, N5).
- tsrs could not resolve `import App from './App.vue'` without the `declare module '*.vue'` shim,
  and could not resolve it from a test file outside the tsconfig's `include`.
- So a Vue workspace runs two TypeScript versions: 7 for tsrs and the rest, 6 for `vue-tsc`. A
  Renovate rule keeps the app's `typescript` below 7.

**V5. Vite 8 writes media queries in range syntax.** *Observed.* The built CSS has
`@media (width>=1024px)` where UnoCSS generated `(min-width: 1024px)`: Vite 8's CSS minifier
rewrites it. Range syntax needs Safari 16.4 or newer; an app that supports older browsers should
check its CSS build target. This is Vite 8, not Vite+ specifically.

**V6. Root `vp check` needs the package built first.** *Observed.* The member imports
`vue-uno-style`, whose `exports` point its types at `dist/`. Locally `dist/` existed and
`pnpm check` passed; in CI the `build` job ran `pnpm check` before `pnpm build` and failed with five
`TS2307: Cannot find module 'vue-uno-style'`. `rm -rf dist && pnpm check` reproduces it. Fix: build
before `check` in CI and in the release workflow, and in the pre-push hook build when `dist/` is
missing. A stale `dist/` still type-checks the app against old types; CI always builds fresh.

**V7. TypeScript 7.1 content mapper instead of `vue-tsc`.** *Observed on 2026-12-19, in a scratch
copy of the app, not committed.* TypeScript 7.1.2 (the first stable 7.1) reads a `contentMappers`
field in tsconfig; `@vue/content-mapper` (4.0.0-alpha.15, Vue Language Tools v4, peer
`typescript >=7.1`) maps `.vue` files for it. Setup: `typescript@7.1.2`, the mapper, and in
`tsconfig.app.json`
`"contentMappers": [{ "package": "@vue/content-mapper", "include": ["src/**/*", "test/**/*"] }]`;
check with `tsc -b --runExternalCode` (without the flag: `TS18068`). Results:
- Four planted errors (script type, unknown template variable, misspelled property, wrong
  directive value): the same four codes at the same positions as `vue-tsc -b`.
- Cold run 0.34-0.41 s against 1.78-1.89 s for `vue-tsc -b` on TypeScript 6, about 5x, on a
  6-file app (3 runs each, 4 cores).
- The mapper always reports an unknown directive. `vue-tsc` 3 with default options did not, even a
  misspelled `v-uno-stile`. The directive registered with `app.directive()` needs a
  `GlobalDirectives` declaration (`declare module 'vue'`), or every `v-uno-style` is `TS2339`.
- Once declared, both checkers found a type gap in the package: `VUnoStyleValue` has no scalar, so
  the README's `v-uno-style:p="'1rem'"` is `TS2322` although it works at runtime. Fixed in #49,
  which also has the Nuxt module declare the directive; `playground-vite` declares it in
  `src/vue-uno-style.d.ts`, the README's snippet. A separate file: `env.d.ts` holds the
  `declare module '*.vue'` shim, which must stay in a global script, and the declaration needs an
  `import`, which makes a file a module.
- The mapper is alpha and runs external code from npm during the type check, and the stable Vue
  tooling (`vue-tsc` 3.4.3, `@volar/typescript` peer `typescript <7`) still needs TypeScript 6. The
  app keeps `vue-tsc` until the mapper is stable.

---

## CI (`voidzero-dev/setup-vp`)

**C1. One step replaces three.** *Observed.* `voidzero-dev/setup-vp@v1.23.1` with `node-version`
and `cache: true` replaced `pnpm/action-setup`, `actions/setup-node` and
`pnpm install --frozen-lockfile` in four jobs. It installs Vite+, the requested Node, and the
pnpm from `packageManager`, then runs `vp install`; later `pnpm ...` steps work unchanged through
its shims. *Docs:* pin an exact version: "The `v1` tag no longer receives updates". `vp migrate`
pins the release its Vite+ version knows (`v1.23.1` for 1.11.1).

**C2. Timing: a small gain at best.** *Observed,* one run each on PR #48, same code:

| Job | Before | With setup-vp |
|---|---|---|
| build | 21 s | 16 s |
| verify | 27 s | 21 s |
| playground-presets (mini) | 25 s | 19 s |
| playground-presets (wind4) | 20 s | 21 s |
| test (26) | 22 s | 20 s |
| test (24) | 17 s | 20 s |
| test (24.0.0) | 24 s | 18 s |
| Sum | 156 s | 135 s |

Setup took 6 to 9 s against 9 to 11 s for the three old steps. *Inferred:* single runs on shared
runners are noisy; read this as "no slower".

**C3. The installer is fetched at run time.** *Observed.* The action downloads
`https://raw.githubusercontent.com/voidzero-dev/vite-plus/v1.11.1/packages/cli/install.sh` with
`curl` and runs it, then downloads Node through `vp env use`. Self-hosted runners behind an
allowlist need `raw.githubusercontent.com`, the npm registry and the Node download host.

**C4. Old Node versions get a separate runtime.** *Observed.* For `node-version: 24.0.0` the log
says "Requested Node.js 24.0.0 does not support this Vite+ release; using a separate installation
runtime", and tests then run on 24.0.0 and pass. `vp install` warns that six packages want
`^22.22.2 || ^24.15.0 || >=26.0.0` (`@voidzero-dev/vite-plus-core` among them), without failing.

**C5. Not tried yet.** `cache-toolchain` (needs exact Vite+ and Node versions), Vite Task caching
across runs (experimental), and the publish workflow: `release.yml` still uses `setup-node` with
`registry-url` for npm trusted publishing, which a pull request cannot exercise.

---

## Measurements

One run each, 4 CPUs, Node 22.23.5, warm caches; differences under about half a second are noise.

| | Before | After |
|---|---|---|
| Lint | 2.41 s (ESLint through `tsx`) | 0.73 s (`vp lint`, with type-aware rules and type check) |
| Type check | 0.90 s (`tsc`) | 0.45 to 0.6 s (tsrs), or inside the lint run |
| Lint and type check, one command | n/a | about 0.5 s (`vp check`) |
| Build | 1.78 s | 2.10 s, identical output |
| Unit tests | 3.06 s | 3.1 to 3.95 s, same Vitest |
| Direct devDependencies | 21 | 15 |
| CI on `main`, sum of jobs | 156 s, 7 jobs (`100a33a`) | 174 s, 8 jobs; 155 s without the new `playground-vite` job (`45d69b6`) |
| CI on `main`, wall time | 63 s | 64 s |

**S1.** *Inferred.* On a small code base the only real gain is lint plus type check (about 3.3 s to
0.5 s), felt in hooks. Tests and builds use the same engines underneath.

---

## Roadmap: what to prepare for

Checked on 2026-12-19 against the `vite-plus` releases, its `rfcs/` folder, Oxc issues and npm.
VoidZero's blog and viteplus.dev were not reachable from the environment used, so announcements
made only there are missing.

**R1. Weekly minors, and minors break things.** *Observed:* 1.0.0 shipped on 2026-09-28; 1.11.1 is
the 14th release since, with a minor about every 6 to 11 days
([npm](https://www.npmjs.com/package/vite-plus?activeTab=versions)). 1.9.0 had a breaking section:
fewer environment variables reach cached tasks, `tsgo` declaration builds need TypeScript 7.1+,
Rolldown 1.3 removed parallel plugins and made module namespace objects non-extensible
([release](https://github.com/voidzero-dev/vite-plus/releases/tag/v1.9.0)). There is no public
roadmap issue or milestone; the RFC statuses lag behind what shipped. Prepare: exact pins (a pnpm
catalog), Renovate's `group:vitePlus` with a release-age delay, read each release's breaking
section, and upgrade with `vp migrate`, which moves `vite-plus`, the core alias and the Vitest pin
together.

**R2. Config is read statically now.** *Observed in release notes:* since 1.10.0, `vp check`,
`vp pack`, `vp run` and `vp staged` read their settings without running Vite plugin hooks, and
since 1.11.1 `vp check`, `vp fmt` and `vp lint` read literal `lint` and `fmt` blocks without running
`vite.config.ts` ([1.10.0](https://github.com/voidzero-dev/vite-plus/releases/tag/v1.10.0),
[1.11.1](https://github.com/voidzero-dev/vite-plus/releases/tag/v1.11.1)). Prepare: keep `lint`,
`fmt` and `staged` as literal objects; do not build them from plugins or computed code.

**R3. Vue template linting is not close.** *Observed:*
[oxc#30721](https://github.com/oxc-project/oxc/issues/30721) is in progress with no date. Phase 1
lets type-aware rules and type checks see `.vue` files through content mappers, behind a flag that
Oxlint 1.98 does not have yet; phase 2 would run `eslint-plugin-vue` rules, and on 2026-12-09 the
assignee wrote that "whether this direction will be approved by the maintainers is still unclear".
Prepare: a split setup in Vue projects, ESLint with `eslint-plugin-vue` for templates and Oxlint
for the rest.

**R4. tsrs is now stable.** *Observed:* `tsrs` 7.1.0 reached npm `latest` on 2026-12-18, after
Vite+ 1.11.1 (which bundles 7.1.0-rc.5) ([npm](https://www.npmjs.com/package/tsrs)). *Inferred:*
the next Vite+ release likely bundles it, which weakens T3's release-candidate caveat; still
compare with `tsc` on a large code base first.

**R5. Experimental pieces.** *Observed:* remote caching for `vp run` (CI only, "sharing with
developer machines is not supported yet"), GitHub Actions caching of Vite Task results, and
declarations generated by tsrs without `typescript` in `vp pack`
([1.9.0](https://github.com/voidzero-dev/vite-plus/releases/tag/v1.9.0)). Prepare: do not build CI
speed plans on them yet.

**R6. Registry mirrors in project `.npmrc`.** *Observed in release notes:* 1.11.1, a security
release, says "If you set a registry mirror only in a project's `.npmrc`, move it to `~/.npmrc` or
set `NPM_CONFIG_REGISTRY`." Prepare: projects behind a private registry check this before
upgrading.

**R7. Node floor.** *Observed:* `vite-plus` declares `^22.18.0 || ^24.11.0 || >=26.0.0`, its core
and `jsdom` 31.3 want `^24.15.0` (C4). Prepare: move development and CI to Node 24.15+ or 26.

**R8. Licence and cost.** *Observed:* MIT, with no paid tier or commercial-only feature in the
README or release notes; remote caching has a self-hosted reference server
([README](https://github.com/voidzero-dev/vite-plus)). No telemetry is mentioned in the docs
shipped in the npm package, and the word does not occur in its `dist/`.

**R9. Open proposals worth watching.** Nested lint and format configs (Vite+ currently disables
them; [discussions](https://github.com/voidzero-dev/vite-plus/discussions), #2669), which matters
for monorepos that keep per-package lint rules.

---

## Not covered yet

- Vite Task caching across CI runs, `cache-toolchain`, and the publish workflow on `setup-vp`.
- `vp dev` in daily use, and Vitest browser mode.
- Migrating from Prettier and from Husky / lint-staged (this repository had neither).
- A real monorepo: several published packages, workspace `vp pack`, remote caching.
- Scale: lint and type-check time and memory on a large code base; Vitest browser mode.

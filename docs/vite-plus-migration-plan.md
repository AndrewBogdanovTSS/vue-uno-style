# Migrating from ESLint to Vite+: plan

Status as of 2026-12-19: **phases 1, 2, 3 and 5 and the Git hooks are done** on branch
`c/hopeful-brahmagupta-dfo84x` (section 8); phase 4 and the follow-ups in section 5 are open. The
migration doubles as a pilot for larger projects; what transfers is collected in
[`findings/vite-plus-migration.md`](../findings/vite-plus-migration.md). A trial run of `vp migrate`
on a scratch copy of `main` (`fb01ef1`) informed phase 1 and section 7; the numbers in section 7
come from it.

Versions checked: `vite-plus` 1.11.1 (npm `latest`, published 2026-12-18). It pins Oxlint 1.98.0,
Oxfmt 0.83.0, Vitest 5.1.2, tsdown 0.23.10 and tsrs 7.1.0-rc.5. The Vite+ statements below come
from the docs that ship inside that npm package (`docs/guide/*.md`), which match
[viteplus.dev/guide](https://viteplus.dev/guide/).

---

## 1. Two things in this repository are called "ESLint"

| | What | Fate |
|---|---|---|
| **Tooling** | `pnpm lint`: ESLint 10 run through `tsx`, Babel parser for `.ts`, `@eslint/js` recommended, `comma-dangle`, the package's own recommended config | Moves to `vp lint` (Oxlint) |
| **Product** | `vue-uno-style/eslint`: the `no-multiple-v-style` rule, which reads the Vue template AST through `parserServices.defineTemplateBodyVisitor` from `vue-eslint-parser` | **Stays an ESLint plugin.** Oxlint cannot run it yet (below) |

### Why the shipped rule cannot move to Oxlint today

Checked by hand with Oxlint 1.98.0 (the version Vite+ 1.11.1 bundles): a JS plugin rule loaded
through `jsPlugins` and run on a `.vue` file receives only the `<script>` block, and
`context.sourceCode.parserServices` is an empty object. `no-multiple-v-style` returns `{}` when
`defineTemplateBodyVisitor` is missing, so under Oxlint it loads, runs and **reports nothing,
silently**.

This matches upstream:

- Oxlint's JS plugin compatibility tracker: "Custom file formats and parsers (e.g. Svelte, Vue,
  Angular) are not supported" ([oxc discussion #20245](https://github.com/oxc-project/oxc/discussions/20245)).
- Template linting for Vue, Svelte and Astro (`languagePlugins`, JS plugin rules over the framework
  tree) is phase 2 of [oxc issue #30721](https://github.com/oxc-project/oxc/issues/30721), opened
  2026-12-03, open and in progress, with no phase 2 item shipped.

### Consequences

- `eslint` and `vue-eslint-parser` **stay devDependencies**: `test/eslint.test.ts` uses ESLint's
  `Linter`, `scripts/smoke.mjs` uses `ESLint`, and both need `vue-eslint-parser`. ESLint only stops
  being the repository's linter.
- The `eslint` peer dependency, the `./eslint` export and the tsdown `eslint` entry do not change.
- The playground keeps ESLint for its Vue templates (`eslint app`) and `scripts/check-lint.mjs`. That is the real dogfooding of the
  rule: through the package export, a real ESLint and real `.vue` files.
- This reverses the rationale in phase 5 of the extraction plan (`PLAN.md`, removed once the plan
  was done): "a package whose deliverable is an ESLint plugin should be linted by ESLint and
  dogfood its own rule". Less is lost than it reads: the
  root config's dogfooding is already a no-op. `plugin.configs.recommended` matches `**/*.vue`, and
  the root lint scope (`src`, `test`, `scripts`, the config files) holds no `.vue` file.

---

## 2. Current state and target

| Concern | Now | After |
|---|---|---|
| Lint | `tsx ./node_modules/eslint/bin/eslint.js src test scripts ...`, `eslint.config.js` | `vp lint`, `lint` block in `vite.config.ts` |
| Type check | `tsc --noEmit` (TypeScript 7) | Unchanged in phase 1. Optionally `vp check` (phase 3) |
| Tests | `vitest` 5.1.2, `vitest.config.ts`, imports from `vitest` | `vp test`, `test` block, imports from `vite-plus/test` |
| Build | `tsdown` 0.23.7, `tsdown.config.ts` | `vp pack`, `pack` block (bundled tsdown 0.23.10) |
| TS scripts | `tsx scripts/*.ts` | `vpx scripts/*.ts` |
| Format | none | Optional, phase 4 |
| Git hooks | `.githooks/pre-push` via `core.hooksPath`, installed by hand | `.vite-hooks/` (`pre-commit` with `vp staged`, `pre-push`), installed by `vp config` |

Only the first row is what "move off ESLint" strictly needs. Rows 3 to 5 are what "move to Vite+"
means; they are phase 2 and can ship separately.

---

## 3. Rule mapping

The current `eslint.config.js`, rule by rule:

| ESLint | Oxlint / Vite+ | Note |
|---|---|---|
| `ignores: ['dist/**', 'node_modules/**']` | `lint.ignorePatterns: ['dist/**', 'playground/**']` | `vp lint` with no paths lints the whole working directory. The playground has its own lint and its own dependencies, so ignore it (or keep explicit paths in the script) |
| `linterOptions.reportUnusedDisableDirectives: 'error'` | Oxlint's unused-directive reporting | The trial migration dropped it silently. **Verify** the config key or CLI flag in Oxlint 1.98 and add it back |
| `js.configs.recommended` | `categories: { correctness: 'error' }` plus the rules `vp migrate` adds | **Trap:** Oxlint's `correctness` category defaults to **warnings, exit code 0**, and several recommended rules sit outside it (`no-fallthrough`, `no-prototype-builtins`, nursery `no-undef`). Review the skipped-rules list `vp migrate` prints. In the trial it wrote `correctness: 'warn'` but listed all 62 converted rules explicitly as `'error'`, `no-fallthrough` and `no-prototype-builtins` included, so the gate holds; extra `correctness` rules beyond the recommended set stay warnings |
| `comma-dangle: ['error', 'never']` | No lint rule expected | A stylistic rule; the trial run skipped it as unsupported, with `no-dupe-args` and `no-octal` (both superseded by strict mode). Either Oxfmt `trailingComma: 'none'` (phase 4) or drop it |
| `.ts`: Babel parser, `no-undef` and `no-unused-vars` off | Keep `no-undef: 'off'` for `**/*.ts`; **delete** the `no-unused-vars: 'off'` override | The trial run copied both into a `**/*.ts` override. Oxlint parses TypeScript itself, so the reason for turning `no-unused-vars` off is gone, and the Vite+ docs warn that turning the core rule off in a TS override also turns off `typescript/no-unused-vars` |
| `...plugin.configs.recommended` | Dropped | A no-op at the root (section 1) |
| `.vue`: `vue-eslint-parser` | Dropped | No `.vue` files in scope |

New capability: `lint.options.typeAware: true` enables type-aware rules through `tsrs-lint`. The
comment in `eslint.config.js` explains that `typescript-eslint` was not an option because it does
not support TypeScript 7; this path does.

---

## 4. Phases

### Phase 0: prerequisites and baseline

1. **Node versions.** `vite-plus` declares `node: ^22.18.0 || ^24.11.0 || >=26.0.0`. The CI `test`
   job runs Node `24.0.0`. Vitest 5.1.2, already in the repository, declares the same range per
   the Vite+ docs, yet the `test (24.0.0)` job passed on `main` (run 50500794336), so pnpm does not
   enforce engines there. Decide: move the matrix entry to `24.11.0`, or keep it and confirm
   `vp test` starts there. The package's own `engines` is a consumer contract and does not need to change.
2. **Baseline.** Record `pnpm lint` (clean today) and
   `npx eslint --print-config src/index.ts` and `--print-config scripts/smoke.mjs`, to compare the
   effective rule set after migration.
3. A branch per phase; phase 1 is one PR.

### Phase 1: lint (the migration proper)

1. Run the migration without the optional extras. **It needs the `tsx` loader**: `@oxlint/migrate`
   loads `eslint.config.js` with plain Node, which cannot resolve the extensionless imports in
   `src/eslint.ts` (`./core/properties`), and the plain command fails with `ERR_MODULE_NOT_FOUND`
   (seen in the trial; that is also why `pnpm lint` runs ESLint through `tsx` today):

   ```bash
   NODE_OPTIONS="--import tsx" npx --package=vite-plus vp migrate --no-interactive --no-hooks --no-agent --no-editor
   ```

   It converts `eslint.config.js` with `@oxlint/migrate` into the `lint` block, with `typeAware`
   and `typeCheck` on, and also performs most of phase 2 (Vitest, tsdown, tsx). In the trial it
   changed 27 files. To keep phase 1 small, either revert the phase 2 parts of the diff or accept
   them and review per area.
2. **Fix what the trial run got wrong:**
   - The `lint` script became `vpx ./node_modules/eslint/bin/eslint.js ...`: still ESLint, with
     its config deleted. Set it to `vp lint src test scripts vite.config.ts` (or `vp lint` with
     `playground/**` in `ignorePatterns`).
   - The `**/*.ts` override turns `no-unused-vars` off (section 3); delete that line.
   - It added `src/env.d.ts`, a `declare module '*.vue'` shim for apps. The package has no `.vue`
     files, and `src/` is what gets built; delete it.
   - `reportUnusedDisableDirectives` was dropped (section 3).
3. **Check what the product needs survived.** In the trial `eslint` and `vue-eslint-parser`
   stayed (only `@eslint/js` went), and the `eslint` peer dependency was untouched. Re-check on
   the real run: `test/eslint.test.ts` and `smoke.mjs` import both.
4. **Check the playground was not touched.** The root `pnpm-workspace.yaml` has no `packages`, so
   `playground/` is a separate pnpm project; the trial left it alone. Confirm in the diff.
5. **Review the other edits it makes:** a `catalog` with `vite-plus` and a `vite@*` override to
   `@voidzero-dev/vite-plus-core` in `pnpm-workspace.yaml`, `group:vitePlus` in `renovate.json`,
   `.vitest/` in `.gitignore`. All expected; the `vite` override matters only if something in the
   root depends on `vite`.
6. Remove the packages only the old config used: `@babel/eslint-parser`, `@babel/core`,
   `@babel/plugin-syntax-typescript` (the trial kept them; nothing else in the root imports them).
7. Decide on the four type-aware warnings the trial run reported (section 7).

**Done when:** `pnpm lint` (now `vp lint`) passes; a deliberate violation (an unused variable, a
`switch` fallthrough) **fails** it with a non-zero exit code, proving rules report as errors;
`pnpm test:unit`, `pnpm smoke` and `pnpm playground:verify` still pass, proving the shipped rule
is untouched.

### Phase 2: the rest of the toolchain (optional)

1. **Tests.** Rewrite `from 'vitest'` to `from 'vite-plus/test'` in the 19 test files. Move
   `vitest.config.ts` into the `test` block. Scripts: `test:unit` to `vp test`, `test:watch` to
   `vp test watch` (`vp test` does not watch by default). Enable the
   `vite-plus/prefer-vite-plus-imports` rule so leftover `vitest` imports are reported. Remove
   `vitest` unless a dependency needs it as a peer (none does today: `@nuxt/test-utils` is not
   declared).
   The trial run rewrote the imports in all 19 files and turned the scripts into `vp test run` and
   `vp test`, but left `vitest.config.ts` in place with `defineConfig` from `vite-plus`. 467 tests
   passed.
2. **Build.** The trial run left `tsdown.config.ts` in place (importing `defineConfig` from
   `vite-plus/pack`) and wired it in as `pack: tsdownConfig`; `dist/` came out byte-identical to the
   tsdown build, publint and attw clean. Move `tsdown.config.ts` into the `pack` block unchanged
   (`entry`, `deps.neverBundle`, `dts`, `hash`, `outExtensions`, `define`, `publint`, `attw`). The
   `package.json` version read moves with it. Keep `publint` and `@arethetypeswrong/core` as
   devDependencies, since tsdown loads them. `build` becomes
   `vp pack && vpx scripts/build-web-types.ts`. Compare `dist/` and run `pnpm smoke` before and
   after.
3. **Scripts.** `tsx` to `vpx` in `build`, `check:docs` and `release`; remove `tsx`.
4. **tsconfig.** In `include`, replace `tsdown.config.ts` and `vitest.config.ts` with
   `vite.config.ts`.
5. **CI.** The workflows call pnpm scripts, so they need no change beyond phase 0's Node decision.

### Phase 3: one static check (optional)

Turn on `lint.options.typeAware` and `typeCheck`, so `vp check --no-fmt` lints and type-checks
together through tsrs. In the trial, `vp lint` with both options reported a planted `TS2322` and
a `TS6133` (from `noUnusedLocals`) in 0.55 s. tsrs is a release candidate (7.1.0-rc.5), so keep
`tsc --noEmit` as the CI gate until both report the same errors on a wider set of deliberate type
errors, then retire `pnpm typecheck` and the `.githooks/pre-push` step that runs it. `vp check`
with no paths also type-checks `playground/` and fails there (Nuxt's auto-imports, the `link:`
package), so `playground/**` must be in `lint.ignorePatterns`.

### Phase 4: formatting (optional, its own PR)

The code has no formatter today, and Oxfmt is Prettier-compatible, so it would rewrite the
house style: `}` and `else` on separate lines, leading `+` in wrapped string concatenation. Either
set `check: { fmt: false }` and skip Oxfmt, or land one formatting-only commit and list it in
`.git-blame-ignore-revs`. Oxfmt's defaults differ from Prettier's (`printWidth` 100,
`sortPackageJson` true), so set `semi: false`, `singleQuote: true` and `trailingComma: 'none'`
explicitly if adopting it. Measured in the trial: with defaults, all 49 files in `src`, `test`
and `scripts` change; even with `semi: false`, `singleQuote: true`, `trailingComma: 'none'` and
`printWidth: 110`, 20 of 23 files in `src` change, about 1,400 diff lines.

### Phase 5: docs

- `PLAN.md` phase 5: note that the repository's own lint moved to Vite+ and why the plugin stays
  ESLint. (Done, then `PLAN.md` was removed as complete.)
- `README.md`, ESLint section: state that the rule needs ESLint and `vue-eslint-parser`, and that it
  does not run under Oxlint or `vp lint`. Users moving their app to Vite+ need to keep ESLint for
  this one rule.

---

## 5. Follow-ups for the shipped rule

1. **Fail loudly instead of silently** (independent of the migration). Today the rule returns `{}`
   without `defineTemplateBodyVisitor`, so a `.vue` file linted with the wrong parser, or by
   Oxlint, passes with no message. Report once per `.vue` file that the rule needs
   `vue-eslint-parser`. Add a test for it.
2. **Oxlint support** when [oxc #30721](https://github.com/oxc-project/oxc/issues/30721) phase 2
   ships: port the visitor to the tree the Vue language plugin exposes, test it with `RuleTester`
   from `vite-plus/lint/plugins-dev`, add an Oxlint case to `smoke.mjs`, and document both setups.

---

## 6. Risks

| Risk | Mitigation |
|---|---|
| Rules report as warnings and the lint gate silently passes | `correctness: 'error'`; the deliberate-violation check in phase 1 |
| `vp migrate` mis-migrates: the broken `lint` script, the `no-unused-vars` override, the `.vue` shim, a dropped option | Phase 1 step 2; treat its output as a draft |
| `vp migrate` removes `eslint`, breaking the rule's tests | It did not in the trial; phase 1 step 3 re-checks, and the unit tests and smoke fail loudly if missed |
| Node 24.0.0 CI job | Phase 0 step 1 |
| Coupled upgrades: `vite-plus` pins exact Oxlint, Vitest and tsdown versions, so Renovate moves them together | Accept; review each `vite-plus` bump as a toolchain upgrade |
| tsrs is a release candidate | Phase 3 keeps `tsc` until parity |

---

## 7. Beyond lint: what else Vite+ changes

### Measured

Trial run on 2026-12-19: a scratch copy of `main`, 4 CPUs, Node 22.23.5, warm caches, one run
each, so differences under about half a second are noise.

| | Now | Vite+ (trial) |
|---|---|---|
| Lint | 2.41 s (ESLint through `tsx`) | 0.73 s (`vp lint`, type-aware rules and type check included) |
| Type check | 0.90 s (`tsc --noEmit`) | Inside the lint run above; 0.52 s as `vp check --no-fmt` |
| Build | 1.78 s | 2.10 s, `dist/` byte-identical |
| Unit tests | 3.06 s | 3.95 s, the same Vitest 5.1.2, 467 tests |
| `check:docs`, `smoke` | pass under `tsx` and `node` | pass under `vpx` and `node` |
| Direct devDependencies | 21 | 18 as migrated; 15 after phase 1 step 6 |
| Lockfile packages | 498 | 517 as migrated (Babel still in) |

CI on `main` (run 50500794336): each job takes 16 to 28 s, and setup steps (`pnpm/action-setup`,
`setup-node`) are the largest; lint, build and tests take a few seconds each.

The current toolchain is already fast. The one speed gain is lint plus type check, about 3.3 s to
0.7 s, felt mainly in the `pre-push` hook. **Speed is not the argument for this repository.**

### Where it helps, by value

1. **Type-aware lint on TypeScript 7.** Blocked today: `typescript-eslint` does not support
   TypeScript 7. The trial run found four warnings and no bug: an empty `?? {}` fallback in a
   spread (`src/nuxt.ts:105`, twice), `String(value ?? '')` on `unknown` in `escapeHtml`
   (`src/devtools/clientUtils.ts:15`, intended), and `new Function` in a test
   (`test/customRules.test.ts:100`, intended). The value is preventive: rules such as
   `typescript/no-floating-promises` for the 13 `async` functions in `src/nuxt.ts` and
   `src/devtools/server.ts`, where a dropped promise fails silently in a user's dev server.
2. **The monorepo split in `ROADMAP.md` phase 3** (`packages/core`, `vue-uno-style`,
   `vue-tw-style`). This is the strongest structural argument. Vite+ brings a workspace task graph
   (`vp run` with `dependsOn` across packages), a task cache that skips an unchanged package,
   `vp pack` workspace builds where one root `pack` block merges with a per-package block (the two
   published packages share nearly all of today's tsdown config), and one root `lint` block with
   `overrides`. Migrating **before** step 3a means the split is done once, on the final toolchain.
3. **One static-check command** (`vp check --no-fmt`) instead of `lint` plus `typecheck`, once tsrs
   reaches parity (phase 3).
4. **Hooks installed by default.** Today they are opt-in (`pnpm hooks:install`), so a contributor
   who skips that step runs no checks. `vp config` in `prepare` installs the dispatcher, and
   `vp staged` can add a fast pre-commit check of staged files. The `pre-push` script moves to
   `.vite-hooks/pre-push`; `vp config` leaves `core.hooksPath` alone while it points at
   `.githooks`, so switch it once by hand.
5. **Fewer moving parts.** `tsx`, `tsdown`, `vitest` and `@eslint/js` go, and Renovate's
   `group:vitePlus` moves the toolchain as one PR. The effect is small here: two of 70 commits on
   `main` are toolchain bumps (`tsdown`, `vue-eslint-parser`).
6. **CI setup.** `voidzero-dev/setup-vp` replaces `pnpm/action-setup` and `setup-node` in five
   jobs. Cross-run task caching (GitHub Actions cache or remote cache) is experimental and would
   save only the few seconds the cached steps take; skip it.

### Where it does not help

- **Tests and build:** the same Vitest and the same tsdown underneath, the same output.
- **Formatting:** no current pain, and adopting Oxfmt rewrites most files (phase 4).
- **The playground:** leave it out. It is a separate pnpm project with Nuxt's own Vite; moving it
  would swap Nuxt's Vite for `@voidzero-dev/vite-plus-core` for no gain, and it must keep ESLint to
  dogfood the shipped rule.
- **The shipped ESLint rule:** unaffected until Oxlint can lint Vue templates (section 5).

### Recommendation

Do phases 1 and 2 as one PR, since `vp migrate` performs both and the dependency savings come from
phase 2. Do phase 3 once tsrs matches `tsc`. Skip phase 4 unless a formatter is wanted for its own
sake. Schedule all of it before `ROADMAP.md` step 3a.

---

## 8. What was done (phases 1, 2 and 5)

Done by hand from the trial run's output rather than by running `vp migrate` on the repository,
to avoid its mistakes (phase 1 step 2) and its formatting pass. The converted rule list and the
test import rewrites come from the trial unchanged.

- `vite.config.ts` holds `lint`, `test` and `pack`, and `check: { fmt: false }`.
  `eslint.config.js`, `tsdown.config.ts` and `vitest.config.ts` are gone; `tsconfig.json` includes
  `vite.config.ts` instead.
- `lint`: the 62 converted rules as errors, `no-undef` off for `.ts` only,
  `reportUnusedDisableDirectives: 'error'` (the Oxlint 1.98 option, in `lint.options`),
  `typeAware` and `typeCheck` on, `vite-plus/prefer-vite-plus-imports`, `playground/**` ignored.
  `pnpm lint` is `vp lint --deny-warnings src test scripts vite.config.ts`, so the rest of the
  `correctness` category, which Oxlint reports as warnings, fails the gate too.
- The four type-aware warnings: the empty `?? {}` spread fallbacks in `src/nuxt.ts` are removed
  (`dist/nuxt.mjs` changes only there); `escapeHtml` and the `new Function` test keep their code
  with an `oxlint-disable-next-line` and a reason.
- Scripts: `vp pack`, `vp test`, `vp test watch`, `vpx`. Dependencies: `vite-plus` 1.11.1 through
  a pnpm catalog, with the `vite@*` override `vp migrate` writes, and `group:vitePlus` for
  Renovate. Removed: `@babel/core`, `@babel/eslint-parser`, `@babel/plugin-syntax-typescript`,
  `@eslint/js`, `tsdown`, `tsx`, `vitest`. Kept: `eslint`, `vue-eslint-parser`, `publint`,
  `@arethetypeswrong/core`.
- `README.md` (ESLint and Development sections) and `PLAN.md` (phase 5) updated. `PLAN.md` was
  later removed: the extraction it planned is done.

Checked: `pnpm lint`, `typecheck`, `build` (publint and attw clean; `dist/` identical to the
tsdown build apart from `nuxt.mjs` above), `test:unit` (467 tests, also under Node 24.0.0, so the
CI matrix stays), `smoke`, `check:docs` and `playground:verify`. A planted file with an unused
variable, a `switch` fallthrough, a type error and an unused disable comment fails `pnpm lint`
with all four reported as errors.

### Phase 3 and the Git hooks

- **Phase 3.** tsrs reported the same 13 planted type errors as `tsc`, at the same positions
  (findings T1), so `tsc` is no longer run. `pnpm check` (`vp check --deny-warnings`) lints and
  type-checks in one pass; `pnpm lint` (`vp lint --deny-warnings`) and `pnpm typecheck`
  (`vp check --no-lint`) remain for one half each. CI (`ci.yml`, `release.yml`) runs `pnpm check`
  instead of `pnpm lint` and `pnpm typecheck`. `typescript` stays: `vp pack` generates
  declarations with it.
- **Hooks.** `.githooks/` and `hooks:install` are gone. `prepare: "vp config"` installs the
  dispatcher on `pnpm install`. `.vite-hooks/pre-commit` runs `vp staged`, whose `staged` block
  runs `vp check --fix --deny-warnings` on staged `js`, `mjs` and `ts` files.
  `.vite-hooks/pre-push` runs `pnpm check` and `pnpm check:docs`, as the old hook ran
  `typecheck` and `check:docs`. A clone that ran `hooks:install` must unset `core.hooksPath` once
  (findings H1); README's Development section says so.
- Checked: both hooks through `git hook run` (a blocking error, a clean commit, and `pre-commit` on
  Node 24.0.0), `pnpm install` installing the dispatcher, and the full local suite. CI runs only on
  pull requests and `main`, so the workflow change is not yet exercised.

### CI on setup-vp

`ci.yml` sets up each job with `voidzero-dev/setup-vp@v1.23.1` (`cache: true`) in place of
`pnpm/action-setup`, `actions/setup-node` and `pnpm install`. Green on PR #48, all jobs, Node
24.0.0 included; timings in findings C2. `release.yml` and `pages.yml` keep `setup-node`: they run
only on tags and on `main`, and the publish step depends on `setup-node`'s `registry-url`.

### The playground

The Nuxt playground runs on Vite+ too: Nuxt builds on `@voidzero-dev/vite-plus-core`, and
`pnpm lint` runs `vp lint` (Oxlint with a type check) and then ESLint for the Vue templates only,
which keeps the shipped rule linted through the package export. `scripts/check-lint.mjs` is
unchanged. Details and what `vp migrate` got wrong there: findings N1 to N6.

### A second playground on plain Vite

`playground-vite/`, created with `vp create`, is the README's "Vue and UnoCSS without Nuxt"
setup and the repository's first pnpm workspace member. `vp run playground-vite#verify` builds
the package, then tests, type-checks (`vue-tsc`), builds and checks the app, cached; CI runs it
in its own job. Findings V1 to V5.

Not changed: formatting (phase 4).

---

## Sources

- Vite+ guide (also shipped in the `vite-plus` npm package under `docs/`):
  [migrate](https://viteplus.dev/guide/migrate), [migration rules](https://viteplus.dev/guide/migrate-rules),
  [lint](https://viteplus.dev/guide/lint), [check](https://viteplus.dev/guide/check),
  [test](https://viteplus.dev/guide/test), [pack](https://viteplus.dev/guide/pack),
  [commit hooks](https://viteplus.dev/guide/commit-hooks), [run](https://viteplus.dev/guide/run),
  [task caching](https://viteplus.dev/guide/cache), [CI](https://viteplus.dev/guide/ci),
  [monorepo](https://viteplus.dev/guide/monorepo)
- CI run on `main` used for job timings:
  [50500794336](https://github.com/AndrewBogdanovTSS/vue-uno-style/actions/runs/50500794336)
- [`vite-plus` on npm](https://www.npmjs.com/package/vite-plus)
- [Oxlint: migrate from ESLint](https://oxc.rs/docs/guide/usage/linter/migrate-from-eslint)
- [oxc discussion #20245: JS plugins compatibility](https://github.com/oxc-project/oxc/discussions/20245)
- [oxc issue #30721: linting Vue, Svelte and Astro files](https://github.com/oxc-project/oxc/issues/30721)

# AGENTS.md

Guidance for coding agents working in this repository. `README.md` is the user-facing
documentation; `ROADMAP.md` holds the planned phases and the measured facts behind them;
`PLAN.md` is the history of the extraction from Canvas.

## What this is

`vue-uno-style` is a published npm library (ESM only): a Vue directive that turns per-breakpoint
values from data into CSS variables, plus the UnoCSS preset that generates the matching static
classes at build time. Entries, one source file each, built by `tsdown.config.ts`:

| Entry | Source | What it is |
| --- | --- | --- |
| `vue-uno-style` | `src/index.ts` | Directive (`src/directive.ts`) and the core API in `src/core/` |
| `vue-uno-style/preset` | `src/preset.ts` | UnoCSS preset: safelist, `vs:` variant, layer, `bgi`/`bgv` rules |
| `vue-uno-style/eslint` | `src/eslint.ts` | ESLint plugin and its `recommended` config |
| `vue-uno-style/nuxt` | `src/nuxt.ts` | Nuxt module that wires everything together |
| `vue-uno-style/devtools` | `src/devtools.ts`, `src/devtools/` | Nuxt DevTools tab |

## Core invariant

The classes the directive writes depend only on the configured properties and breakpoints, never
on the values. `getStyleProps` (runtime classes) and `getVarsClasses` (safelisted tokens) build
the same strings in two separate places; `test/parity.test.ts` is the only thing that keeps them
in agreement. If you change the class format, change both and keep the parity test green. A
mismatch fails silently in real apps: elements just lose their styles.

## Commands

pnpm only (version pinned in `packageManager`). Node `>=24`; CI also tests on `24.0.0`, so do not
use APIs newer than Node 24.0.

```bash
pnpm install
pnpm test:unit     # vitest, fast, no build needed
pnpm typecheck     # tsc --noEmit
pnpm lint          # eslint, run through tsx (the config imports src/eslint.ts)
pnpm build         # tsdown (with publint + attw) and dist/web-types.json
pnpm smoke         # imports every built entry; needs `pnpm build`
pnpm check:docs    # checks README claims against src and dist; needs `pnpm build`
pnpm playground:install && pnpm playground:verify   # needs `pnpm build`
```

`pnpm test` runs a build first; use `pnpm test:unit` while iterating. For a single file:
`pnpm vitest run test/<name>.test.ts`.

After changing `src/`, run at least `pnpm typecheck`, `pnpm test:unit` and `pnpm lint`. If the
public API, the README or the build changed, also run `pnpm build`, `pnpm smoke` and
`pnpm check:docs`. The pre-push hook (`pnpm hooks:install`) runs `typecheck` and `check:docs`;
CI (`.github/workflows/ci.yml`) runs everything above.

## Rules that are easy to break

- **Three base presets.** `presetMini`, `presetWind3` and `presetWind4` are all supported and
  differ (for example, Wind4 keeps breakpoints under `theme.breakpoint`, the others under
  `theme.breakpoints`, with different defaults). Tests iterate over `test/fixtures/presets.ts`;
  preset-related changes must pass for all three. CI also runs the playground under each one
  (`PLAYGROUND_PRESET=mini|wind3|wind4`).
- **The README is tested.** `scripts/check-docs.ts` and several tests (`customRules`,
  `devtoolsServer`) compare README text with the code and with `test/fixtures/`. Rules the README
  quotes come from `src/knownRules.ts`, kept as data so the README, the DevTools tab and the tests
  cannot drift. When you change behaviour, update the README in the same change and run
  `pnpm check:docs`.
- **`src/devtools/client.ts` is built as its own self-contained module** (`devtools-client`) and
  served as a file. It may import only from `src/devtools/clientUtils.ts`.
- **Peer dependencies stay external.** A new import of a peer or a `node:` module must be added to
  `deps.neverBundle` in `tsdown.config.ts`. The build target is `platform: 'neutral'`, so the root
  entry and the directive must not use Node APIs.
- **Removed exports stay removed.** `scripts/smoke.mjs` asserts the public export list, including
  that `styleProps` is gone. Update it deliberately when the API changes.
- **`__PACKAGE_VERSION__`** is injected by tsdown; source code guards for its absence in tests.
- **No `typescript-eslint`.** It does not support TypeScript 7 yet. TypeScript files are parsed by
  Babel with no type information, so `no-undef` and `no-unused-vars` are off and `tsc`
  (`noUnusedLocals`, `noUnusedParameters`) is the gate for those.

## Code style

Follow the surrounding code: 2-space indent, single quotes, no semicolons, no trailing commas
(`comma-dangle: never` is enforced), `verbatimModuleSyntax` (use `import type` for types). Doc
comments explain why something exists or what would break without it, not what the next line
does. Tests describe behaviour in plain sentences.

## Playground

`playground/` is a separate Nuxt app with its own lockfile that loads the built package through
`link:..`. Rebuild (`pnpm build`) and restart the dev server after changing `src/`. Shared config
lives in `playground/config/vue-uno-style.ts`. It is deployed to GitHub Pages from `main`. See
`playground/README.md`.

## Releases and dependencies

Do not publish or tag by hand. `pnpm release [patch|minor|...]` validates, bumps, tags and pushes;
the tag triggers `release.yml`, which publishes through npm trusted publishing with provenance.
Dependency updates come from Renovate.

## Library documentation

The stack moves fast (UnoCSS 66, `@nuxt/kit` 4, ESLint 10 flat config, TypeScript 7, Vitest 5,
tsdown 0.x, Babel 8). Before relying on remembered APIs, check the installed version's types and
sources in `node_modules`, and, when the Context7 MCP server is available, its documentation for
the exact version in use.

## Claude Code itself

Before saying what Claude Code can or cannot do (instruction files such as this one, plugins,
settings, hooks, MCP), check the current docs at code.claude.com instead of relying on memory.
Claude Code changes faster than training data: for example, it reads this `AGENTS.md` directly
when no `CLAUDE.md` applies, so no `CLAUDE.md` wrapper is needed.

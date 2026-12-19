# playground-vite

The README's [Vue and UnoCSS without Nuxt](../README.md#vue-and-unocss-without-nuxt) setup as a
plain Vite app, created with `vp create vite:application` and run on Vite+. The Nuxt playground
in `../playground` covers the Nuxt module.

It is a member of the repository's pnpm workspace and uses the package through `workspace:*`, so
it runs against the local build in `../dist`.

```bash
pnpm install                        # from the repository root
pnpm exec vp run playground-vite#verify
pnpm --filter playground-vite dev
```

`verify` is a Vite+ task (`vite.config.ts`): it builds the package, runs the app's tests, builds
the app and checks that the built CSS has the rules the directive's classes need, including those
for values that only arrive at runtime. It is cached, so a second run with nothing changed
replays its output.

/**
 * Checks the built CSS: the rules the directive's runtime classes need must be there. The
 * directive writes those classes in the browser, so only the preset can put their CSS in the
 * bundle - by scanning the source for static values, and by safelisting `properties` for values
 * that arrive at runtime (`mt`, from the CMS data).
 */
import { strict as assert } from 'node:assert'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const dist = join(fileURLToPath(new URL('..', import.meta.url)), 'dist')
const assets = join(dist, 'assets')
const css = readdirSync(assets)
  .filter((file) => file.endsWith('.css'))
  .map((file) => readFileSync(join(assets, file), 'utf8'))
  .join('\n')

const expectations = [
  ['a static base value', 'color:var(--c)'],
  ['a static md value', 'color:var(--c-md)'],
  ['an argument-form value', 'padding:var(--p)'],
  ['a CMS value at the base breakpoint', 'margin-top:var(--mt)'],
  ['a CMS value at lg', 'margin-top:var(--mt-lg)']
]

for (const [what, declaration] of expectations) {
  assert.ok(css.includes(declaration), `the built CSS has no rule for ${what} (${declaration})`)
  console.log(`PASS  the built CSS has ${what}: ${declaration}`)
}

// Vite 8's CSS minifier writes `(min-width:1024px)` as the range form `(width>=1024px)`
const lgQuery = String.raw`@media \((?:min-width:\s?|width>=)1024px\)\{[^@]*margin-top:var\(--mt-lg\)`
assert.match(css, new RegExp(lgQuery), 'the lg rule is not inside the lg media query')
console.log('PASS  the lg rule sits inside the 1024px media query')

// The page must load its script and CSS under the base it is served from (PLAYGROUND_VITE_BASE in
// the Pages workflow), or the deployed app is blank.
const base = process.env.PLAYGROUND_VITE_BASE ?? '/'
const html = readFileSync(join(dist, 'index.html'), 'utf8')
// Only the app's own files: the web fonts load from another host.
for (const kind of ['script', 'stylesheet']) {
  const pattern = kind === 'script' ? /<script[^>]+src="([^"]+)"/g : /<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g
  const urls = [...html.matchAll(pattern)].map((match) => match[1]).filter((url) => !/^https?:/.test(url))
  assert.ok(urls.length > 0, `the page loads no ${kind} of its own`)
  for (const url of urls) {
    assert.ok(url.startsWith(`${base}assets/`), `the page's ${kind} is not under ${base}assets/: ${url}`)
  }
  console.log(`PASS  the page loads its ${kind} from ${base}assets/`)
}

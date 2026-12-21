import type { ResolvedBreakpoints } from './breakpoints'
import type { ResolvedProperties } from './properties'
import { getStyleProps, isEmptyValue } from './getStyleProps'
import { blockedPropertyMessage, builtInFormats, findBlocked, isKnownProperty, toPropertyName } from './properties'

export type StyleValue = number | string
/**
 * `false`, `null` and `undefined` leave a breakpoint unset, so `condition && value` and a CMS
 * field without a value type-check.
 *
 * An interface, not an alias: vue-tsc with TypeScript 6 wrongly rejected `{ sm: 1 }`-like values as
 * a property's value in an app that has its own `Responsive` alias.
 */
export interface Responsive<T = StyleValue> {
  [breakpoint: string]: T | false | null | undefined
}
/** The camelCase spelling of a kebab-case prefix: `object-position` gives `objectPosition`. */
export type CamelCaseProperty<P extends string> = P extends `${infer Head}-${infer Tail}`
  ? `${Head}${Capitalize<CamelCaseProperty<Tail>>}`
  : P
/**
 * Values per property: responsive (`{ sm: '1rem' }`) or a single value for every breakpoint
 * (`'1rem'`). Narrow `P` to the configured property names for type safety; each one is accepted in
 * its camelCase spelling too.
 */
export type ResponsiveStyles<P extends string = string> = Partial<Record<P | CamelCaseProperty<P>, Responsive | StyleValue | false | null>>

export interface StyleResult {
  classes: string
  style: Record<string, StyleValue>
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const isDevelopment = () => typeof process === 'undefined' || process.env.NODE_ENV !== 'production'

/**
 * The entries of a binding value that set something, keyed by the prefix each name stands for.
 * Of two spellings of one property (`minW` and `min-w`), the later one that sets a value wins and
 * takes the later position; an empty one leaves the other in place.
 */
export const styleEntries = <T>(config: Record<string, T>): [string, T][] => {
  const entries = new Map<string, T>()
  Object.entries(config).forEach(([prop, value]) => {
    if (isEmptyValue(value) || (isObject(value) && Object.keys(value).length === 0)) return
    const name = toPropertyName(prop)
    entries.delete(name)
    entries.set(name, value)
  })
  return [...entries]
}

/**
 * Converts responsive values into UnoCSS classes and CSS custom properties.
 *
 * Pass the resolved `properties` to apply their value formats and to warn, during development,
 * about a property that is not known - its classes would never be safelisted. Without them,
 * only the built-in formats apply.
 *
 * A camelCase key or argument names its kebab-case prefix: `objectPosition` sets `object-position`.
 * When both spellings set a value, the later one wins.
 *
 * A single value (`'1rem'`, `{ sm: '1rem' }`) needs `arg`, the property it sets; without one, a
 * value that is not an object of properties gives nothing.
 */
export const getStyle = (
  config: Responsive | ResponsiveStyles | StyleValue | false,
  breakpoints: ResolvedBreakpoints,
  arg?: string,
  properties?: ResolvedProperties
): StyleResult => {
  // Without an argument only an object names properties; a string would spread into its characters
  if (!arg && !isObject(config)) return { classes: '', style: {} }
  const given = (arg ? { [arg]: config } : config) as Record<string, Responsive | undefined>

  const result = styleEntries(given).reduce<{
    classes: string[]
    style: Record<string, StyleValue>
  }>((acc, [prop, value]) => {
    const blocked = findBlocked(properties, prop)
    if (blocked && isDevelopment()) {
      console.warn(`[vue-uno-style] ${blockedPropertyMessage(blocked)}`)
    }
    else if (properties && !isKnownProperty(properties, prop) && isDevelopment()) {
      console.warn(`[vue-uno-style] Property "${prop}" is neither configured nor a default property, so its classes are not safelisted.`)
    }

    const format = properties ? properties.formats[prop] : builtInFormats[prop]
    const { styles = {}, classList = [] } = getStyleProps(prop, value, breakpoints, format)

    return {
      classes: [...acc.classes, ...classList],
      style: { ...acc.style, ...styles }
    }
  }, {
    classes: [],
    style: {}
  })

  return { ...result, classes: result.classes.join(' ') }
}

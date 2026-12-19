import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { resolveBreakpoints } from '../src/core/breakpoints'
import type { ResponsiveStyles } from '../src/core/getStyle'
import { getStyle } from '../src/core/getStyle'
import { resolveProperties } from '../src/core/properties'

const breakpoints = resolveBreakpoints({
  breakpoints: { sm: 0, md: 768, lg: 1024 }
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('getStyle', () => {
  it('composes multiple responsive properties', () => {
    expect(getStyle({
      c: { sm: 'red', md: 'green' },
      bg: { sm: 'white', lg: 'black' }
    }, breakpoints)).toEqual({
      classes: 'vs:c-$c vs:md:c-$c-md vs:bg-$bg vs:lg:bg-$bg-lg',
      style: {
        '--c': 'red',
        '--c-md': 'green',
        '--bg': 'white',
        '--bg-lg': 'black'
      }
    })
  })

  it('supports the argument form', () => {
    expect(getStyle({ sm: 'red', md: 'green' }, breakpoints, 'c')).toEqual({
      classes: 'vs:c-$c vs:md:c-$c-md',
      style: { '--c': 'red', '--c-md': 'green' }
    })
  })

  it('reads a single value with an argument as the base breakpoint', () => {
    expect(getStyle('1rem', breakpoints, 'p')).toEqual({
      classes: 'vs:p-$p',
      style: { '--p': '1rem' }
    })
    expect(getStyle(0, breakpoints, 'mt')).toEqual({
      classes: 'vs:mt-$mt',
      style: { '--mt': 0 }
    })
    expect(getStyle(false, breakpoints, 'p')).toEqual({ classes: '', style: {} })
  })

  it('gives nothing for a value without an argument that is not an object of properties', () => {
    expect(getStyle('red', breakpoints)).toEqual({ classes: '', style: {} })
    expect(getStyle(12, breakpoints)).toEqual({ classes: '', style: {} })
  })

  it('warns about a property that is neither configured nor a default one during development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    getStyle({ sm: '1rem' }, breakpoints, 'paddign', resolveProperties(['c']))
    getStyle({ sm: '1rem' }, breakpoints, 'p', resolveProperties(['c']))

    expect(warn).toHaveBeenCalledOnce()
    expect(warn).toHaveBeenCalledWith(
      '[vue-uno-style] Property "paddign" is neither configured nor a default property, so its classes are not safelisted.'
    )
  })

  it('reads a camelCase key or argument as its kebab-case prefix, without a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const properties = resolveProperties(['object-position'])

    expect(getStyle({ objectPosition: { sm: 'top', md: 'center' }, minW: { sm: '0' } }, breakpoints, undefined, properties)).toEqual({
      classes: 'vs:object-position-$object-position vs:md:object-position-$object-position-md vs:min-w-$min-w',
      style: { '--object-position': 'top', '--object-position-md': 'center', '--min-w': '0' }
    })
    expect(getStyle({ sm: 'top' }, breakpoints, 'objectPosition', properties).classes).toBe('vs:object-position-$object-position')
    expect(warn).not.toHaveBeenCalled()
  })

  it('lets the later spelling win when both name one property', () => {
    expect(getStyle({ 'min-w': { sm: '1px' }, 'minW': { sm: '2px' } }, breakpoints)).toEqual({
      classes: 'vs:min-w-$min-w',
      style: { '--min-w': '2px' }
    })
  })

  it('keeps the other spelling when the later one sets nothing', () => {
    const kept = { classes: 'vs:min-w-$min-w', style: { '--min-w': '1px' } }

    expect(getStyle({ 'min-w': { sm: '1px' }, 'minW': undefined }, breakpoints)).toEqual(kept)
    expect(getStyle({ 'min-w': { sm: '1px' }, 'minW': false as never }, breakpoints)).toEqual(kept)
    expect(getStyle({ 'min-w': { sm: '1px' }, 'minW': {} }, breakpoints)).toEqual(kept)
  })

  it('types a narrowed property in both spellings', () => {
    const value: ResponsiveStyles<'object-position' | 'c'> = { objectPosition: { sm: 'left' }, c: { sm: 'red' } }

    expect(getStyle(value, breakpoints).classes).toBe('vs:object-position-$object-position vs:c-$c')
  })

  it('warns about a blocked property with its message, instead of the unknown-property warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const properties = resolveProperties(['c'], { blockedProperties: [{ name: 'opacity', message: 'Use op instead.' }] })

    getStyle({ sm: '0.5' }, breakpoints, 'opacity', properties)

    expect(warn).toHaveBeenCalledOnce()
    expect(warn).toHaveBeenCalledWith('[vue-uno-style] Property "opacity" is blocked in this project. Use op instead.')
  })

  it('writes bgi as given once its entry turns the built-in format off', () => {
    const properties = resolveProperties([{ name: 'bgi', format: false }])

    expect(getStyle({ sm: 'linear-gradient(red, blue)' }, breakpoints, 'bgi', properties).style)
      .toEqual({ '--bgi': 'linear-gradient(red, blue)' })
  })

  it('accepts properties resolved before 0.4.0', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const legacy = { names: ['c'], formats: {} } as never

    expect(getStyle({ sm: 'red' }, breakpoints, 'c', legacy).style).toEqual({ '--c': 'red' })
    getStyle({ sm: '1rem' }, breakpoints, 'mt', legacy)
    expect(warn).toHaveBeenCalledOnce()
  })

  it('accepts any property without warning when none are passed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    expect(getStyle({ sm: '1rem' }, breakpoints, 'anything').classes).toBe('vs:anything-$anything')
    expect(warn).not.toHaveBeenCalled()
  })

  it('applies each configured property format', () => {
    const properties = resolveProperties(['c', { name: 'bgi', format: 'url' }])

    expect(getStyle({ c: { sm: 'red' }, bgi: { sm: 'a.png' } }, breakpoints, undefined, properties).style)
      .toEqual({ '--c': 'red', '--bgi': 'url(a.png)' })
  })

  it('applies bgi\'s built-in url format, with or without configured properties', () => {
    const value = { bgi: { sm: 'a.png' }, bgv: { sm: 'linear-gradient(red, blue)' } }
    const expected = { '--bgi': 'url(a.png)', '--bgv': 'linear-gradient(red, blue)' }

    expect(getStyle(value, breakpoints).style).toEqual(expected)
    expect(getStyle(value, breakpoints, undefined, resolveProperties(['bgi', 'bgv'])).style).toEqual(expected)
  })

  it('skips false and true, at the top level, per breakpoint and per property', () => {
    expect(getStyle(false as never, breakpoints, 'h')).toEqual({ classes: '', style: {} })
    expect(getStyle(true as never, breakpoints, 'h')).toEqual({ classes: '', style: {} })
    expect(getStyle({ sm: '10rem', md: false }, breakpoints, 'h')).toEqual({
      classes: 'vs:h-$h',
      style: { '--h': '10rem' }
    })
    expect(getStyle({ h: false, w: '2rem' } as never, breakpoints)).toEqual({
      classes: 'vs:w-$w',
      style: { '--w': '2rem' }
    })
  })

  it('gives no unknown-property warning for false', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    getStyle(false as never, breakpoints, 'blur', resolveProperties([]))

    expect(warn).not.toHaveBeenCalled()
  })
})

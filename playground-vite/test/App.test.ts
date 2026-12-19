import { mount } from '@vue/test-utils'
import { createVUnoStyle } from 'vue-uno-style'
import { describe, expect, it } from 'vite-plus/test'
import App from '../src/App.vue'
import { breakpoints, properties } from '../vue-uno-style.properties.ts'

const render = () => mount(App, {
  global: { directives: { 'uno-style': createVUnoStyle({ properties, breakpoints }) } }
})

describe('the plain Vite setup', () => {
  it('writes classes and variables for static values', () => {
    const article = render().get('[data-demo="static"]')

    expect(article.classes()).toEqual(expect.arrayContaining(['vs:c-$c', 'vs:md:c-$c-md']))
    expect(article.attributes('style')).toContain('--c: #111827')
    expect(article.attributes('style')).toContain('--bg-md: #4f46e5')
  })

  it('writes classes and variables for CMS data', () => {
    const block = render().get('[data-demo="cms"]')

    expect(block.classes()).toEqual(expect.arrayContaining(['vs:mt-$mt', 'vs:lg:mt-$mt-lg']))
    expect(block.attributes('style')).toContain('--mt-lg: 2rem')
  })
})

import type { ResponsiveStyles } from 'vue-uno-style'

/** Stands in for a CMS response: the source never names `mt`, so only `properties` safelists it. */
export const cms: { title: string, styles: ResponsiveStyles } = {
  title: 'A block styled by CMS data',
  styles: { mt: { sm: '0.5rem', lg: '2rem' } }
}

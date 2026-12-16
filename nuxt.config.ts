export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  ssr: false,
  runtimeConfig: { origin: '' },
  nitro: { preset: 'node-server' },
  modules: ['@nuxt/ui'],
  css: ['~/assets/css/main.css'],
  ui: { fonts: false },
  icon: { clientBundle: { scan: true }, provider: 'none' },
  app: {
    head: {
      htmlAttrs: { lang: 'de' },
      title: 'ProductivityPad',
    },
  },
})

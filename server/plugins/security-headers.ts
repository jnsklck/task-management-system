import { createHash } from 'node:crypto'

const inlineScript = /<script(?![^>]*\ssrc=)[^>]*>([^]*?)<\/script>/g

export default defineNitroPlugin((nitro) => {
  nitro.hooks.hook('request', (event) => {
    setResponseHeaders(event, {
      'Strict-Transport-Security': 'max-age=31536000',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
    })
  })

  nitro.hooks.hook('render:response', (response, { event }) => {
    // Nuxt's own inline scripts change with each build. With `ssr: false` the page never contains user
    // content, so every script in it is ours. Server rendering would make this unsafe.
    const hashes = [...String(response.body).matchAll(inlineScript)]
      .map(([, script]) => `'sha256-${createHash('sha256').update(script!).digest('base64')}'`)
    setResponseHeader(event, 'Content-Security-Policy', [
      "default-src 'self'",
      `script-src 'self' ${hashes.join(' ')}`,
      // Nuxt UI draws icons from data: images.
      "img-src 'self' data:",
      // Nuxt UI adds its theme colors and some component styles at runtime.
      "style-src 'self' 'unsafe-inline'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join('; '))
  })
})

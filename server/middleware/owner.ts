declare module 'h3' {
  interface H3EventContext {
    owner?: { id: 'owner', expiresAt: Date }
  }
}

export default defineEventHandler(async (event) => {
  // Match the decoded path that the router uses, or /%61pi/ would reach a handler unchecked.
  const pathname = event.path.split('?', 1)[0]!
  if (!pathname.startsWith('/api/') || pathname === '/api/ready' || pathname === '/api/openapi.json') return

  setResponseHeader(event, 'Cache-Control', 'no-store')
  // Other subdomains of the Owner's domain count as same-site, so their requests carry the session cookie.
  // Browsers name the sending origin on every write.
  if (!['GET', 'HEAD'].includes(event.method) &&
      getRequestHeader(event, 'origin') !== useRuntimeConfig(event).origin) {
    throw createError({ statusCode: 403 })
  }
  if (pathname.startsWith('/api/auth/')) return
  const auth = await ownerAuth()
  const { response, headers } = await auth.api.getSession({
    headers: event.headers,
    returnHeaders: true,
  })
  for (const cookie of headers.getSetCookie()) appendResponseHeader(event, 'Set-Cookie', cookie)
  if (response?.user.id !== 'owner') throw createError({ statusCode: 401 })
  event.context.owner = { id: response.user.id, expiresAt: response.session.expiresAt }
})

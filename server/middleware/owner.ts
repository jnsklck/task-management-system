declare module 'h3' {
  interface H3EventContext {
    owner?: { id: 'owner', expiresAt: Date }
  }
}

export default defineEventHandler(async (event) => {
  const { pathname } = getRequestURL(event)
  if (!pathname.startsWith('/api/') || pathname === '/api/ready' || pathname === '/api/openapi.json') return

  setResponseHeader(event, 'Cache-Control', 'no-store')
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

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  if (await ownerAuth().catch(() => false)) {
    return { status: 'ready' }
  }
  setResponseStatus(event, 503)
  return { status: 'unavailable' }
})

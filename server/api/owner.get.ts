export default defineEventHandler((event): { id: 'owner', expiresAt: Date } => {
  const owner = event.context.owner
  if (!owner) throw createError({ statusCode: 401 })
  return { id: owner.id, expiresAt: owner.expiresAt }
})

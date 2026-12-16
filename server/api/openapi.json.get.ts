function statusResponse(status: 'ready' | 'unavailable', description: string) {
  return {
    description,
    content: {
      'application/json': {
        schema: {
          type: 'object',
          required: ['status'],
          properties: { status: { type: 'string', const: status } },
          additionalProperties: false,
        },
      },
    },
  }
}

export default defineEventHandler((event) => {
  const { origin } = useRuntimeConfig(event)
  return {
    openapi: '3.1.0',
    info: { title: 'ProductivityPad', version: '1.0.0' },
    servers: [{ url: origin || '/' }],
    paths: {
      '/api/ready': {
        get: {
          summary: 'Check application and database readiness',
          responses: {
            200: statusResponse('ready', 'Application ready'),
            503: statusResponse('unavailable', 'Maintenance or loss of readiness'),
          },
        },
      },
    },
  }
})

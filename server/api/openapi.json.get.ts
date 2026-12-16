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
    components: {
      securitySchemes: {
        session: { type: 'apiKey', in: 'cookie', name: '__Secure-better-auth.session_token' },
      },
    },
    paths: {
      '/api/owner': {
        get: {
          summary: 'Check and renew the Owner session',
          security: [{ session: [] }],
          responses: {
            200: {
              description: 'Signed in',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    required: ['id', 'expiresAt'],
                    properties: {
                      id: { type: 'string', const: 'owner' },
                      expiresAt: { type: 'string', format: 'date-time' },
                    },
                    additionalProperties: false,
                  },
                },
              },
            },
            401: { description: 'Sign-in required' },
            503: { description: 'Service unavailable' },
          },
        },
      },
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

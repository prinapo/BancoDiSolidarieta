import { describe, expect, it } from 'vitest'
import { makeRoute } from '../../directus/extensions/banco-api/src/shared.js'
import registerPublicRoutes from '../../directus/extensions/banco-api/src/routes/public.js'

function createHarness({ settingsRows = [] } = {}) {
  const routes = new Map()
  const router = {
    get(path, handler) {
      routes.set(`GET ${path}`, handler)
    },
    post(path, handler) {
      routes.set(`POST ${path}`, handler)
    }
  }
  const context = {
    logger: {
      error() {},
      warn() {}
    },
    getSchema: async () => ({}),
    services: {
      ItemsService: class {
        async readByQuery() {
          return settingsRows
        }
      }
    }
  }
  registerPublicRoutes(router, context, makeRoute(context.logger))

  return {
    async get(path) {
      const handler = routes.get(`GET ${path}`)
      if (!handler) throw new Error(`Route GET ${path} non registrata`)
      const result = { status: 200, body: undefined, headers: {} }
      const res = {
        status(code) {
          result.status = code
          return res
        },
        json(payload) {
          result.body = payload
          return res
        },
        setHeader(name, value) {
          result.headers[name.toLowerCase()] = value
        }
      }
      await handler({ method: 'GET', query: {}, body: {}, params: {}, originalUrl: path }, res)
      return result
    }
  }
}

describe('GET /public/info', () => {
  it('restituisce nome banco e luogo di ritiro dalle impostazioni', async () => {
    const harness = createHarness({
      settingsRows: [
        { chiave: 'nome_banco', valore: 'Banco Test' },
        { chiave: 'luogo_ritiro', valore: 'Via Roma 1, Bologna' },
        { chiave: 'admin_email', valore: 'admin@example.org' },
        { chiave: 'link_pubblico_slug', valore: 'slug-segreto' },
        { chiave: 'email_prenotazione_confermata_corpo', valore: 'template segreto' }
      ]
    })

    const response = await harness.get('/public/info')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      bankName: 'Banco Test',
      pickupLocation: 'Via Roma 1, Bologna'
    })
    expect(Object.keys(response.body).sort()).toEqual(['bankName', 'pickupLocation'])
    expect(response.headers).toEqual({})
  })

  it('usa i fallback quando le impostazioni mancano', async () => {
    const harness = createHarness({ settingsRows: [] })

    const response = await harness.get('/public/info')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      bankName: 'Banco di Solidarietà',
      pickupLocation: ''
    })
  })

  it('ignora le altre impostazioni e non espone dati sensibili', async () => {
    const harness = createHarness({
      settingsRows: [
        { chiave: 'admin_email', valore: 'segreto@example.org' },
        { chiave: 'link_pubblico_slug', valore: 'slug-segreto' },
        { chiave: 'ical_titolo', valore: 'Titolo segreto' }
      ]
    })

    const response = await harness.get('/public/info')

    expect(response.body).toEqual({
      bankName: 'Banco di Solidarietà',
      pickupLocation: ''
    })
    const serialized = JSON.stringify(response.body)
    expect(serialized).not.toContain('segreto@example.org')
    expect(serialized).not.toContain('slug-segreto')
    expect(serialized).not.toContain('Titolo segreto')
  })
})

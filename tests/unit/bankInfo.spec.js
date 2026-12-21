import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('src/services/api', () => ({
  default: {
    get: vi.fn()
  }
}))

import api from 'src/services/api'
import { getPublicInfo } from 'src/services/public.service'
import {
  DEFAULT_BANK_NAME,
  DEFAULT_PICKUP_LOCATION,
  normalizeBankInfo,
  useBankInfoStore
} from 'src/stores/bankInfo'

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

describe('public.service — info banco', () => {
  it('chiama GET /banco-api/public/info', async () => {
    api.get.mockResolvedValue({
      data: { bankName: 'Banco Test', pickupLocation: 'Via Roma 1' }
    })

    const response = await getPublicInfo()

    expect(api.get).toHaveBeenCalledWith('/banco-api/public/info')
    expect(response.data).toEqual({
      bankName: 'Banco Test',
      pickupLocation: 'Via Roma 1'
    })
  })
})

describe('normalizeBankInfo', () => {
  it('normalizza i campi e applica i fallback', () => {
    expect(
      normalizeBankInfo({ bankName: '  Banco Test  ', pickupLocation: ' Via Roma 1 ' })
    ).toEqual({ bankName: 'Banco Test', pickupLocation: 'Via Roma 1' })
    expect(normalizeBankInfo(null)).toEqual({
      bankName: DEFAULT_BANK_NAME,
      pickupLocation: DEFAULT_PICKUP_LOCATION
    })
    expect(normalizeBankInfo({ bankName: '   ', pickupLocation: 42 })).toEqual({
      bankName: DEFAULT_BANK_NAME,
      pickupLocation: DEFAULT_PICKUP_LOCATION
    })
  })
})

describe('bankInfo store', () => {
  it('carica nome banco e luogo di ritiro', async () => {
    api.get.mockResolvedValue({
      data: { bankName: 'Banco Test', pickupLocation: 'Via Roma 1' }
    })
    const store = useBankInfoStore()

    await store.load()

    expect(store.bankName).toBe('Banco Test')
    expect(store.pickupLocation).toBe('Via Roma 1')
    expect(store.loaded).toBe(true)
    expect(store.loading).toBe(false)
  })

  it('usa i fallback se la risposta è incompleta', async () => {
    api.get.mockResolvedValue({ data: {} })
    const store = useBankInfoStore()

    const result = await store.load()

    expect(result).toEqual({
      bankName: DEFAULT_BANK_NAME,
      pickupLocation: DEFAULT_PICKUP_LOCATION
    })
    expect(store.bankName).toBe(DEFAULT_BANK_NAME)
    expect(store.pickupLocation).toBe(DEFAULT_PICKUP_LOCATION)
  })

  it('usa i fallback senza bloccare il flusso se la richiesta fallisce', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    api.get.mockRejectedValue(new Error('offline'))
    const store = useBankInfoStore()

    await expect(store.load()).resolves.toEqual({
      bankName: DEFAULT_BANK_NAME,
      pickupLocation: DEFAULT_PICKUP_LOCATION
    })
    expect(store.bankName).toBe(DEFAULT_BANK_NAME)
    expect(store.pickupLocation).toBe(DEFAULT_PICKUP_LOCATION)
    expect(store.loading).toBe(false)
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('non richiama il servizio se le informazioni sono già caricate', async () => {
    api.get.mockResolvedValue({
      data: { bankName: 'Banco Test', pickupLocation: '' }
    })
    const store = useBankInfoStore()

    await store.load()
    await store.load()

    expect(api.get).toHaveBeenCalledTimes(1)
  })
})

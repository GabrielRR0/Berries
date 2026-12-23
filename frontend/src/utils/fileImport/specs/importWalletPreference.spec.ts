import { beforeEach, describe, expect, it } from 'vitest'
import { loadImportWalletPreference, saveImportWalletPreference } from '../importWalletPreferenceStorage'

describe('preferencia de billeteras al importar', () => {
  beforeEach(() => localStorage.clear())

  it('guarda y recupera las billeteras por moneda y la configuracion P2P', () => {
    const saved = { byCurrency: { USD: 'w-zinli' }, p2p: { buyFrom: 'w-zinli', sellTo: 'w-bdv' }, groups: { p2p_ledger: true, card: false } }
    saveImportWalletPreference(saved)
    expect(loadImportWalletPreference()).toEqual(saved)
  })

  it('un valor dañado no rompe la pantalla', () => {
    localStorage.setItem('berry_import_wallets', '{no es json')
    expect(loadImportWalletPreference()).toEqual({ byCurrency: {}, p2p: {}, groups: {} })
    localStorage.setItem('berry_import_wallets', JSON.stringify({ byCurrency: { USD: 5 }, p2p: 'x', groups: { card: 'si', inventado: true, interest: false } }))
    // Solo se conservan tipos que existen y valores si/no.
    expect(loadImportWalletPreference()).toEqual({ byCurrency: {}, p2p: { sellTo: undefined, buyFrom: undefined }, groups: { interest: false } })
  })
})

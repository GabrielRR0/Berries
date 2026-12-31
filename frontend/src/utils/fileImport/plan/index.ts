// ENTRADA del plan: que se registra, con que billetera y que se salta.

// ---------- El plan ----------
export { currenciesInUse, defaultP2pWallets, defaultWalletChoice, importDetail, importFingerprint, NO_CURRENCY, p2pSidesInUse, planImport } from './importPlan'
export type { P2pWallets, PlannedRow, WalletChoice } from './shared/types'

// ---------- Que importar ----------
export { excludedGroups, groupOptions, needsGroupToggles } from './shared/importGroups'
export type { ImportGroupOption, ImportGroupPreference } from './shared/importGroups'
export type { ImportGroupId } from '../shared/types'

// ---------- Vista previa y resultado ----------
export { currencyName, isoDateLabel, money, movementTotalLines, plannedAmounts, referenceLabel, rowDate } from './formatImport'
export { filterPlanned, groupByReason, summarizePlan } from './shared/importSummary'
export type { PreviewFilter } from './shared/importSummary'

// ---------- Preferencias y control ----------
export { loadImportWalletPreference, saveImportWalletPreference } from './walletPreferenceStorage'
export { runExclusiveImport } from './importTabLock'

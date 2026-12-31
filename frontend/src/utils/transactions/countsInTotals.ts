// Lo que cuenta como ingreso o gasto de verdad: ni las transferencias entre tus cuentas ni el
// ajuste de "Cuadra tu saldo" (el mismo criterio que usa Analisis en el servidor).
export const countsInTotals = (transaction: { source: string }) =>
  transaction.source !== 'transfer' && transaction.source !== 'adjustment'

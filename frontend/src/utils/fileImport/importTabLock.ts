// Una sola importacion a la vez entre pestanas del mismo navegador (Web Locks): dos pestanas
// importando a la vez compiten por los mismos saldos. El backend tambien ordena las
// importaciones por usuario; esto evita que la segunda siquiera empiece y lo explica.
const LOCK_NAME = 'berry-file-import'

export type ExclusiveResult<T> = { ran: true; value: T } | { ran: false }

export async function runExclusiveImport<T>(task: () => Promise<T>): Promise<ExclusiveResult<T>> {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
  // Sin Web Locks (navegador antiguo) se importa igual: el backend sigue rechazando repetidos.
  if (!locks) return { ran: true, value: await task() }
  let result: ExclusiveResult<T> = { ran: false }
  await locks.request(LOCK_NAME, { ifAvailable: true }, async (lock) => {
    if (lock) result = { ran: true, value: await task() }
  })
  return result
}

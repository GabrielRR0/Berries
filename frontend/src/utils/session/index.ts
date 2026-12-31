// La sesion vence: cualquier respuesta "no autorizado" a una peticion con la sesion actual lleva
// al login de una vez. Se hace aqui para no repetirlo en cada servicio.

// ---------- Constantes ----------
export const EXPIRED_NOTICE_KEY = 'berry_session_expired'

// ---------- Funciones ----------
// Solo cuenta si se mando la sesion de ahora: el 401 de una contraseña mal escrita no, ni el de
// una peticion vieja que responde despues de volver a entrar.
function sentSession(init: RequestInit | undefined, token: string | null): boolean {
  return token !== null && new Headers(init?.headers).get('Authorization') === `Bearer ${token}`
}

export function watchSession(currentToken: () => string | null, onExpired: () => void): void {
  const send = window.fetch.bind(window)
  window.fetch = async (input, init) => {
    const response = await send(input, init)
    if (response.status === 401 && sentSession(init, currentToken())) onExpired()
    return response
  }
}

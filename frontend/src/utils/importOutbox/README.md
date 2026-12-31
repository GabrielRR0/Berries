# importOutbox

Filas de un archivo que no se pudo enviar sin conexión. Se guardan cifradas (`secureCache`) y
la cola `offlineQueue` las envía al volver. Se borran al enviarlas y al cerrar sesión.

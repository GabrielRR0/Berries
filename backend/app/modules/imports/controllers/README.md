# controllers

Todos en `private/user/` (con sesión). Rutas bajo `/api/imports`:

| Ruta | Qué hace |
|---|---|
| `POST /batches` | Recibe las filas de un archivo (hasta 500). |
| `GET /tray` | La bandeja con cada fila y su estado. |
| `POST /items/answer` | Responde una o varias filas; opcionalmente recuerda la respuesta. |
| `POST /confirm` | Guarda un tramo de lo que está listo (hasta 200). |
| `POST /batches/{id}/undo` | Deshace lo guardado de un archivo. |
| `DELETE /batches/{id}` | Descarta lo pendiente de un archivo. |
| `GET /rules`, `DELETE /rules/{id}` | Respuestas recordadas. |
| `GET /settings`, `PUT /settings` | Ajustes: desde qué fecha, qué no traer, días de diferencia. |
| `GET /bank-requests`, `POST /bank-requests` | «Pide tu banco» (uno por persona y banco, 5 al día). |

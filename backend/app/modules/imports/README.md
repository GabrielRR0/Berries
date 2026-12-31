# imports

La bandeja de lo que llega de los archivos del banco. El archivo se lee en el navegador; aquí
solo llegan filas, que se cruzan entre cuentas y **no tocan ningún saldo hasta confirmar**.

```
subir (services/intake) -> cruzar (services/matching) -> responder (services/tray)
                                                      -> confirmar o deshacer (services/confirm)
```

| Carpeta | Contiene |
|---|---|
| `controllers/` | Rutas `/api/imports/*`, todas con sesión. |
| `contracts/` | Lo que entra (`dto/`), lo que sale (`resources/`) y las listas cerradas (`enums.py`). |
| `services/` | La lógica. Se entra por `services/__init__.py`. |
| `models/` | `import_batches`, `import_items`, `import_rules`. Montos y textos cifrados. |
| `commands/` | `bank-requests:list` y `bank-requests:status <banco> disponible`. |
| `utils/` | Borrado junto con la cuenta y nombres de bancos. |
| `errors.py` | Errores del dominio. |

"""Controllers del módulo, en el orden en que se registran."""

from app.modules.imports.controllers.private.user import (
    banks_controller,
    batches_controller,
    items_controller,
    rules_controller,
    settings_controller,
)

imports_routers = [
    batches_controller.router,
    items_controller.router,
    rules_controller.router,
    settings_controller.router,
    banks_controller.router,
]

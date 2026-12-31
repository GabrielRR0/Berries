from fastapi import APIRouter

from app.modules.imports import imports_routers


def register(api: APIRouter) -> None:
    for router in imports_routers:
        api.include_router(router, prefix="/imports", tags=["imports"])

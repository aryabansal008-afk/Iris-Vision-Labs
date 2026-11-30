from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.engine import Engine

from iris_api.database.engine import get_engine

router = APIRouter(tags=["health"])


@router.get("/health/live", include_in_schema=False)
def live() -> dict[str, str]:
    return {"status": "ok", "service": "iris-api", "version": "0.1.0"}


@router.get("/health/ready", include_in_schema=False)
def ready(engine: Annotated[Engine, Depends(get_engine)]) -> dict[str, str]:
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    return {"status": "ready", "database": "ok"}

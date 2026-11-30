from collections.abc import Generator

from sqlalchemy.orm import Session, sessionmaker

from iris_api.database.engine import get_engine

SessionLocal = sessionmaker(autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session]:
    session = SessionLocal(bind=get_engine())
    try:
        yield session
    finally:
        session.close()

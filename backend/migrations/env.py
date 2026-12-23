from alembic import context

from app import models  # noqa: F401  registers the tables
from app.db import Base, UTCDateTime, engine


def render(kind, obj, _):
    """Write UTCDateTime as the plain column type, so migrations never import the app."""
    if kind == "type" and isinstance(obj, UTCDateTime):
        return "sa.DateTime(timezone=True)"
    return False


with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata,
                      render_as_batch=connection.dialect.name == "sqlite", compare_type=True,
                      render_item=render)
    with context.begin_transaction():
        context.run_migrations()

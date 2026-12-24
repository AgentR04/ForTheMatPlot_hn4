"""keep demo conversations apart"""

import sqlalchemy as sa
from alembic import op

revision = '0002'
down_revision = '0001'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('assistant_turns', sa.Column('visit', sa.String(length=16), nullable=True))


def downgrade() -> None:
    op.drop_column('assistant_turns', 'visit')

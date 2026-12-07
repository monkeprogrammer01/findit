from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "b8e4c1a07d22"
down_revision: str | None = "7c1e2f0a9b3d"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("password_hash", sa.String(length=200), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "password_hash")

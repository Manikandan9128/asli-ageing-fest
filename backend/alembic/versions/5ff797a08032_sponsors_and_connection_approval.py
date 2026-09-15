"""sponsors and connection approval"""

from alembic import op
import sqlalchemy as sa

revision = "5ff797a08032"
down_revision = "3d2d8dc271dc"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "participants",
        sa.Column(
            "sponsor_tier", sa.String(length=100), nullable=False, server_default=""
        ),
    )
    op.add_column(
        "connections",
        sa.Column(
            "status",
            sa.String(length=20),
            nullable=False,
            # Connections created before this migration were added instantly
            # (no approval step existed yet) -- grandfather them in as accepted.
            server_default="accepted",
        ),
    )
    op.create_index(
        op.f("ix_connections_status"), "connections", ["status"], unique=False
    )

    # The two original CheckConstraints on participants were created unnamed,
    # so Postgres auto-assigned their names. Drop whichever ones reference
    # participant_type/company_id before adding the sponsor-aware versions.
    op.execute(
        """
        DO $$
        DECLARE r record;
        BEGIN
            FOR r IN
                SELECT conname FROM pg_constraint
                WHERE conrelid = 'participants'::regclass
                  AND contype = 'c'
                  AND pg_get_constraintdef(oid) LIKE
                      chr(37) || 'participant_type' || chr(37)
            LOOP
                EXECUTE 'ALTER TABLE participants DROP CONSTRAINT ' || quote_ident(r.conname);
            END LOOP;
        END $$;
        """
    )
    op.create_check_constraint(
        "participants_participant_type_check",
        "participants",
        "participant_type in ('delegate','exhibitor','sponsor')",
    )
    op.create_check_constraint(
        "participants_company_required_check",
        "participants",
        "participant_type not in ('exhibitor','sponsor') OR company_id IS NOT NULL",
    )
    op.create_check_constraint(
        "connections_status_check",
        "connections",
        "status in ('pending','accepted','declined')",
    )


def downgrade():
    op.drop_constraint("connections_status_check", "connections", type_="check")
    op.drop_constraint(
        "participants_company_required_check", "participants", type_="check"
    )
    op.drop_constraint(
        "participants_participant_type_check", "participants", type_="check"
    )
    op.create_check_constraint(
        "participants_type_check", "participants", "participant_type in ('delegate','exhibitor')"
    )
    op.create_check_constraint(
        "participants_exhibitor_company_check",
        "participants",
        "participant_type != 'exhibitor' OR company_id IS NOT NULL",
    )
    op.drop_index(op.f("ix_connections_status"), table_name="connections")
    op.drop_column("connections", "status")
    op.drop_column("participants", "sponsor_tier")

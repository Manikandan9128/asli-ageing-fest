"""organising committee/speaker types, ASLI membership, multi-day registration,
exhibitor/sponsor company flags"""

from alembic import op
import sqlalchemy as sa

revision = "2e8ed9bcfc8f"
down_revision = "5ff797a08032"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column(
        "companies",
        sa.Column(
            "is_exhibitor", sa.Boolean(), nullable=False, server_default=sa.true()
        ),
    )
    op.add_column(
        "companies",
        sa.Column(
            "is_sponsor", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
    )
    op.add_column(
        "participants",
        sa.Column(
            "asli_member", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
    )
    op.add_column(
        "participants",
        sa.Column(
            "registered_event", sa.Boolean(), nullable=False, server_default=sa.true()
        ),
    )
    op.add_column(
        "participants",
        sa.Column(
            "registered_masterclass",
            sa.Boolean(),
            nullable=False,
            server_default=sa.false(),
        ),
    )
    op.add_column(
        "participants",
        sa.Column(
            "registered_dinner", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
    )

    op.drop_constraint(
        "participants_participant_type_check", "participants", type_="check"
    )
    op.create_check_constraint(
        "participants_participant_type_check",
        "participants",
        "participant_type in "
        "('delegate','exhibitor','sponsor','organising_committee','speaker')",
    )

    # The collections.purpose check constraint was created unnamed in the
    # initial migration, so find and drop it dynamically before recreating.
    op.execute(
        """
        DO $$
        DECLARE r record;
        BEGIN
            FOR r IN
                SELECT conname FROM pg_constraint
                WHERE conrelid = 'collections'::regclass
                  AND contype = 'c'
                  AND pg_get_constraintdef(oid) LIKE
                      chr(37) || 'purpose' || chr(37)
            LOOP
                EXECUTE 'ALTER TABLE collections DROP CONSTRAINT ' || quote_ident(r.conname);
            END LOOP;
        END $$;
        """
    )
    op.create_check_constraint(
        "collections_purpose_check",
        "collections",
        "purpose in ('registration','food','gift','masterclass','dinner')",
    )


def downgrade():
    op.drop_constraint("collections_purpose_check", "collections", type_="check")
    op.create_check_constraint(
        "collections_purpose_check_orig",
        "collections",
        "purpose in ('registration','food','gift')",
    )
    op.drop_constraint(
        "participants_participant_type_check", "participants", type_="check"
    )
    op.create_check_constraint(
        "participants_participant_type_check",
        "participants",
        "participant_type in ('delegate','exhibitor','sponsor')",
    )
    op.drop_column("participants", "registered_dinner")
    op.drop_column("participants", "registered_masterclass")
    op.drop_column("participants", "registered_event")
    op.drop_column("participants", "asli_member")
    op.drop_column("companies", "is_sponsor")
    op.drop_column("companies", "is_exhibitor")

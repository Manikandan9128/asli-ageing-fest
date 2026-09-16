import os, uuid
from datetime import datetime, timezone
from sqlalchemy import (
    create_engine,
    String,
    Boolean,
    ForeignKey,
    UniqueConstraint,
    CheckConstraint,
    DateTime,
    Text,
    JSON,
    event,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker


def uid():
    return str(uuid.uuid4())


def now():
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class Record:
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=uid)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Company(Record, Base):
    __tablename__ = "companies"
    company_name: Mapped[str] = mapped_column(String(200))
    logo: Mapped[str] = mapped_column(Text, default="")
    description: Mapped[str] = mapped_column(Text, default="")
    website: Mapped[str] = mapped_column(Text, default="")
    linkedin_url: Mapped[str] = mapped_column(Text, default="")
    booth_number: Mapped[str] = mapped_column(String(50), default="")
    services: Mapped[list] = mapped_column(JSON, default=list)
    is_exhibitor: Mapped[bool] = mapped_column(Boolean, default=True)
    is_sponsor: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now, onupdate=now
    )


class Participant(Record, Base):
    __tablename__ = "participants"
    __table_args__ = (
        CheckConstraint(
            "participant_type in "
            "('delegate','exhibitor','sponsor','organising_committee','speaker')"
        ),
        CheckConstraint(
            "participant_type not in ('exhibitor','sponsor') OR company_id IS NOT NULL"
        ),
    )
    qr_id: Mapped[str] = mapped_column(
        String(60), unique=True, default=lambda: "participant:" + uid()
    )
    participant_type: Mapped[str] = mapped_column(
        String(20), default="delegate", index=True
    )
    first_name: Mapped[str] = mapped_column(String(100))
    last_name: Mapped[str] = mapped_column(String(100), default="")
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    phone: Mapped[str] = mapped_column(String(40), default="")
    designation: Mapped[str] = mapped_column(String(200), default="")
    organisation: Mapped[str] = mapped_column(String(200), default="")
    linkedin_url: Mapped[str] = mapped_column(Text, default="")
    profile_image: Mapped[str] = mapped_column(Text, default="")
    category: Mapped[str] = mapped_column(String(100), default="")
    booth_number: Mapped[str] = mapped_column(String(50), default="")
    sponsor_tier: Mapped[str] = mapped_column(String(100), default="")
    company_id: Mapped[str | None] = mapped_column(
        ForeignKey("companies.id", ondelete="RESTRICT"), index=True
    )
    asli_member: Mapped[bool] = mapped_column(Boolean, default=False)
    registered_event: Mapped[bool] = mapped_column(Boolean, default=True)
    registered_masterclass: Mapped[bool] = mapped_column(Boolean, default=False)
    registered_dinner: Mapped[bool] = mapped_column(Boolean, default=False)
    directory_opt_in: Mapped[bool] = mapped_column(Boolean, default=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now, onupdate=now
    )


class Staff(Record, Base):
    __tablename__ = "staff"
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(Text)
    role: Mapped[str] = mapped_column(String(20))


class LoginSession(Record, Base):
    __tablename__ = "login_sessions"
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    participant_id: Mapped[str | None] = mapped_column(
        ForeignKey("participants.id", ondelete="CASCADE")
    )
    staff_id: Mapped[str | None] = mapped_column(
        ForeignKey("staff.id", ondelete="CASCADE")
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class LoginEvent(Record, Base):
    __tablename__ = "login_events"
    participant_id: Mapped[str | None] = mapped_column(
        ForeignKey("participants.id", ondelete="CASCADE")
    )
    staff_id: Mapped[str | None] = mapped_column(
        ForeignKey("staff.id", ondelete="CASCADE")
    )


class Collection(Record, Base):
    __tablename__ = "collections"
    __table_args__ = (
        UniqueConstraint("participant_id", "purpose", "entitlement"),
        CheckConstraint(
            "purpose in ('registration','food','gift','masterclass','dinner')"
        ),
    )
    participant_id: Mapped[str] = mapped_column(
        ForeignKey("participants.id", ondelete="CASCADE"), index=True
    )
    purpose: Mapped[str] = mapped_column(String(20))
    entitlement: Mapped[str] = mapped_column(String(100), default="primary")
    scanned_by: Mapped[str | None] = mapped_column(
        ForeignKey("staff.id", ondelete="SET NULL")
    )


class Connection(Record, Base):
    __tablename__ = "connections"
    __table_args__ = (
        UniqueConstraint("owner_id", "contact_id"),
        CheckConstraint("owner_id != contact_id"),
        CheckConstraint("status in ('pending','accepted','declined')"),
    )
    owner_id: Mapped[str] = mapped_column(
        ForeignKey("participants.id", ondelete="CASCADE"), index=True
    )
    contact_id: Mapped[str] = mapped_column(
        ForeignKey("participants.id", ondelete="CASCADE"), index=True
    )
    source: Mapped[str] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)


class Scan(Record, Base):
    __tablename__ = "scans"
    participant_id: Mapped[str] = mapped_column(
        ForeignKey("participants.id", ondelete="CASCADE")
    )
    scanner_participant_id: Mapped[str | None] = mapped_column(
        ForeignKey("participants.id", ondelete="SET NULL")
    )
    scanner_staff_id: Mapped[str | None] = mapped_column(
        ForeignKey("staff.id", ondelete="SET NULL")
    )
    scan_type: Mapped[str] = mapped_column(String(20))


class EventSession(Record, Base):
    __tablename__ = "event_sessions"
    title: Mapped[str] = mapped_column(String(200))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    external_url: Mapped[str] = mapped_column(Text, default="")


class Engagement(Record, Base):
    __tablename__ = "engagements"
    __table_args__ = (UniqueConstraint("session_id", "participant_id"),)
    session_id: Mapped[str] = mapped_column(
        ForeignKey("event_sessions.id", ondelete="CASCADE")
    )
    participant_id: Mapped[str] = mapped_column(
        ForeignKey("participants.id", ondelete="CASCADE")
    )
    going: Mapped[bool] = mapped_column(Boolean)


class Poll(Record, Base):
    __tablename__ = "polls"
    title: Mapped[str] = mapped_column(String(200))
    question: Mapped[str] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    session_id: Mapped[str | None] = mapped_column(
        ForeignKey("event_sessions.id", ondelete="SET NULL")
    )


class PollOption(Record, Base):
    __tablename__ = "poll_options"
    poll_id: Mapped[str] = mapped_column(ForeignKey("polls.id", ondelete="CASCADE"))
    label: Mapped[str] = mapped_column(String(300))


class Vote(Record, Base):
    __tablename__ = "votes"
    __table_args__ = (UniqueConstraint("poll_id", "participant_id"),)
    poll_id: Mapped[str] = mapped_column(ForeignKey("polls.id", ondelete="CASCADE"))
    option_id: Mapped[str] = mapped_column(
        ForeignKey("poll_options.id", ondelete="CASCADE")
    )
    participant_id: Mapped[str] = mapped_column(
        ForeignKey("participants.id", ondelete="CASCADE")
    )


class Announcement(Record, Base):
    __tablename__ = "announcements"
    title: Mapped[str] = mapped_column(String(200))
    message: Mapped[str] = mapped_column(Text)
    published: Mapped[bool] = mapped_column(Boolean, default=True)


def _database_url() -> str:
    url = os.getenv("DATABASE_URL", "sqlite:///./asli.db")
    # Managed Postgres providers (e.g. Render) hand out postgres:// / postgresql://
    # connection strings, but only psycopg (v3) is installed, so force that driver.
    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url[len("postgres://") :]
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://") :]
    return url


engine = create_engine(_database_url(), pool_pre_ping=True)
if engine.dialect.name == "sqlite":

    @event.listens_for(engine, "connect")
    def foreign_keys(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")


DB = sessionmaker(engine, expire_on_commit=False)


def db_session():
    with DB() as db:
        yield db

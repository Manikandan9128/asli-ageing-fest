import csv, io, os, secrets, hashlib, hmac, time
from collections import defaultdict, deque
from datetime import timedelta
from pathlib import Path
from typing import Literal
from urllib.parse import urlparse
from fastapi import FastAPI, Depends, HTTPException, Request, Response, UploadFile, File
from fastapi.responses import StreamingResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select, func, or_
from sqlalchemy.exc import IntegrityError, OperationalError
from .models import *

app = FastAPI(title="ASLI Conclave API")
PARTICIPANT_ROLES = (
    "delegate",
    "exhibitor",
    "sponsor",
    "organising_committee",
    "speaker",
)
DEMO = os.getenv("DEMO_MODE", "false").lower() == "true"
SECURE = os.getenv("COOKIE_SECURE", "true").lower() == "true"
ORIGIN = os.getenv("APP_ORIGIN", "http://localhost:3000")
UPLOADS = Path(os.getenv("UPLOAD_DIR", "uploads"))
UPLOADS.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOADS), name="uploads")


def fail(code, msg):
    raise HTTPException(code, msg)


def raw(obj):
    result = {c.name: getattr(obj, c.name) for c in obj.__table__.columns}
    return {
        k: (
            v.replace(tzinfo=timezone.utc)
            if isinstance(v, datetime) and v.tzinfo is None
            else v
        )
        for k, v in result.items()
    }


def get(db, model, id):
    obj = db.get(model, id)
    if obj is None:
        fail(404, "Record not found")
    return obj


def password_hash(password, salt=None):
    salt = salt or secrets.token_hex(16)
    return (
        salt
        + ":"
        + hashlib.scrypt(password.encode(), salt=salt.encode(), n=16384, r=8, p=1).hex()
    )


def verify_password(password, value):
    return hmac.compare_digest(password_hash(password, value.split(":")[0]), value)


@app.middleware("http")
async def protect(request: Request, call_next):
    if request.method not in ("GET", "HEAD", "OPTIONS") and request.headers.get(
        "origin"
    ) not in (None, ORIGIN):
        return JSONResponse(
            {
                "detail": "Origin not allowed. Check APP_ORIGIN matches the application URL."
            },
            status_code=403,
        )
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    if request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-store"
    return response


def identity(request: Request, db=Depends(db_session)):
    token = request.cookies.get("asli_session", "")
    s = db.scalar(
        select(LoginSession).where(
            LoginSession.token_hash == hashlib.sha256(token.encode()).hexdigest(),
            LoginSession.expires_at > now(),
        )
    )
    if not s:
        fail(401, "Please sign in")
    if s.staff_id:
        user = get(db, Staff, s.staff_id)
        return {"id": user.id, "role": user.role, "session_id": s.id}
    p = get(db, Participant, s.participant_id)
    if not p.active:
        fail(403, "Participant is inactive. Contact the registration desk.")
    return {
        "id": p.id,
        "role": p.participant_type,
        "company_id": p.company_id,
        "session_id": s.id,
    }


def staff(user=Depends(identity)):
    if user["role"] not in ("admin", "operations"):
        fail(403, "Event team access required")
    return user


def admin(user=Depends(identity)):
    if user["role"] != "admin":
        fail(403, "Only Admin can perform this action")
    return user


def attendee(user=Depends(identity)):
    if user["role"] not in PARTICIPANT_ROLES:
        fail(403, "Participant access required")
    return user


class LoginIn(BaseModel):
    email: str = Field(max_length=254)
    password: str = Field(default="", max_length=200)
    staff: bool = False


attempts = defaultdict(deque)


@app.post("/api/auth/login")
def login(data: LoginIn, request: Request, response: Response, db=Depends(db_session)):
    key = (
        request.client.host if request.client else "local",
        data.email.strip().lower(),
    )
    queue = attempts[key]
    current = time.monotonic()
    while queue and queue[0] < current - 60:
        queue.popleft()
    if len(queue) >= 30:
        fail(429, "Too many attempts. Try again in a minute.")
    queue.append(current)
    email = data.email.strip().lower()
    if data.staff:
        p = db.scalar(select(Staff).where(Staff.email == email))
        if not p or not verify_password(data.password, p.password_hash):
            fail(401, "Email or password is incorrect")
        s = LoginSession(staff_id=p.id)
    else:
        p = db.scalar(
            select(Participant).where(
                Participant.email == email, Participant.active == True
            )
        )
        if not p:
            fail(
                401,
                "We couldn't find this email in the registered attendee list. Please contact the registration desk for assistance.",
            )
        s = LoginSession(participant_id=p.id)
    token = secrets.token_urlsafe(48)
    s.token_hash = hashlib.sha256(token.encode()).hexdigest()
    s.expires_at = now() + timedelta(days=7)
    db.add(s)
    db.add(
        LoginEvent(
            participant_id=None if data.staff else p.id,
            staff_id=p.id if data.staff else None,
        )
    )
    db.commit()
    response.set_cookie(
        "asli_session",
        token,
        httponly=True,
        secure=SECURE,
        samesite="lax",
        max_age=604800,
        path="/",
    )
    return {"ok": True}


@app.get("/api/auth/demo")
def demo():
    if not DEMO:
        return None
    return {
        "admin": {
            "email": os.getenv("ADMIN_EMAIL", "admin@asli-event.test"),
            "password": os.getenv("ADMIN_PASSWORD", "admin123"),
        },
        "operations": {
            "email": os.getenv("OPS_EMAIL", "operations@asli-event.test"),
            "password": os.getenv("OPS_PASSWORD", "operations123"),
        },
        "delegate": "aarav@asli-event.test",
        "exhibitor": "priya@asli-event.test",
        "sponsor": "sana@asli-event.test",
        "organising_committee": "omar@asli-event.test",
        "speaker": "leela@asli-event.test",
    }


@app.get("/api/auth/me")
def me(user=Depends(identity), db=Depends(db_session)):
    return {
        **user,
        "profile": raw(get(db, Participant, user["id"]))
        if user["role"] in PARTICIPANT_ROLES
        else {"email": get(db, Staff, user["id"]).email},
    }


@app.post("/api/auth/logout")
def logout(response: Response, user=Depends(identity), db=Depends(db_session)):
    db.delete(get(db, LoginSession, user["session_id"]))
    db.commit()
    response.delete_cookie("asli_session")
    return {"ok": True}


@app.exception_handler(OperationalError)
async def database_unavailable(request: Request, error: OperationalError):
    return JSONResponse(
        {"detail": "The event database is unavailable. Please contact the event team."},
        status_code=503,
        headers={"Cache-Control": "no-store"},
    )


@app.get("/api/health")
def health(db=Depends(db_session)):
    bind = db.get_bind()
    database = bind.url.database
    if bind.dialect.name == "sqlite" and database and database != ":memory:":
        path = Path(database)
        if (
            not path.is_file()
            or not os.access(path, os.W_OK)
            or not os.access(path.parent, os.W_OK)
        ):
            fail(503, "The event database is unavailable.")
    db.execute(select(Staff.id).limit(1))
    return {"status": "ok"}


def safe_url(value):
    if value and urlparse(value).scheme not in ("https", "http"):
        raise ValueError("Use an http or https URL")
    return value


class ParticipantIn(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(default="", max_length=100)
    email: str = Field(max_length=254)
    participant_type: Literal[
        "delegate", "exhibitor", "sponsor", "organising_committee", "speaker"
    ] = "delegate"
    phone: str = Field(default="", max_length=40)
    designation: str = Field(default="", max_length=200)
    organisation: str = Field(default="", max_length=200)
    linkedin_url: str = Field(default="", max_length=2000)
    profile_image: str = Field(default="", max_length=2000)
    category: str = Field(default="", max_length=100)
    booth_number: str = Field(default="", max_length=50)
    sponsor_tier: str = Field(default="", max_length=100)
    company_id: str | None = None
    asli_member: bool = False
    registered_event: bool = True
    registered_masterclass: bool = False
    registered_dinner: bool = False
    directory_opt_in: bool = False
    active: bool = True

    @field_validator("email")
    @classmethod
    def email_valid(cls, v):
        from email_validator import validate_email

        return validate_email(
            v.strip(), check_deliverability=False, test_environment=True
        ).normalized.lower()

    @field_validator("linkedin_url")
    @classmethod
    def url_valid(cls, v):
        return safe_url(v)

    @field_validator("profile_image")
    @classmethod
    def image_valid(cls, v):
        if v and not v.startswith("/uploads/"):
            raise ValueError("Upload an image first")
        return v


class CompanyIn(BaseModel):
    company_name: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=10000)
    logo: str = Field(default="", max_length=2000)
    website: str = Field(default="", max_length=2000)
    linkedin_url: str = Field(default="", max_length=2000)
    booth_number: str = Field(default="", max_length=50)
    services: list[str] = Field(default_factory=list, max_length=30)
    is_exhibitor: bool = True
    is_sponsor: bool = False

    @field_validator("website", "linkedin_url")
    @classmethod
    def url_valid(cls, v):
        return safe_url(v)

    @field_validator("services")
    @classmethod
    def tags_valid(cls, v):
        if any(len(x) > 100 for x in v):
            raise ValueError("Tags must be under 100 characters")
        return list(dict.fromkeys(x.strip() for x in v if x.strip()))

    @field_validator("logo")
    @classmethod
    def logo_valid(cls, v):
        if v and not v.startswith("/uploads/"):
            raise ValueError("Upload a logo first")
        return v


def commit(db):
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        fail(409, "A conflicting record exists, or this record is still in use")


def validate_company(db, data):
    if data.participant_type in ("exhibitor", "sponsor") and not data.company_id:
        fail(422, "Exhibitors and sponsors must belong to a company")
    if data.company_id:
        get(db, Company, data.company_id)


def participant_view(db, p, user):
    data = raw(p)
    data["collections"] = [
        raw(x)
        for x in db.scalars(select(Collection).where(Collection.participant_id == p.id))
    ]
    connection = db.scalar(
        select(Connection).where(
            Connection.owner_id == user["id"], Connection.contact_id == p.id
        )
    )
    data["connection_status"] = connection.status if connection else None
    data["added"] = connection is not None  # kept for older clients
    is_self = p.id == user["id"]
    is_admin = user["role"] == "admin"
    is_connected = connection is not None and connection.status == "accepted"
    if not (is_admin or is_self or is_connected):
        for key in ("email", "phone"):
            data.pop(key, None)
    if user["role"] not in ("admin", "operations") and not is_self:
        for key in ("qr_id", "active", "collections"):
            data.pop(key, None)
    return data


@app.get("/api/participants")
def participants(
    q: str = "",
    participant_type: str = "",
    company_id: str = "",
    checked: str = "",
    food: str = "",
    gift: str = "",
    directory: str = "",
    sort: str = "first_name",
    user=Depends(identity),
    db=Depends(db_session),
):
    stmt = select(Participant)
    if user["role"] not in ("admin", "operations"):
        stmt = stmt.where(
            Participant.active == True,
            Participant.directory_opt_in == True,
            Participant.participant_type == "delegate",
        )
    if q:
        stmt = stmt.where(
            or_(
                *[
                    c.ilike("%" + q + "%")
                    for c in (
                        Participant.first_name,
                        Participant.last_name,
                        (Participant.first_name + " " + Participant.last_name),
                        Participant.email,
                        Participant.phone,
                        Participant.organisation,
                        Participant.category,
                        Participant.designation,
                    )
                ]
            )
        )
    if participant_type:
        stmt = stmt.where(Participant.participant_type == participant_type)
    if company_id:
        stmt = stmt.where(Participant.company_id == company_id)
    if directory:
        stmt = stmt.where(Participant.directory_opt_in == (directory == "yes"))
    for value, purpose in ((checked, "registration"), (food, "food"), (gift, "gift")):
        if value:
            exists = (
                select(Collection.id)
                .where(
                    Collection.participant_id == Participant.id,
                    Collection.purpose == purpose,
                )
                .exists()
            )
            stmt = stmt.where(exists if value == "yes" else ~exists)
    column = {
        "first_name": Participant.first_name,
        "organisation": Participant.organisation,
        "created_at": Participant.created_at,
    }.get(sort, Participant.first_name)
    return [participant_view(db, p, user) for p in db.scalars(stmt.order_by(column))]


@app.get("/api/people/search")
def search_people(q: str = "", user=Depends(identity), db=Depends(db_session)):
    query = " ".join(q.strip().split())
    if len(query) < 2:
        return []
    pattern = (
        "%" + query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
    )
    stmt = (
        select(Participant)
        .where(
            Participant.active == True,
            or_(
                (Participant.first_name + " " + Participant.last_name).ilike(
                    pattern, escape="\\"
                ),
                Participant.email.ilike(pattern, escape="\\"),
            ),
        )
        .order_by(Participant.first_name)
        .limit(20)
    )
    if user["role"] in PARTICIPANT_ROLES:
        stmt = stmt.where(Participant.id != user["id"])
    return [participant_view(db, p, user) for p in db.scalars(stmt)]


@app.get("/api/participants/{id}")
def participant(id: str, user=Depends(identity), db=Depends(db_session)):
    p = get(db, Participant, id)
    if user["role"] not in ("admin", "operations") and not p.active:
        fail(404, "Participant unavailable")
    return participant_view(db, p, user)


@app.post("/api/participants")
def create_participant(
    data: ParticipantIn, user=Depends(staff), db=Depends(db_session)
):
    validate_company(db, data)
    p = Participant(**data.model_dump())
    db.add(p)
    commit(db)
    return raw(p)


@app.put("/api/participants/{id}")
def edit_participant(
    id: str, data: ParticipantIn, user=Depends(identity), db=Depends(db_session)
):
    p = get(db, Participant, id)
    if user["role"] not in ("admin", "operations") and user["id"] != id:
        fail(403, "You can only edit your profile")
    values = data.model_dump()
    if user["role"] not in ("admin", "operations"):
        values = {
            k: v
            for k, v in values.items()
            if k
            in (
                "first_name",
                "last_name",
                "phone",
                "designation",
                "linkedin_url",
                "profile_image",
                "directory_opt_in",
            )
        }
    else:
        validate_company(db, data)
    for k, v in values.items():
        setattr(p, k, v)
    commit(db)
    return raw(p)


@app.delete("/api/participants/{id}")
def delete_participant(id: str, user=Depends(admin), db=Depends(db_session)):
    db.delete(get(db, Participant, id))
    commit(db)
    return {"ok": True}


@app.get("/api/companies")
def companies(user=Depends(identity), db=Depends(db_session)):
    return [raw(c) for c in db.scalars(select(Company).order_by(Company.company_name))]


@app.get("/api/companies/{id}")
def company(id: str, user=Depends(identity), db=Depends(db_session)):
    return {
        **raw(get(db, Company, id)),
        "members": [
            participant_view(db, p, user)
            for p in db.scalars(
                select(Participant).where(
                    Participant.company_id == id,
                    (
                        True
                        if user["role"] in ("admin", "operations")
                        else Participant.active == True
                    ),
                )
            )
        ],
    }


@app.post("/api/companies")
def create_company(data: CompanyIn, user=Depends(admin), db=Depends(db_session)):
    c = Company(**data.model_dump())
    db.add(c)
    commit(db)
    return raw(c)


@app.put("/api/companies/{id}")
def edit_company(
    id: str, data: CompanyIn, user=Depends(identity), db=Depends(db_session)
):
    if user["role"] != "admin" and not (
        user["role"] in ("exhibitor", "sponsor") and user["company_id"] == id
    ):
        fail(403, "Company access required")
    c = get(db, Company, id)
    for k, v in data.model_dump().items():
        setattr(c, k, v)
    commit(db)
    return raw(c)


@app.delete("/api/companies/{id}")
def delete_company(id: str, user=Depends(admin), db=Depends(db_session)):
    db.delete(get(db, Company, id))
    commit(db)
    return {"ok": True}


REGISTRATION_GATE = {
    "registration": ("registered_event", "the main event"),
    "masterclass": ("registered_masterclass", "the masterclass"),
    "dinner": ("registered_dinner", "the networking dinner"),
}


def check_registered(p, purpose):
    gate = REGISTRATION_GATE.get(purpose)
    if gate and not getattr(p, gate[0]):
        fail(
            403,
            f"{p.first_name} {p.last_name} is not registered for {gate[1]}.",
        )


class ScanIn(BaseModel):
    qr_id: str = Field(max_length=100)
    scan_type: Literal[
        "registration", "food", "gift", "masterclass", "dinner", "networking"
    ]


@app.post("/api/scans")
def scan(data: ScanIn, user=Depends(identity), db=Depends(db_session)):
    if data.scan_type != "networking" and user["role"] not in ("admin", "operations"):
        fail(403, "Event team access required")
    if data.scan_type == "networking" and user["role"] not in PARTICIPANT_ROLES:
        fail(403, "Participant access required")
    if not data.qr_id.startswith("participant:"):
        fail(422, "Invalid QR. Scan an ASLI participant badge.")
    p = db.scalar(select(Participant).where(Participant.qr_id == data.qr_id))
    if not p:
        fail(404, "Unknown QR. Please contact the registration desk.")
    if not p.active:
        fail(403, "Participant is inactive. Contact the registration desk.")
    check_registered(p, data.scan_type)
    db.add(
        Scan(
            participant_id=p.id,
            scan_type=data.scan_type,
            scanner_staff_id=user["id"]
            if user["role"] in ("admin", "operations")
            else None,
            scanner_participant_id=user["id"]
            if user["role"] in PARTICIPANT_ROLES
            else None,
        )
    )
    db.commit()
    return participant_view(db, p, user)


class CollectionIn(BaseModel):
    participant_id: str
    purpose: Literal["registration", "food", "gift", "masterclass", "dinner"]
    entitlement: Literal["primary"] = "primary"


@app.post("/api/collections")
def collect(data: CollectionIn, user=Depends(staff), db=Depends(db_session)):
    p = get(db, Participant, data.participant_id)
    if not p.active:
        fail(403, "Participant is inactive")
    check_registered(p, data.purpose)
    stmt = select(Collection).where(
        Collection.participant_id == p.id,
        Collection.purpose == data.purpose,
        Collection.entitlement == data.entitlement,
    )
    found = db.scalar(stmt)
    if found:
        return {"already_processed": True, **raw(found)}
    row = Collection(**data.model_dump(), scanned_by=user["id"])
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        found = db.scalar(stmt)
        if found:
            return {"already_processed": True, **raw(found)}
        raise
    return {"already_processed": False, **raw(row)}


class ContactIn(BaseModel):
    contact_id: str
    source: Literal["qr_scan", "exhibitor_directory", "manual/add-contact"] = (
        "manual/add-contact"
    )


@app.post("/api/contacts")
def add_contact(data: ContactIn, user=Depends(attendee), db=Depends(db_session)):
    if data.contact_id == user["id"]:
        fail(422, "You cannot add yourself")
    participant(data.contact_id, user, db)
    existing = db.scalar(
        select(Connection).where(
            Connection.owner_id == user["id"], Connection.contact_id == data.contact_id
        )
    )
    if existing:
        if existing.status == "declined":
            existing.status = "pending"
            existing.source = data.source
            db.commit()
            return {"status": "pending", "already_requested": False}
        return {"status": existing.status, "already_requested": True}
    row = Connection(
        owner_id=user["id"],
        contact_id=data.contact_id,
        source=data.source,
        status="pending",
    )
    db.add(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return {"status": "pending", "already_requested": True}
    return {"status": "pending", "already_requested": False}


@app.get("/api/contacts/requests")
def contact_requests(user=Depends(attendee), db=Depends(db_session)):
    stmt = select(Connection).where(
        Connection.contact_id == user["id"], Connection.status == "pending"
    )
    rows = []
    for r in db.scalars(stmt.order_by(Connection.created_at.desc())):
        requester = get(db, Participant, r.owner_id)
        if not requester.active:
            continue
        rows.append(
            {
                "id": r.id,
                "participant": participant_view(db, requester, user),
                "source": r.source,
                "created_at": r.created_at,
            }
        )
    return rows


class RespondIn(BaseModel):
    accept: bool


@app.post("/api/contacts/{id}/respond")
def respond_contact(
    id: str, data: RespondIn, user=Depends(attendee), db=Depends(db_session)
):
    row = get(db, Connection, id)
    if row.contact_id != user["id"]:
        fail(403, "Only the recipient can respond to this request")
    if row.status != "pending":
        fail(409, "This request has already been handled")
    row.status = "accepted" if data.accept else "declined"
    if data.accept:
        reverse = db.scalar(
            select(Connection).where(
                Connection.owner_id == row.contact_id,
                Connection.contact_id == row.owner_id,
            )
        )
        if reverse:
            reverse.status = "accepted"
        else:
            db.add(
                Connection(
                    owner_id=row.contact_id,
                    contact_id=row.owner_id,
                    source=row.source,
                    status="accepted",
                )
            )
    db.commit()
    return {"status": row.status}


@app.get("/api/contacts")
def contacts(
    company: bool = False, q: str = "", user=Depends(identity), db=Depends(db_session)
):
    stmt = select(Connection).where(Connection.status == "accepted")
    if user["role"] in ("admin", "operations"):
        pass
    elif company:
        if user["role"] != "exhibitor" and user["role"] != "sponsor":
            fail(403, "Exhibitor or sponsor access required")
        if not user.get("company_id"):
            fail(403, "Exhibitor or sponsor access required")
        stmt = stmt.where(
            Connection.owner_id.in_(
                select(Participant.id).where(
                    Participant.company_id == user["company_id"]
                )
            )
        )
    else:
        stmt = stmt.where(Connection.owner_id == user["id"])
    rows = []
    for r in db.scalars(stmt.order_by(Connection.created_at.desc())):
        p = get(db, Participant, r.contact_id)
        owner = get(db, Participant, r.owner_id)
        if not p.active:
            continue
        if (
            q
            and q.lower()
            not in f"{p.first_name} {p.last_name} {p.organisation} {p.designation} {p.email}".lower()
        ):
            continue
        rows.append(
            {
                "id": r.id,
                "participant": participant_view(db, p, user),
                "collected_by": owner.first_name + " " + owner.last_name,
                "owner_id": owner.id,
                "source": r.source,
                "created_at": r.created_at,
            }
        )
    return rows


CSV_FIELDS = list(ParticipantIn.model_fields)


def csv_text(rows, fields):
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=fields, extrasaction="ignore")
    writer.writeheader()
    for row in rows:
        writer.writerow(
            {
                k: (
                    "'" + str(v)
                    if isinstance(v, str)
                    and v.startswith(("=", "+", "-", "@", "\t", "\r"))
                    else v
                )
                for k, v in row.items()
            }
        )
    return out.getvalue()


@app.get("/api/export/participants")
def export(user=Depends(admin), db=Depends(db_session)):
    return Response(
        csv_text(
            [raw(p) for p in db.scalars(select(Participant))], CSV_FIELDS + ["qr_id"]
        ),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=participants.csv"},
    )


@app.get("/api/import/template")
def template(user=Depends(admin)):
    return Response(
        csv_text(
            [
                {
                    "first_name": "Example",
                    "last_name": "Delegate",
                    "email": "example@example.com",
                    "participant_type": "delegate",
                }
            ],
            CSV_FIELDS,
        ),
        media_type="text/csv",
        headers={
            "Content-Disposition": "attachment; filename=participant-template.csv"
        },
    )


class ImportIn(BaseModel):
    csv: str = Field(max_length=5_000_000)
    update_existing: bool = False
    confirm: bool = False


@app.post("/api/import")
def import_csv(data: ImportIn, user=Depends(admin), db=Depends(db_session)):
    reader = csv.DictReader(io.StringIO(data.csv.lstrip("\ufeff")))
    if not reader.fieldnames or not {"email", "first_name"}.issubset(reader.fieldnames):
        fail(422, "CSV requires email and first_name columns")
    results = []
    seen = set()
    summary = {"imported": 0, "updated": 0, "skipped": 0, "errors": 0}
    for i, row in enumerate(reader, 2):
        if i > 10001:
            fail(422, "Limit each import to 10,000 rows")
        try:
            clean = {
                k: v.strip()
                for k, v in row.items()
                if k in CSV_FIELDS and v is not None and v.strip() != ""
            }
            email = clean.get("email", "").lower()
            if email in seen:
                raise ValueError("Duplicate email in this file")
            seen.add(email)
            existing = db.scalar(select(Participant).where(Participant.email == email))
            merged = {
                **(
                    {k: v for k, v in raw(existing).items() if k in CSV_FIELDS}
                    if existing
                    else {}
                ),
                **clean,
            }
            p = ParticipantIn(**merged)
            validate_company(db, p)
            status = (
                "updated"
                if existing and data.update_existing
                else "skipped"
                if existing
                else "imported"
            )
            if data.confirm and status != "skipped":
                with db.begin_nested():
                    if existing:
                        for k, v in p.model_dump().items():
                            setattr(existing, k, v)
                    else:
                        db.add(Participant(**p.model_dump()))
                    db.flush()
            summary[status] += 1
            results.append({"row": i, "email": p.email, "status": status, "error": ""})
        except Exception as e:
            summary["errors"] += 1
            results.append(
                {
                    "row": i,
                    "email": row.get("email", ""),
                    "status": "error",
                    "error": str(getattr(e, "detail", e))[:500],
                }
            )
    if data.confirm:
        commit(db)
    return {"summary": summary, "rows": results, "confirmed": data.confirm}


class SessionIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    starts_at: datetime
    external_url: str = ""

    @field_validator("external_url")
    @classmethod
    def url_valid(cls, v):
        return safe_url(v)


@app.get("/api/sessions")
def sessions(user=Depends(identity), db=Depends(db_session)):
    rows = []
    for s in db.scalars(select(EventSession).order_by(EventSession.starts_at)):
        responses = list(
            db.scalars(select(Engagement).where(Engagement.session_id == s.id))
        )
        mine = next(
            (r.going for r in responses if r.participant_id == user["id"]), None
        )
        rows.append(
            {
                **raw(s),
                "going": sum(r.going for r in responses),
                "not_going": sum(not r.going for r in responses),
                "my_response": mine,
            }
        )
    return rows


@app.post("/api/sessions")
def create_session(data: SessionIn, user=Depends(admin), db=Depends(db_session)):
    s = EventSession(**data.model_dump())
    db.add(s)
    commit(db)
    return raw(s)


class RSVP(BaseModel):
    going: bool


@app.post("/api/sessions/{id}/response")
def rsvp(id: str, data: RSVP, user=Depends(attendee), db=Depends(db_session)):
    get(db, EventSession, id)
    stmt = select(Engagement).where(
        Engagement.session_id == id, Engagement.participant_id == user["id"]
    )
    r = db.scalar(stmt)
    if r:
        r.going = data.going
    else:
        db.add(Engagement(session_id=id, participant_id=user["id"], going=data.going))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        r = db.scalar(stmt)
        r.going = data.going
        db.commit()
    return {"ok": True}


class PollIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    question: str = Field(min_length=1, max_length=2000)
    options: list[str] = Field(min_length=2, max_length=10)
    active: bool = True
    session_id: str | None = None

    @field_validator("options")
    @classmethod
    def options_valid(cls, v):
        if any(not x.strip() or len(x) > 300 for x in v) or len(set(v)) != len(v):
            raise ValueError("Provide distinct, nonempty options under 300 characters")
        return v


@app.post("/api/polls")
def create_poll(data: PollIn, user=Depends(admin), db=Depends(db_session)):
    if data.session_id:
        get(db, EventSession, data.session_id)
    p = Poll(**data.model_dump(exclude={"options"}))
    db.add(p)
    db.flush()
    for option in data.options:
        db.add(PollOption(poll_id=p.id, label=option))
    commit(db)
    return raw(p)


@app.get("/api/polls")
def polls(user=Depends(identity), db=Depends(db_session)):
    result = []
    for p in db.scalars(select(Poll).order_by(Poll.created_at)):
        if not p.active and user["role"] != "admin":
            continue
        votes = list(db.scalars(select(Vote).where(Vote.poll_id == p.id)))
        result.append(
            {
                **raw(p),
                "total": len(votes),
                "my_vote": next(
                    (v.option_id for v in votes if v.participant_id == user["id"]), None
                ),
                "options": [
                    {**raw(o), "count": sum(v.option_id == o.id for v in votes)}
                    for o in db.scalars(
                        select(PollOption).where(PollOption.poll_id == p.id)
                    )
                ],
            }
        )
    return result


class VoteIn(BaseModel):
    option_id: str


@app.post("/api/polls/{id}/vote")
def vote(id: str, data: VoteIn, user=Depends(attendee), db=Depends(db_session)):
    p = get(db, Poll, id)
    o = get(db, PollOption, data.option_id)
    if not p.active or o.poll_id != id:
        fail(422, "Poll is closed or option is invalid")
    db.add(Vote(poll_id=id, option_id=o.id, participant_id=user["id"]))
    commit(db)
    return {"ok": True}


class ActiveIn(BaseModel):
    active: bool


@app.patch("/api/polls/{id}")
def poll_active(id: str, data: ActiveIn, user=Depends(admin), db=Depends(db_session)):
    p = get(db, Poll, id)
    p.active = data.active
    db.commit()
    return raw(p)


class AnnouncementIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    message: str = Field(min_length=1, max_length=5000)
    published: bool = True


@app.get("/api/announcements")
def announcements(user=Depends(identity), db=Depends(db_session)):
    return [
        raw(a)
        for a in db.scalars(
            select(Announcement).order_by(Announcement.created_at.desc())
        )
        if a.published or user["role"] == "admin"
    ]


@app.post("/api/announcements")
def create_announcement(
    data: AnnouncementIn, user=Depends(admin), db=Depends(db_session)
):
    a = Announcement(**data.model_dump())
    db.add(a)
    commit(db)
    return raw(a)


@app.put("/api/announcements/{id}")
def edit_announcement(
    id: str, data: AnnouncementIn, user=Depends(admin), db=Depends(db_session)
):
    a = get(db, Announcement, id)
    for k, v in data.model_dump().items():
        setattr(a, k, v)
    db.commit()
    return raw(a)


@app.delete("/api/content/{kind}/{id}")
def delete_content(kind: str, id: str, user=Depends(admin), db=Depends(db_session)):
    model = {"session": EventSession, "poll": Poll, "announcement": Announcement}.get(
        kind
    )
    if not model:
        fail(404, "Unknown content")
    db.delete(get(db, model, id))
    commit(db)
    return {"ok": True}


@app.get("/api/analytics")
def analytics(user=Depends(staff), db=Depends(db_session)):
    count = lambda model: db.scalar(select(func.count()).select_from(model))
    total = count(Participant)
    checked = db.scalar(
        select(func.count())
        .select_from(Collection)
        .where(Collection.purpose == "registration")
    )
    counts = {
        p: db.scalar(
            select(func.count()).select_from(Collection).where(Collection.purpose == p)
        )
        for p in ("food", "gift", "masterclass", "dinner")
    }
    type_counts = {
        role: db.scalar(
            select(func.count())
            .select_from(Participant)
            .where(Participant.participant_type == role)
        )
        for role in PARTICIPANT_ROLES
    }
    registered = {
        key: db.scalar(
            select(func.count()).select_from(Participant).where(getattr(Participant, field) == True)
        )
        for key, field in (
            ("event", "registered_event"),
            ("masterclass", "registered_masterclass"),
            ("dinner", "registered_dinner"),
        )
    }
    leads = []
    for c in db.scalars(select(Company)):
        members = list(
            db.scalars(select(Participant).where(Participant.company_id == c.id))
        )
        stats = [
            {
                "name": m.first_name + " " + m.last_name,
                "contacts": db.scalar(
                    select(func.count())
                    .select_from(Connection)
                    .where(Connection.owner_id == m.id)
                ),
            }
            for m in members
        ]
        leads.append(
            {
                "company": c.company_name,
                "contacts": sum(m["contacts"] for m in stats),
                "members": stats,
            }
        )
    connections = list(db.scalars(select(Connection)))
    return {
        "total": total,
        "companies": count(Company),
        "delegates": type_counts["delegate"],
        "exhibitors": type_counts["exhibitor"],
        "sponsors": type_counts["sponsor"],
        "organising_committee": type_counts["organising_committee"],
        "speakers": type_counts["speaker"],
        "checked_in": checked,
        "not_checked_in": total - checked,
        "check_in_percentage": round(checked / total * 100, 1) if total else 0,
        "food": counts["food"],
        "gift": counts["gift"],
        "masterclass_checked_in": counts["masterclass"],
        "dinner_checked_in": counts["dinner"],
        "event_registered": registered["event"],
        "masterclass_registered": registered["masterclass"],
        "dinner_registered": registered["dinner"],
        "eligible": db.scalar(
            select(func.count())
            .select_from(Participant)
            .where(Participant.active == True)
        ),
        "connections": count(Connection),
        "scans": count(Scan),
        "unique_networking_participants": len(
            {p for c in connections for p in (c.owner_id, c.contact_id)}
        ),
        "unique_logins": db.scalar(
            select(func.count(func.distinct(LoginEvent.participant_id)))
        ),
        "exhibitor_leads": leads,
        "recent": [
            {
                "participant": get(db, Participant, c.participant_id).first_name
                + " "
                + get(db, Participant, c.participant_id).last_name,
                **raw(c),
            }
            for c in db.scalars(
                select(Collection).order_by(Collection.created_at.desc()).limit(10)
            )
        ],
    }


class LocalStorage:
    def save(self, data: bytes, name: str):
        (UPLOADS / name).write_bytes(data)
        return "/uploads/" + name


storage = LocalStorage()


@app.post("/api/uploads")
async def upload(file: UploadFile = File(...), user=Depends(identity)):
    from PIL import Image, ImageOps

    data = await file.read(5 * 1024 * 1024 + 1)
    if len(data) > 5 * 1024 * 1024:
        fail(413, "Maximum image size is 5 MB")
    try:
        img = Image.open(io.BytesIO(data))
        if img.format not in ("JPEG", "PNG", "WEBP"):
            fail(422, "Use a JPEG, PNG or WebP image")
        if img.width * img.height > 20_000_000:
            fail(422, "Image dimensions are too large")
        img = ImageOps.exif_transpose(img).convert("RGB")
        img.thumbnail((1200, 1200))
        out = io.BytesIO()
        img.save(out, format="JPEG", quality=85)
    except HTTPException:
        raise
    except Exception:
        fail(422, "Invalid image file")
    return {"url": storage.save(out.getvalue(), uid() + ".jpg")}

import os

os.environ["DEMO_MODE"] = "true"
os.environ["COOKIE_SECURE"] = "false"
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.models import Base, db_session, Participant, Company, Collection, Scan
from app.main import app, attempts
from app.seed import seed


@pytest.fixture()
def env():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )

    @event.listens_for(engine, "connect")
    def foreign_keys(conn, _):
        conn.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)
    factory = sessionmaker(engine, expire_on_commit=False)
    with factory() as db:
        seed(db)

    def override():
        with factory() as db:
            yield db

    app.dependency_overrides[db_session] = override
    attempts.clear()
    yield factory
    app.dependency_overrides.clear()
    engine.dispose()


def client(email="admin@asli-event.test", password="admin123", staff=True):
    c = TestClient(app)
    response = c.post(
        "/api/auth/login", json={"email": email, "password": password, "staff": staff}
    )
    assert response.status_code == 200, response.text
    return c


def person(c, email):
    return next(p for p in c.get("/api/participants").json() if p["email"] == email)


def test_participant_login_unknown_and_session(env):
    c = client("aarav@asli-event.test", "", False)
    assert c.get("/api/auth/me").json()["role"] == "delegate"
    assert c.post("/api/auth/logout").status_code == 200
    assert c.get("/api/auth/me").status_code == 401
    assert (
        c.post("/api/auth/login", json={"email": "unknown@example.com"}).status_code
        == 401
    )


def test_qr_lookup_unknown_inactive_authorization(env):
    admin = client()
    p = person(admin, "zoya@asli-event.test")
    ops = client("operations@asli-event.test", "operations123")
    assert (
        ops.post(
            "/api/scans", json={"qr_id": p["qr_id"], "scan_type": "registration"}
        ).json()["id"]
        == p["id"]
    )
    assert (
        ops.post("/api/scans", json={"qr_id": "junk", "scan_type": "food"}).status_code
        == 422
    )
    assert (
        ops.post(
            "/api/scans", json={"qr_id": "participant:unknown", "scan_type": "food"}
        ).status_code
        == 404
    )
    attendee = client("aarav@asli-event.test", "", False)
    assert (
        attendee.post(
            "/api/scans", json={"qr_id": p["qr_id"], "scan_type": "food"}
        ).status_code
        == 403
    )
    p["active"] = False
    assert admin.put("/api/participants/" + p["id"], json=p).status_code == 200
    assert (
        ops.post(
            "/api/scans", json={"qr_id": p["qr_id"], "scan_type": "food"}
        ).status_code
        == 403
    )


@pytest.mark.parametrize("purpose", ["registration", "food", "gift"])
def test_collections_are_idempotent(env, purpose):
    c = client()
    p = person(c, "zoya@asli-event.test")
    payload = {"participant_id": p["id"], "purpose": purpose}
    first = c.post("/api/collections", json=payload)
    again = c.post("/api/collections", json=payload)
    assert first.status_code == again.status_code == 200
    assert first.json()["already_processed"] == False
    assert again.json()["already_processed"] == True
    assert first.json()["id"] == again.json()["id"]
    assert first.json()["created_at"] == again.json()["created_at"]


def test_contacts_reference_live_profile_and_no_self(env):
    admin = client()
    p = person(admin, "zoya@asli-event.test")
    a = client("aarav@asli-event.test", "", False)
    assert (
        a.post(
            "/api/scans", json={"qr_id": p["qr_id"], "scan_type": "networking"}
        ).status_code
        == 200
    )
    body = {"contact_id": p["id"], "source": "qr_scan"}
    assert not a.post("/api/contacts", json=body).json()["already_added"]
    assert a.post("/api/contacts", json=body).json()["already_added"]
    assert (
        a.post(
            "/api/contacts", json={"contact_id": a.get("/api/auth/me").json()["id"]}
        ).status_code
        == 422
    )
    p["phone"] = "+91 98765 43210"
    qr = p["qr_id"]
    r = admin.put("/api/participants/" + p["id"], json=p)
    assert r.status_code == 200 and r.json()["qr_id"] == qr
    contact = next(
        x for x in a.get("/api/contacts").json() if x["participant"]["id"] == p["id"]
    )
    assert contact["participant"]["phone"] == p["phone"]
    assert "qr_id" not in contact["participant"]


def test_deletion_authorized_only_admin(env):
    admin = client()
    p = person(admin, "aarav@asli-event.test")
    ops = client("operations@asli-event.test", "operations123")
    assert ops.delete("/api/participants/" + p["id"]).status_code == 403
    assert admin.delete("/api/participants/" + p["id"]).status_code == 200
    assert admin.get("/api/participants/" + p["id"]).status_code == 404


def test_company_contacts_aggregate_and_directory_add(env):
    admin = client()
    a = client("priya@asli-event.test", "", False)
    b = client("rohan@asli-event.test", "", False)
    all_a = a.get("/api/contacts?company=true").json()
    all_b = b.get("/api/contacts?company=true").json()
    assert len(all_a) == len(all_b) == 3
    assert {"Priya Sharma", "Rohan Verma", "Tara Joshi"} == {
        r["collected_by"] for r in all_a
    }
    assert len(a.get("/api/contacts").json()) == 1
    delegate = client("aarav@asli-event.test", "", False)
    company = delegate.get("/api/companies").json()[0]
    member = delegate.get("/api/companies/" + company["id"]).json()["members"][0]
    assert (
        delegate.post(
            "/api/contacts",
            json={"contact_id": member["id"], "source": "exhibitor_directory"},
        ).status_code
        == 200
    )
    assert delegate.get("/api/contacts?company=true").status_code == 403


def test_csv_500_preview_errors_and_permanent_qr(env):
    c = client()
    before = len(c.get("/api/participants").json())
    text = "email,first_name,last_name\n" + "".join(
        f"guest{i}@example.com,Guest,{i}\n" for i in range(500)
    )
    preview = c.post("/api/import", json={"csv": text}).json()
    assert preview["summary"] == {
        "imported": 500,
        "updated": 0,
        "skipped": 0,
        "errors": 0,
    }
    assert len(c.get("/api/participants").json()) == before
    result = c.post("/api/import", json={"csv": text, "confirm": True}).json()
    assert result["summary"]["imported"] == 500
    p = person(c, "guest1@example.com")
    result = c.post(
        "/api/import",
        json={
            "csv": "email,first_name,phone\nguest1@example.com,Updated,12345\nguest1@example.com,Duplicate,\nbad,Invalid,\n",
            "update_existing": True,
            "confirm": True,
        },
    ).json()
    assert result["summary"]["updated"] == 1 and result["summary"]["errors"] == 2
    updated = person(c, "guest1@example.com")
    assert updated["qr_id"] == p["qr_id"]
    assert updated["phone"] == "12345"


def test_profile_cannot_escalate_and_opt_in(env):
    admin = client()
    p = person(admin, "aarav@asli-event.test")
    a = client("aarav@asli-event.test", "", False)
    p.update(
        {
            "participant_type": "exhibitor",
            "email": "changed@example.com",
            "directory_opt_in": False,
        }
    )
    r = a.put("/api/participants/" + p["id"], json=p)
    assert r.status_code == 200
    assert (
        r.json()["participant_type"] == "delegate"
        and r.json()["email"] == "aarav@asli-event.test"
    )
    b = client("ananya@asli-event.test", "", False)
    assert p["id"] not in [x["id"] for x in b.get("/api/participants").json()]


def test_polls_once_and_session_response(env):
    a = client("aarav@asli-event.test", "", False)
    p = a.get("/api/polls").json()[0]
    data = {"option_id": p["options"][0]["id"]}
    assert a.post("/api/polls/" + p["id"] + "/vote", json=data).status_code == 200
    assert a.post("/api/polls/" + p["id"] + "/vote", json=data).status_code == 409
    s = a.get("/api/sessions").json()[0]
    assert (
        a.post(
            "/api/sessions/" + s["id"] + "/response", json={"going": False}
        ).status_code
        == 200
    )
    assert a.get("/api/sessions").json()[0]["my_response"] == False


def test_csrf_upload_and_auth_boundaries(env):
    a = client("aarav@asli-event.test", "", False)
    assert (
        a.post(
            "/api/auth/logout", headers={"Origin": "https://evil.example"}
        ).status_code
        == 403
    )
    assert a.get("/api/analytics").status_code == 403
    assert (
        a.post(
            "/api/uploads", files={"file": ("x.svg", b"<svg/>", "image/svg+xml")}
        ).status_code
        == 422
    )
    assert TestClient(app).get("/api/participants").status_code == 401


def test_company_fk_and_exhibitor_company_scope(env):
    admin = client()
    companies = admin.get("/api/companies").json()
    c = companies[0]
    assert admin.delete("/api/companies/" + c["id"]).status_code == 409
    a = client("priya@asli-event.test", "", False)
    own = a.get("/api/auth/me").json()["company_id"]
    other = next(c for c in companies if c["id"] != own)
    assert a.put("/api/companies/" + other["id"], json=other).status_code == 403


def test_company_crud_tags_and_validation(env):
    c = client()
    r = c.post(
        "/api/companies",
        json={
            "company_name": "Test Company",
            "services": ["New dynamic tag", "Wellness"],
        },
    )
    assert r.status_code == 200
    company = r.json()
    company["services"] = ["Another tag"]
    company["description"] = "Updated description"
    assert c.put("/api/companies/" + company["id"], json=company).json()[
        "services"
    ] == ["Another tag"]
    assert (
        c.post(
            "/api/companies",
            json={"company_name": "Bad", "website": "javascript:alert(1)"},
        ).status_code
        == 422
    )
    assert c.delete("/api/companies/" + company["id"]).status_code == 200


def test_logout_preserves_login_analytics(env):
    a = client("aarav@asli-event.test", "", False)
    a.post("/api/auth/logout")
    assert client().get("/api/analytics").json()["unique_logins"] == 1


def test_database_unique_constraints_hold_under_race(tmp_path, env):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    engine = create_engine(
        "sqlite:///" + str(tmp_path / "race.db"),
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(engine, expire_on_commit=False)
    with factory() as db:
        seed(db)

    def override():
        with factory() as db:
            yield db

    app.dependency_overrides[db_session] = override
    a = client()
    b = client("operations@asli-event.test", "operations123")
    p = person(a, "zoya@asli-event.test")
    barrier = Barrier(2)

    def collect(c):
        barrier.wait()
        return c.post(
            "/api/collections", json={"participant_id": p["id"], "purpose": "food"}
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(collect, c) for c in (a, b)]
        responses = [f.result() for f in futures]
    assert all(r.status_code == 200 for r in responses)
    assert len({r.json()["id"] for r in responses}) == 1
    assert sorted(r.json()["already_processed"] for r in responses) == [False, True]
    engine.dispose()

def test_live_search_full_name_email_both_roles(env):
    admin=client()
    for query in ['Aarav Mehta','aarav@asli-event.test','  Aarav   Mehta ']:
        rows=admin.get('/api/people/search',params={'q':query}).json()
        assert len(rows)==1 and rows[0]['email']=='aarav@asli-event.test'
    assert admin.get('/api/people/search?q=a').json()==[]
    assert admin.get('/api/people/search?q=doesnotexist').json()==[]
    for email in ['aarav@asli-event.test','priya@asli-event.test']:
        user=client(email,'',False)
        rows=user.get('/api/people/search?q=Dev%20Kapoor').json()
        assert len(rows)==1 and 'qr_id' not in rows[0]
        assert user.post('/api/contacts',json={'contact_id':rows[0]['id'],'source':'manual/add-contact'}).status_code==200
        assert user.get('/api/people/search',params={'q':email}).json()==[]
    p=person(admin,'dev@asli-event.test');p['active']=False
    admin.put('/api/participants/'+p['id'],json=p)
    assert admin.get('/api/people/search?q=dev@asli-event.test').json()==[]

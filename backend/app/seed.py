import os
from datetime import datetime, timezone
from sqlalchemy import select
from .models import *
from .main import password_hash


def seed(db):
    if db.scalar(select(Staff.id)):
        return
    if os.getenv("DEMO_MODE", "false").lower() != "true":
        raise RuntimeError("Demo seed requires DEMO_MODE=true")
    for email, password, role in [
        (
            os.getenv("ADMIN_EMAIL", "admin@asli-event.test"),
            os.getenv("ADMIN_PASSWORD", "admin123"),
            "admin",
        ),
        (
            os.getenv("OPS_EMAIL", "operations@asli-event.test"),
            os.getenv("OPS_PASSWORD", "operations123"),
            "operations",
        ),
        (
            os.getenv("OPS2_EMAIL", "operations2@asli-event.test"),
            os.getenv("OPS2_PASSWORD", "operations123"),
            "operations",
        ),
    ]:
        db.add(
            Staff(email=email.lower(), password_hash=password_hash(password), role=role)
        )
    db.flush()
    staff = db.scalar(select(Staff).where(Staff.role == "operations"))
    companies = []
    for i, (name, description, tags) in enumerate(
        [
            (
                "Evergrove Living",
                "Thoughtfully designed communities for independent, connected senior living.",
                ["Senior Living", "Real Estate"],
            ),
            (
                "Carebridge Health",
                "Connected care services that support wellbeing at home and in the community.",
                ["Healthcare", "Wellness"],
            ),
            (
                "Silverline Technologies",
                "Practical technology that helps care teams spend more time with people.",
                ["Technology", "Healthcare"],
            ),
        ]
    ):
        c = Company(
            company_name=name,
            description=description,
            booth_number=f"A0{i + 1}",
            services=tags,
        )
        db.add(c)
        db.flush()
        companies.append(c)
    people = []
    for i, (first, last, org) in enumerate(
        [
            ("Aarav", "Mehta", "Willow Communities"),
            ("Ananya", "Rao", "Bloom Care Collective"),
            ("Dev", "Kapoor", "Horizon Ventures"),
            ("Isha", "Nair", "Wellpath Advisors"),
            ("Karan", "Shah", "Cedar Living"),
            ("Meera", "Iyer", "BrightAge Foundation"),
            ("Nikhil", "Das", "Oakwell Partners"),
            ("Riya", "Sen", "Lifewell Studio"),
            ("Vikram", "Bose", "Tomorrow Living"),
            ("Zoya", "Khan", "Springcare Network"),
        ]
    ):
        p = Participant(
            first_name=first,
            last_name=last,
            email=first.lower() + "@asli-event.test",
            organisation=org,
            designation=["Founder", "Director", "Head of Partnerships"][i % 3],
            phone=f"+91 90000 10{i:03}",
            category=["Senior Living", "Healthcare", "Wellness"][i % 3],
            directory_opt_in=i % 3 != 2,
        )
        db.add(p)
        db.flush()
        people.append(p)
    for i, (first, last) in enumerate(
        [
            ("Priya", "Sharma"),
            ("Rohan", "Verma"),
            ("Tara", "Joshi"),
            ("Aditya", "Seth"),
            ("Diya", "Patel"),
            ("Manav", "Reddy"),
            ("Neha", "Singh"),
            ("Sahil", "Jain"),
            ("Veda", "Menon"),
        ]
    ):
        c = companies[i // 3]
        p = Participant(
            first_name=first,
            last_name=last,
            email=first.lower() + "@asli-event.test",
            organisation=c.company_name,
            designation=["Partnerships Lead", "Sales Director", "Community Manager"][
                i % 3
            ],
            participant_type="exhibitor",
            company_id=c.id,
            booth_number=c.booth_number,
            phone=f"+91 90000 20{i:03}",
        )
        db.add(p)
        db.flush()
        people.append(p)
    for p in people[:8]:
        db.add(
            Collection(participant_id=p.id, purpose="registration", scanned_by=staff.id)
        )
    for p in people[:4]:
        db.add(Collection(participant_id=p.id, purpose="food", scanned_by=staff.id))
    for p in people[:2]:
        db.add(Collection(participant_id=p.id, purpose="gift", scanned_by=staff.id))
    for owner, contact in [
        (0, 1),
        (0, 10),
        (10, 0),
        (11, 1),
        (12, 3),
        (13, 4),
        (16, 5),
    ]:
        db.add(
            Connection(
                owner_id=people[owner].id,
                contact_id=people[contact].id,
                source="qr_scan",
            )
        )
        db.add(
            Scan(
                participant_id=people[contact].id,
                scanner_participant_id=people[owner].id,
                scan_type="networking",
            )
        )
    for i, title in enumerate(
        [
            "Demo: Building connected communities",
            "Demo: Care, innovation and the next chapter",
            "Demo: Partnerships for healthy ageing",
        ]
    ):
        s = EventSession(
            title=title,
            starts_at=datetime(2026, 9, 29, 10 + i, 0, tzinfo=timezone.utc),
            external_url="https://annualconclave.asli.org.in/",
        )
        db.add(s)
        db.flush()
        for p in people[:5]:
            db.add(Engagement(session_id=s.id, participant_id=p.id, going=True))
    for title, question, options in [
        (
            "Community priorities",
            "Which area would you most like to explore?",
            ["Senior living", "Connected healthcare", "AgeTech"],
        ),
        (
            "Making connections",
            "What brings you to the conclave?",
            ["Partnerships", "Learning", "Industry connections"],
        ),
    ]:
        poll = Poll(title=title, question=question)
        db.add(poll)
        db.flush()
        for label in options:
            db.add(PollOption(poll_id=poll.id, label=label))
    db.add_all(
        [
            Announcement(
                title="Welcome to your event companion",
                message="Your badge is ready. Keep it handy for registration, meals and gifting.",
            ),
            Announcement(
                title="Make your next connection",
                message="Explore the exhibitor directory and connect with teams before you meet. All people and companies in this demo are fictional.",
            ),
        ]
    )
    db.commit()


if __name__ == "__main__":
    with DB() as db:
        seed(db)

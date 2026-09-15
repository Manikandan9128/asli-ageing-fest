"""Wipe all data so `app.seed` can repopulate a fresh demo database.

Refuses to run unless DEMO_MODE=true, as a safety rail against accidentally
wiping a production database that holds real registrant data.
"""

import os
from sqlalchemy import delete
from .models import (
    DB,
    LoginSession,
    LoginEvent,
    Collection,
    Connection,
    Scan,
    Engagement,
    Vote,
    PollOption,
    Poll,
    EventSession,
    Announcement,
    Participant,
    Company,
    Staff,
)


def main():
    if os.getenv("DEMO_MODE", "false").lower() != "true":
        raise RuntimeError("Refusing to reset data outside DEMO_MODE")
    with DB() as db:
        for model in (
            LoginSession,
            LoginEvent,
            Collection,
            Connection,
            Scan,
            Engagement,
            Vote,
            PollOption,
            Poll,
            EventSession,
            Announcement,
            Participant,
            Company,
            Staff,
        ):
            db.execute(delete(model))
        db.commit()


if __name__ == "__main__":
    main()

"""Create/update configured staff accounts without demo participants."""

import os
from sqlalchemy import select, delete
from .models import DB, Staff, LoginSession
from .main import password_hash


def main():
    with DB() as db:
        for prefix, role in [
            ("ADMIN", "admin"),
            ("OPS", "operations"),
            ("OPS2", "operations"),
        ]:
            email = os.getenv(prefix + "_EMAIL")
            password = os.getenv(prefix + "_PASSWORD")
            if not email or not password:
                if prefix == "OPS2":
                    continue
                raise RuntimeError(f"Set {prefix}_EMAIL and {prefix}_PASSWORD")
            if os.getenv("DEMO_MODE", "false").lower() != "true" and len(password) < 12:
                raise RuntimeError(
                    "Production staff passwords must contain at least 12 characters"
                )
            user = db.scalar(select(Staff).where(Staff.email == email.lower()))
            if user:
                user.password_hash = password_hash(password)
                user.role = role
                db.execute(delete(LoginSession).where(LoginSession.staff_id == user.id))
            else:
                db.add(
                    Staff(
                        email=email.lower(),
                        password_hash=password_hash(password),
                        role=role,
                    )
                )
        db.commit()


if __name__ == "__main__":
    main()

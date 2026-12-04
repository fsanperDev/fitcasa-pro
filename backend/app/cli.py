"""Command line helpers.

    python -m app.cli create-admin <usuario>      (pide la contraseña)
    python -m app.cli promote <usuario>
"""
from __future__ import annotations

import getpass
import sys

from sqlalchemy import select

from .database import Base, SessionLocal, engine
from .models import User
from .security import hash_password


def main(argv: list[str]) -> int:
    if len(argv) != 2 or argv[0] not in {"create-admin", "promote"}:
        print(__doc__)
        return 1
    cmd, username = argv
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.username == username))
        if cmd == "promote":
            if not user:
                print("Usuario no encontrado")
                return 1
            user.role = "admin"
        else:
            if user:
                print("Ese usuario ya existe; usa 'promote'")
                return 1
            pw = getpass.getpass("Contraseña (mín. 6): ")
            if len(pw) < 6 or pw != getpass.getpass("Repite la contraseña: "):
                print("Contraseña no válida o no coincide")
                return 1
            db.add(User(username=username, password_hash=hash_password(pw), role="admin"))
        db.commit()
    print(f"OK: {username} es administrador")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

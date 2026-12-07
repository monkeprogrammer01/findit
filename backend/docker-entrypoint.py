"""Готовит папку фото и запускает процесс от пользователя findit.

Render монтирует постоянный диск от root. Без смены владельца при старте
загрузка фото на этот диск не проходит: в образе процесс работает как uid 1000.
"""

import os
import sys
from pathlib import Path

UID = 1000
GID = 1000


def photo_dir() -> Path:
    configured = os.environ.get("FINDIT_PHOTO_STORAGE_DIR", "storage/photos")
    path = Path(configured)
    if not path.is_absolute():
        path = Path("/app") / path
    return path


def take_ownership(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)
    # Владелец нужен и у самой папки фото, и у точки монтирования над ней.
    root = path.parent if path.parent not in {Path("/"), Path("/app")} else path
    for item in [root, *root.rglob("*")]:
        os.chown(item, UID, GID)


def main() -> None:
    if os.geteuid() == 0:
        take_ownership(photo_dir())
        os.initgroups("findit", GID)
        os.setgid(GID)
        os.setuid(UID)
    os.execvp(sys.argv[1], sys.argv[1:])


if __name__ == "__main__":
    main()

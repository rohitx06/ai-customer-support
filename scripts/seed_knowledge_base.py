from pathlib import Path

from app import db


def parse(path: Path) -> list[tuple[str, str, str]]:
    """Split a section file into (section, title, content) rows, one per ## heading."""
    entries = []
    for block in path.read_text(encoding="utf-8").split("\n## ")[1:]:
        title, _, content = block.partition("\n")
        entries.append((path.stem, title.strip(), content.strip()))
    return entries


def main() -> None:
    directory = Path(__file__).resolve().parents[1] / "knowledge_base"
    paths = sorted(directory.glob("*.md"))
    if not paths:
        raise SystemExit(f"No knowledge base files found in {directory}")

    sections = [(path.stem, parse(path)) for path in paths]
    with db.connect() as conn, conn.transaction():
        with conn.cursor() as cursor:
            for _, rows in sections:
                cursor.executemany(
                    """
                    insert into knowledge_base (section, title, content) values (%s, %s, %s)
                    on conflict (section, title) do update
                      set content = excluded.content, updated_at = now()
                    """,
                    rows,
                )
    for section, rows in sections:
        print(f"{section}: {len(rows)} entries")


if __name__ == "__main__":
    main()

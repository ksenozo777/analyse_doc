"""Atomic replacement and consistent reads of the local SQLite snapshot."""
from contextlib import closing, contextmanager
import json
import sqlite3


@contextmanager
def open_database(path, *, read_only=False):
    uri = path.resolve().as_uri() + ("?mode=ro" if read_only else "")
    with closing(sqlite3.connect(uri, uri=True)) as conn:
        conn.execute("PRAGMA foreign_keys=ON")
        yield conn


def ensure_schema(db):
    db.execute("PRAGMA foreign_keys=ON")
    db.executescript("""
        CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY, year INTEGER NOT NULL, payload TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS initiatives (
            id TEXT PRIMARY KEY, start_year INTEGER, status TEXT NOT NULL, payload TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS evidence (
            document TEXT REFERENCES documents(id), initiative TEXT REFERENCES initiatives(id),
            PRIMARY KEY(document,initiative));
    """)


def replace_snapshot(db, docs, records):
    # Replace the three tables in one transaction. Validation failures retain the previous edition.
    with db:
        db.execute("DELETE FROM evidence")
        db.execute("DELETE FROM initiatives")
        db.execute("DELETE FROM documents")
        db.executemany("INSERT INTO documents VALUES (?,?,?)",
                       [(k,v["year"],json.dumps(v,ensure_ascii=False)) for k,v in docs.items()])
        db.executemany("INSERT INTO initiatives VALUES (?,?,?,?)",
                       [(k,v["year"],v["status"],json.dumps(v,ensure_ascii=False)) for k,v in records.items()])
        db.executemany("INSERT INTO evidence VALUES (?,?)",
                       [(k,i) for k,v in docs.items() for i in v["initiatives"]])


def read_snapshot(db):
    # Counting independently avoids multiplication on many-to-many joins.
    db.execute("BEGIN")
    try:
        by_doc = dict(db.execute("SELECT year, count(*) FROM documents GROUP BY year"))
        by_start = dict(db.execute("SELECT start_year,count(*) FROM initiatives WHERE status='count' GROUP BY start_year"))
        docs = [json.loads(p) for p, in db.execute("SELECT payload FROM documents ORDER BY year,id")]
        records = [json.loads(p) for p, in db.execute("""SELECT payload FROM initiatives
            ORDER BY CASE status WHEN 'count' THEN 1 WHEN 'review' THEN 2 ELSE 3 END,start_year,id""")]
    finally:
        db.rollback()
    return by_doc, by_start, docs, records

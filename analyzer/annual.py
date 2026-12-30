"""Document-level audit and launch-year counts. No inferred start dates."""
from collections import Counter, defaultdict
from datetime import date, timedelta
from hashlib import sha256
from pathlib import Path
from urllib.parse import urldefrag, urlsplit
import argparse
import csv
import json
import re
import sqlite3

ROOT = Path(__file__).resolve().parent
DATA = ROOT.parent / "outputs" / "data"
DATABASE = DATA / "annual.sqlite"
YEARS = range(2019, 2027)
SHEETS = ("Министерства Японии", "Другие издатели")


def load(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def as_date(value):
    if isinstance(value, (int, float)):
        value = (date(1899, 12, 30) + timedelta(days=value)).isoformat()
    value = str(value).strip()
    if not re.fullmatch(r"\d{4}(-\d\d(-\d\d)?)?", value):
        raise ValueError(f"Недопустимая дата {value}")
    parts = list(map(int, value.split("-")))
    dt = date(*(parts+[1, 1])[:3])
    if dt.year not in YEARS:
        raise ValueError(f"За пределами периода: {value}")
    return value, dt.year


def coverage(code, url, registry):
    base = urldefrag(url).url
    cached = ROOT/"data"/"sources"/(sha256(base.encode()).hexdigest()+".json")
    entry = load(cached) if cached.exists() else {}
    online = registry.get("access", {}).get(code, {})
    if entry.get("status") == "text" and "warp.ndl.go.jp" not in base:
        return "Текст извлечён"
    if online.get("url") == url:
        return {"web":"Веб-версия", "snippet":"Фрагмент в поиске", "text":"Текст извлечён"}[online["method"]]
    return "Проверить оригинал"


def check_url(url):
    if urlsplit(url).scheme not in {"https","http"} or not urlsplit(url).hostname:
        raise ValueError(f"Некорректная ссылка {url}")
    return url


def validate(tabs, registry):
    if len(tabs) != 3:
        raise ValueError("Нужны указатель и два листа документов")
    groups = {r[0]:r[1] for r in tabs[0][1:]}
    if len(groups) != len(tabs[0])-1 or "" in groups:
        raise ValueError("Повтор или пропуск кода группы")
    docs, records = {}, {}
    links = defaultdict(list)
    for sheet, table in zip(SHEETS,tabs[1:]):
        if table[0][5:7] != ["Код группы","Код документа"]:
            raise ValueError(f"Проверьте заголовки {sheet}")
        for row in table[1:]:
            dt, title, summary, url, kind, codes, uid, publisher, field, location = row
            if not uid or uid in docs:
                raise ValueError(f"Повтор или пропуск кода документа {uid}")
            codes = codes.split(" / ")
            if not set(codes).issubset(groups):
                raise ValueError(f"Нет группы в указателе: {uid}")
            dt, year = as_date(dt)
            alt = registry.get("links",{}).get(uid)
            docs[uid] = dict(id=uid, date=dt, year=year, title=title, summary=summary,
                             url=check_url(url), kind=kind, groups=codes, publisher=publisher,
                             field=field, location=location, sheet=sheet,
                             note=registry.get("notes",{}).get(uid,""),
                             access=coverage(uid,url,registry), alt=check_url(alt) if alt else "")
    if not docs:
        raise ValueError("Нет документов")
    for item in registry["initiatives"]:
        key, status, year = item["id"], item["status"], item["year"]
        if not key or key in records or not item["name"] or not item["note"]:
            raise ValueError(f"Повтор или неполная запись {key}")
        if year is not None and type(year) is not int:
            raise ValueError(f"Год запуска должен быть целым числом: {key}")
        if not ((status=="count" and year in YEARS) or
                (status=="earlier" and (year is None or 0 < year < YEARS.start)) or
                (status=="review" and year is None)):
            raise ValueError(f"Несогласованный статус и год: {key}")
        if item.get("reference"):
            check_url(item["reference"])
        ids = item["documents"]
        if len(set(ids)) != len(ids) or set(ids)-docs.keys() or item["source"] not in ids:
            raise ValueError(f"Проверьте ссылки на документы: {key}")
        records[key] = item
        for uid in ids:
            links[uid].append(key)
    context = registry["context"]
    missing = docs.keys() - links.keys() - context.keys()
    conflicts = (context.keys() & links.keys()) | (context.keys()-docs.keys())
    if missing or conflicts or not all(context.values()):
        raise ValueError(f"Нужна сверка. Без решения: {sorted(missing)}. Конфликты: {sorted(conflicts)}")
    for uid, doc in docs.items():
        doc.update(initiatives=links[uid], context=context.get(uid,""))
    return docs, records


def build(db, tabs, registry):
    docs, records = validate(tabs, registry)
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


def study_period(docs, records):
    starts = [i for i in records if i["status"] == "count"]
    # Boundary years require a manual decision. Do not invent missing months.
    if any(i["year"] in (2019, 2026) and type(i.get("inStudy")) is not bool for i in starts):
        return None
    if any(d["year"] in (2019, 2026) and len(d["date"]) < 7 for d in docs):
        return None
    outside = [d for d in docs if not "2019-06" <= d["date"][:7] <= "2026-10"]
    excluded = [i for i in starts if i["year"] in (2019, 2026) and not i["inStudy"]]
    dc = Counter(d["year"] for d in docs if d not in outside)
    sc = Counter(i["year"] for i in starts if i not in excluded)
    return dict(annual=[dict(year=y, documents=dc[y], starts=sc[y]) for y in YEARS],
                documents=[d["id"] for d in outside], starts=[i["id"] for i in excluded])


def report(db):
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
    annual = [dict(year=y,documents=by_doc.get(y,0),starts=by_start.get(y,0)) for y in YEARS]
    return dict(annual=annual,documents=docs,initiatives=records,study=study_period(docs, records),
                coverage=Counter(r["access"] for r in docs),status=Counter(r["status"] for r in records),
                context=sum(bool(r["context"]) for r in docs))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command",choices=["check","build","report"])
    parser.add_argument("--xlsx",type=Path)
    parser.add_argument("--registry",type=Path,default=DATA/"registry.json")
    args = parser.parse_args()
    if args.command=="report":
        with sqlite3.connect(DATABASE.as_uri()+"?mode=ro",uri=True) as db:
            print(json.dumps(report(db)))
        return
    if args.xlsx:
        from excel import read_book
        tabs = read_book(args.xlsx)
    else:
        tabs = load(DATA/"sources.json")
    registry = load(args.registry)
    if args.command=="check":
        docs, records = validate(tabs,registry)
        print(len(docs),len(records),Counter(d["access"] for d in docs.values()))
        return
    DATA.mkdir(parents=True,exist_ok=True)
    with sqlite3.connect(DATABASE) as db:
        build(db,tabs,registry)
        result=report(db)
    (DATA/"report.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf8")
    with (DATA/"annual.csv").open("w", encoding="utf-8-sig", newline="") as out:
        writer = csv.writer(out, delimiter=";")
        writer.writerow(["Период", "Год", "Документы", "Запуски инициатив"])
        for label, scope in [("2019–2026", result), ("06.2019–10.2026", result["study"])]:
            if scope:
                writer.writerows((label, x["year"], x["documents"], x["starts"]) for x in scope["annual"])
    print(result["annual"], result["status"],result["context"])


if __name__=="__main__":
    main()

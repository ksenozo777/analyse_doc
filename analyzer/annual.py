"""Document-level audit and launch-year counts. No inferred start dates."""
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlsplit
import argparse
from tempfile import TemporaryDirectory
from shutil import copyfile
import csv
import json
import re
from db import ensure_schema, open_database, read_snapshot, replace_snapshot

ROOT = Path(__file__).resolve().parent
DATA = ROOT.parent / "outputs" / "data"
DATABASE = DATA / "annual.sqlite"
YEARS = range(2019, 2027)
SHEETS = ("Министерства Японии", "Другие издатели")


GROUP_HEADER = ["Код группы", "Проект или направление", "Связь между документами"]
DOC_HEADER = ["Дата", "Название", "Краткое описание", "Источник", "Вид документа",
              "Код группы", "Код документа", "Издатель", "Тематика", "Упомянутые страны"]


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
    online = registry.get("access", {}).get(code, {})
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
    if not tabs[0] or tabs[0][0] != GROUP_HEADER:
        raise ValueError("Проверьте заголовки указателя")
    groups = {r[0]:r[1] for r in tabs[0][1:]}
    if len(groups) != len(tabs[0])-1 or "" in groups:
        raise ValueError("Повтор или пропуск кода группы")
    docs, records = {}, {}
    links = defaultdict(list)
    for sheet, table in zip(SHEETS,tabs[1:]):
        if not table or table[0] != DOC_HEADER:
            raise ValueError(f"Проверьте заголовки {sheet}")
        for row in table[1:]:
            dt, title, summary, url, kind, codes, uid, publisher, field, location = row
            if not uid or uid in docs:
                raise ValueError(f"Повтор или пропуск кода документа {uid}")
            codes = codes.split(" / ")
            if not set(codes).issubset(groups):
                raise ValueError(f"Нет группы в указателе: {uid}")
            dt, year = as_date(dt)
            if year in (2019, 2026) and len(dt) < 7:
                raise ValueError(f"Уточните месяц документа {uid}")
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
        if item.get("scope") not in ("Вьетнам", "Сингапур", "АСЕАН", "Другие форматы"):
            raise ValueError(f"Недопустимый scope: {key}")
        if year is not None and type(year) is not int:
            raise ValueError(f"Год запуска должен быть целым числом: {key}")
        if not ((status=="count" and year in YEARS) or
                (status=="earlier" and (year is None or 0 < year < YEARS.start)) or
                (status=="review" and year is None) or
                (status=="supplement" and (year is None or 0 < year <= YEARS[-1]))):
            raise ValueError(f"Несогласованный статус и год: {key}")
        if ("inStudy" in item or (status=="count" and year in (2019, 2026))) and type(item.get("inStudy")) is not bool:
            raise ValueError(f"Укажите inStudy как true или false для {key}")
        if item.get("reference"):
            check_url(item["reference"])
        ids = item["documents"]
        if len(set(ids)) != len(ids) or set(ids)-docs.keys() or item["source"] not in ids:
            raise ValueError(f"Проверьте ссылки на документы: {key}")
        participation = item.get("participation", {})
        if not isinstance(participation, dict):
            raise ValueError(f"Проверьте участие стран: {key}")
        indirect = item.get("contextLinks", {})
        if (not isinstance(indirect, dict) or set(indirect)-set(ids) or item["source"] in indirect
                or any(not isinstance(v, str) or not v.strip() for v in indirect.values())):
            raise ValueError(f"Проверьте тематические связи: {key}")
        basis = item.get("basisLinks", {})
        if (not isinstance(basis, dict) or set(basis)-set(ids) or set(basis) & set(indirect)
                or item["source"] in basis or any(source not in ids or source in indirect
                or source in basis for source in basis.values())):
            raise ValueError(f"Проверьте нормативные источники: {key}")
        if status == "supplement" and (participation or "inStudy" in item or
                (year is None and not item.get("eventDate"))):
            raise ValueError(f"Проверьте смежную инициативу: {key}")
        if "knownBy" in item and (status != "earlier" or year is not None
                or type(item["knownBy"]) is not int or not 0 < item["knownBy"] < YEARS.start):
            raise ValueError(f"Проверьте верхнюю границу года запуска: {key}")
        if "eventDate" in item and (status not in ("review", "supplement") or not item.get("event")
                or item["eventDate"] != docs[item["source"]]["date"]):
            raise ValueError(f"Проверьте дату события: {key}")
        for country, evidence in participation.items():
            error = f"Проверьте участие страны: {key}, {country}"
            if (country not in ("Вьетнам", "Сингапур") or not isinstance(evidence, dict)
                    or evidence.get("source") not in ids or evidence["source"] in indirect or evidence["source"] in basis
                    or not isinstance(evidence.get("role"), str)
                    or not evidence["role"].strip() or not isinstance(evidence.get("date"), str)
                    or evidence["date"] != evidence["date"].strip()):
                raise ValueError(error)
            try:
                as_date(evidence["date"])  # YYYY, YYYY-MM or YYYY-MM-DD
            except ValueError as exc:
                raise ValueError(error) from exc
        records[key] = item
        for uid in ids:
            links[uid].append(key)
    context = registry["context"]
    if registry.get("requireLinks") and context:
        raise ValueError(f"Нужна привязка документов к инициативам: {sorted(context)}")
    missing = docs.keys() - links.keys() - context.keys()
    conflicts = (context.keys() & links.keys()) | (context.keys()-docs.keys())
    if missing or conflicts or not all(context.values()):
        raise ValueError(f"Нужна сверка. Без решения: {sorted(missing)}. Конфликты: {sorted(conflicts)}")
    audit = registry.get("audit", {})
    if not isinstance(audit, dict) or set(audit)-docs.keys():
        raise ValueError("Проверьте коды повторной сверки")
    for uid, doc in docs.items():
        reasons = {k: records[k]["contextLinks"][uid] for k in links[uid]
                   if uid in records[k].get("contextLinks", {})}
        basis = {k: records[k]["basisLinks"][uid] for k in links[uid]
                 if uid in records[k].get("basisLinks", {})}
        names = [k for k in links[uid] if records[k]["status"] == "supplement"]
        doc.update(initiatives=links[uid], context=context.get(uid,""), contextLinks=reasons,
                   basisLinks=basis, supplements=names)
        if uid in audit:
            targets = audit[uid]
            if (not isinstance(targets, list) or not doc["note"].strip() or
                    set(targets) != set(links[uid])-reasons.keys()):
                raise ValueError(f"Решение сверки расходится со связями: {uid}")
            doc["audit"] = targets
    return docs, records


def build(db, tabs, registry):
    docs, records = validate(tabs, registry)
    ensure_schema(db)
    replace_snapshot(db, docs, records)


def study_period(docs, records):
    starts = [i for i in records if i["status"] == "count"]
    # Boundary years require a manual decision. Do not invent missing months.
    if any(i["year"] in (2019, 2026) and type(i.get("inStudy")) is not bool for i in starts):
        raise ValueError("Недостаточно данных для периода диплома")
    if any(d["year"] in (2019, 2026) and len(d["date"]) < 7 for d in docs):
        raise ValueError("Недостаточно данных для периода диплома")
    outside = [d for d in docs if not "2019-06" <= d["date"][:7] <= "2026-10"]
    excluded = [i for i in starts if i["year"] in (2019, 2026) and not i["inStudy"]]
    dc = Counter(d["year"] for d in docs if d not in outside)
    sc = Counter(i["year"] for i in starts if i not in excluded)
    return dict(annual=[dict(year=y, documents=dc[y], starts=sc[y]) for y in YEARS],
                documents=[d["id"] for d in outside], starts=[i["id"] for i in excluded])


def report(db):
    by_doc, by_start, docs, records = read_snapshot(db)
    annual = [dict(year=y,documents=by_doc.get(y,0),starts=by_start.get(y,0)) for y in YEARS]
    return dict(annual=annual,documents=docs,initiatives=records,study=study_period(docs, records),
                coverage=Counter(r["access"] for r in docs),status=Counter(r["status"] for r in records),
                context=sum(bool(r["context"]) for r in docs))


def write_participation(result, path):
    """Audit country roles separately from launch dates and annual counts."""
    excluded = set(result["study"]["starts"])
    docs = {d["id"]: d for d in result["documents"]}
    with path.open("w", encoding="utf-8-sig", newline="") as out:
        writer = csv.writer(out, delimiter=";")
        writer.writerow(["Код", "Инициатива", "Запуск", "Страна", "Дата свидетельства",
                         "Подтверждённая роль", "Документ", "Ссылка", "Доп. источник инициативы"])
        for item in result["initiatives"]:
            if (item["status"] != "count" or item["id"] in excluded
                    or item["scope"] not in ("АСЕАН", "Другие форматы")):
                continue
            for country in ("Вьетнам", "Сингапур"):
                evidence = item.get("participation", {}).get(country, {})
                code = evidence.get("source", "")
                doc = docs.get(code, {})
                writer.writerow([item["id"], item["name"], item["year"], country,
                                 evidence.get("date", ""), evidence.get("role", "Требует проверки"),
                                 code, doc.get("alt") or doc.get("url", ""), item.get("reference", "")])


def stage_report(folder, tabs, registry):
    with open_database(folder/DATABASE.name) as db:
        build(db,tabs,registry)
        result=report(db)
    (folder/"report.json").write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding="utf8")
    with (folder/"annual.csv").open("w", encoding="utf-8-sig", newline="") as out:
        writer = csv.writer(out, delimiter=";")
        writer.writerow(["Период", "Год", "Документы", "Запуски инициатив"])
        for label, scope in [("2019–2026", result), ("06.2019–10.2026", result["study"])]:
            if scope:
                writer.writerows((label, x["year"], x["documents"], x["starts"]) for x in scope["annual"])
    write_participation(result, folder/"participation.csv")
    return result


def publish(folder, tabs, registry):
    with TemporaryDirectory(dir=folder) as temp:
        stage = Path(temp)
        result = stage_report(stage, tabs, registry)
        replaced = []
        try:
            for name in (DATABASE.name, "annual.csv", "participation.csv", "report.json"):
                target = folder/name
                backup = stage/(name + ".bak")
                if target.exists():
                    copyfile(target, backup)
                (stage/name).replace(target)
                replaced.append((target, backup))
        except OSError:
            for target, backup in reversed(replaced):
                if backup.exists():
                    backup.replace(target)
                else:
                    target.unlink()
            raise
        return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command",choices=["check","build","report"])
    parser.add_argument("--xlsx",type=Path)
    parser.add_argument("--registry",type=Path,default=DATA/"registry.json")
    args = parser.parse_args()
    if args.command=="report":
        with open_database(DATABASE, read_only=True) as db:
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
    result = publish(DATA, tabs, registry)
    print(result["annual"], result["status"],result["context"])


if __name__=="__main__":
    main()

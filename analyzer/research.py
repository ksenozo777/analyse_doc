"""Import a three-tab snapshot. Counts refer to records, never URL frequency."""
import json
import re
import sqlite3
import sys
from collections import Counter
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
YEARS = list(range(2019, 2027))
VN, SG, AS = "Вьетнам", "Сингапур", "АСЕАН"
AI, CY = "ИИ", "Кибербезопасность"
UNKNOWN = "Не определено"
TOPICS = {
    "Оборона и военное применение": r"оборонн\w* (?:сотрудничеств|ведомств)\w*|военн\w* (?:использовани|применени)\w* ИИ|автономных систем|REAIM",
    "Цифровая инфраструктура": r"цифров\w* инфраструктур\w*|умные города|квантов\w* связ\w*|цифров\w* правительств\w*|цифровизаци\w*",
    "Международные правила ИИ": r"Хиросимск\w* процесс\w*|GPAI|принцип\w* ИИ|политик\w* ИИ",
    "Безопасность устройств и ПО": r"сертификаци\w* устройств|компонентов программного обеспечения|уязвим\w* компонент\w*|IoT",
    "Международное киберправо": r"международн\w* киберправ\w*|международн\w* прав\w* в кибер\w*",
    "Кадры и образование": r"подготовк\w* (?:кадров|сотрудников|специалистов|экспертов)|обучени\w*|повышени\w* квалификации|развити\w* кадров|\bкурс\w* (?:для|по|CompTIA|GCI|CCNA|CTIA|подготовки|профессиональной)\s*\w*|изучали \w+|профессиональн\w* развити\w*",
    "Реагирование и защита": r"реагирован\w* на \w+|киберучени\w*|кибератак\w*|киберугроз\w*|защит\w* (?:критической )?инфраструктур\w*|проверки защищённости",
    "Противодействие преступности": r"киберпреступ\w*|мошенничеств\w*|транснациональн\w* преступност\w*",
    "Правила и стандарты": r"регулирован\w* (?:в сфере )?ИИ|управлени\w* ИИ|международн\w* прав\w*|маркировк\w*|мер\w* доверия|кодекс поведения|стандарт\w+",
    "Обмен информацией и защита данных": r"обмен\w* (?:информацией|данными|сведениями)|защит\w* данных|передач\w* данных",
    "Модели и генеративный ИИ": r"языков\w* модел\w*|генеративн\w* ИИ|модел\w* ИИ|испытани\w* модел\w*",
    "Безопасность и ответственность ИИ": r"безопасност\w* (?:систем )?ИИ|безопасн\w* (?:применение|использование) ИИ|ответственн\w* (?:применение|использование) ИИ|риск\w* ИИ",
    "Исследования и инновации": r"исследовани\w*|инноваци\w*|стартап\w*|акселератор\w*",
    "Применение технологий": r"внедрени\w* ИИ|применени\w* ИИ|видеоаналитик\w*|автоматизир\w*|патентн\w* экспертиз\w*"
}
TOOLS = {
    "Диалог и переговоры": r"\b(?:диалог|консультаци|переговор|встреч|саммит|совещани)\w*",
    "Соглашения": r"меморандум\w*|соглашени\w*",
    "Учения и подготовка": r"\b(?:киберучени|учени|тренинг|обучени|семинар|курс|стажировк)\w*",
    "Планы и стратегии": r"дорожн\w* карт\w*|план действи\w*|стратеги\w+",
    "Рабочие группы": r"рабоч\w* групп\w*",
    "Проекты и программы": r"\b(?:проект|программ|конкурс|акселератор)\w*",
    "Финансирование": r"\bфинансирован\w*|\bгрант\w*"
}
ROLES = {
    "Инициатор предложения":r"Япония предложила[^.]*|Япония объявила о запуске [^.]*|Япония представила инициативу \w+",
    "Партнёр":r"Япония и (?:Сингапур|Вьетнам|АСЕАН) (?:подписали|согласовали|провели|запустили|обсудили|координировали)[^.]*|(?:JICA и AIS|NICT и AI Singapore|JICA и NIC|JST и A\*STAR)[^.]*",
    "Сопредседатель":r"сопредседательств\w* Японии[^.]*|Япония[^.]{0,65}(?:председательствовали|сопредседателями)[^.]*",
    "Организатор":r"(?:JPCERT/CC провёл|Японские специалисты провели|Японские ведомства и университеты провели|Япония организовала|Япония провела) [^.]*",
    "Софинансирование через JST":r"JST и A\*STAR[^.]*совместного финансирования[^.]*",
    "Поддержка":r"при поддержке Японии[^.]*|Япония оказала помощь[^.]*"
}


def matches(summary, rules):
    result = {}
    for key, pattern in rules.items():
        match = re.search(pattern, summary, re.I)
        if match:
            result[key] = match[0]
    return result


def decode(row, sheet):
    dt, title, summary, url, kind, codes, uid, publisher, field, location = row
    if isinstance(dt, (int, float)):
        dt = (date(1899, 12, 30) + timedelta(days=dt)).isoformat()
    dt = str(dt)
    year = int(dt[:4]) if dt[:4].isdigit() else None
    if year not in YEARS and dt != "Без даты":
        raise ValueError(f"{uid}: {dt}")
    groups = codes.split(" / ")
    countries = [c for c in (VN, SG) if c in location]
    if any(k.startswith("AS-") for k in groups) or re.search(r"асеан|asean", title+" "+summary, re.I):
        countries.append(AS)
    fields = [AI, CY] if field == "ИИ и кибербезопасность" else [field]
    return dict(id=uid, date=dt, year=year, title=title, summary=summary, url=url,
                type=kind, groups=groups, sheet=sheet, publisher=publisher.split(" / "),
                field=fields, location=location, country=countries or ["Другие форматы"],
                topic=matches(summary, TOPICS), instrument=matches(summary, TOOLS),
                role=matches(summary, ROLES), initiatives=[])


def ingest(db, tabs, registry):
    index = {r[0]:[r[1].strip(), r[2].strip() if len(r)>2 else ""] for r in tabs[0][1:]}
    docs = [decode(r, name) for tab, name in zip(tabs[1:], ("Министерства Японии","Другие издатели"))
            for r in tab[1:] if r and any(r)]
    by_id = {r["id"]:r for r in docs}
    if not docs or len(by_id)!=len(docs) or set(index)!={k for r in docs for k in r["groups"]}:
        raise ValueError("Проверьте уникальность кодов и состав указателя")
    for key, item in registry.items():
        for uid in set(item["documents"]):
            by_id[uid]["initiatives"].append(key)
    with db:
        db.execute("CREATE TABLE IF NOT EXISTS corpus(id TEXT PRIMARY KEY, payload TEXT)")
        db.execute("CREATE TABLE IF NOT EXISTS catalog(id TEXT PRIMARY KEY, payload TEXT)")
        db.execute("DELETE FROM corpus")
        db.execute("DELETE FROM catalog")
        db.executemany("INSERT INTO corpus VALUES (?,?)", [(r["id"],json.dumps(r,ensure_ascii=False)) for r in docs])
        db.executemany("INSERT INTO catalog VALUES (?,?)", [(k,json.dumps(v)) for k,v in
                       {"groups":index,"initiatives":{k:v["name"] for k,v in registry.items()}}.items()])


def unique(rows, key):
    return {v for r in rows for v in r[key]}


def totals(rows):
    return [len(rows), len(unique(rows,"initiatives")), len(unique(rows,"groups")),len(unique(rows,"publisher"))]


def report(db, country="", field="", year="", publisher="", sheet="", group=""):
    docs = [json.loads(x[0]) for x in db.execute("SELECT payload FROM corpus ORDER BY id")]
    catalog = {k:json.loads(v) for k,v in db.execute("SELECT * FROM catalog")}
    filters = dict(country=country,field=field,publisher=publisher,groups=group)
    rows = [r for r in docs if all(not v or v in r[k] for k,v in filters.items())
            and (not sheet or sheet==r["sheet"]) and (not year or year==str(r["year"] or "Без даты"))]
    years = [str(x) for x in YEARS]+["Без даты"]
    if year:
        years = [year]
    def annual(data):
        return [totals([r for r in data if str(r["year"] or "Без даты")==y])[:2] for y in years]
    def distribution(key):
        return {v:totals([r for r in rows if v in r[key]])[:2] for v in sorted(unique(rows,key))}
    def facets(key):
        return dict(Counter(v for r in rows for v in (r[key] or [UNKNOWN])).most_common())
    def breakdown(key, labels):
        return {x:dict(Counter(t for r in rows if x in r[key] for t in (r["topic"] or [UNKNOWN])).most_common()) for x in labels}
    annual_rows = annual(rows)
    return dict(rows=rows, counts=totals(rows), years=years, series=list(zip(*annual_rows)),
                publishers=sorted(unique(docs,"publisher")), catalog=catalog,
                countries=distribution("country"), fields=distribution("field"), agencies=distribution("publisher"),
                trends={c+" · "+f:annual([r for r in rows if c in r["country"] and f in r["field"]])
                        for c in (VN,SG) for f in (AI,CY) if (not country or country==c) and (not field or field==f)},
                themes=breakdown("field",[AI,CY]), geography=breakdown("country",[VN,SG,AS]),
                timeline={y:dict(Counter(t for r in rows if str(r["year"] or "Без даты")==y for t in (r["topic"] or [UNKNOWN])).most_common()) for y in years},
                instruments=facets("instrument"), roles=facets("role"), topics=facets("topic"))


if __name__=="__main__":
    db=sqlite3.connect(ROOT/"corpus.sqlite")
    if sys.argv[1]=="import":
        def load(name):
            return json.loads((DATA/name).read_text(encoding="utf-8-sig"))
        if len(sys.argv)>2:
            from excel import read_book
            tabs = read_book(sys.argv[2])
        else:
            tabs = load("corpus.json")
        registry = load("initiatives.json") if (DATA/"initiatives.json").exists() else {}
        ingest(db,tabs,registry)
        print(report(db)["counts"])
    elif sys.argv[1]=="report":
        print(json.dumps(report(db,*sys.argv[2:])))




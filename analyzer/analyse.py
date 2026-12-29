import json, re, sqlite3, sys, random
from collections import Counter
from pathlib import Path
from bs4 import BeautifulSoup
from pypdf import PdfReader

countries = {"Вьетнам": "viet ?nam|ベトナム|вьетнам|việt nam",
             "Сингапур": "singapore|シンガポール|сингапур",
             "АСЕАН": "asean|асеан|東南アジア諸国連合"}
fields = {"ИИ": r"(?<![a-z])ai(?![a-z])|artificial intelligence|人工知能|\bии\b|искусственн\w* интеллект|trí tuệ nhân tạo",
          "Кибербезопасность": "cyber|кибер|サイバー|an ninh mạng|information security"}
topics = {"Подготовка кадров": "training|研修|обучен|人材",
          "Регулирование": "governance|regulation|規制|регулир",
          "Исследования": "research|研究|исследован",
          "Защита инфраструктуры": "infrastructure|インフラ|инфраструктур",
          "Обмен данными": "data sharing|情報共有|обмен данными"}
agencies = {"MOFA": "mofa|ministry of foreign affairs|外務省",
            "METI": "meti|ministry of economy, trade|経済産業省",
            "MIC": r"\bmic\b|総務省|ministry of internal affairs",
            "JICA": "jica|国際協力機構"}
types = {"Меморандум": r"memorandum|\bmou\b|覚書|меморандум",
         "Заявление": "statement|声明|заявление",
         "Пресс-релиз": "press release|報道発表|пресс-релиз"}
unknown = "Не указано"


def tags(text, rules):
    return [k for k, pattern in rules.items() if re.search(pattern, text, re.I)]


def read(path):
    if path.suffix.lower() == ".pdf":
        text = " ".join(page.extract_text() or "" for page in PdfReader(path).pages)
    else:
        html = BeautifulSoup(path.read_bytes(), "html.parser")
        for el in html.select("nav,footer,script,style,noscript"):
            el.decompose()
        text = html.get_text(" ", strip=True)
    year = re.search(r"(?<!\d)(2019|202[0-6])(?!\d)", text)
    row = dict(id=path.name, kind="Документ", year=int(year[0]) if year else None,
               format=path.suffix.upper()[1:], title=path.stem, review=True)
    for key, rules in dict(country=countries, field=fields, topic=topics,
                           agency=agencies, type=types).items():
        row[key] = tags(text, rules)
    return row


def demo():
    rng = random.Random(42)
    pick = rng.choice
    for i, count in enumerate([8, 12, 10, 17, 22, 19, 28, 34]):
        for n in range(count):
            key = f"{2019+i}-{n+1}"
            base = dict(year=2019+i, country=[pick(list(countries)[:2]*3+["АСЕАН"])],
                        field=rng.sample(list(fields), 1+(n%7 == 0)),
                        topic=[pick(list(topics))], agency=[pick(list(agencies))])
            yield dict(base, id="D"+key, kind="Документ", title="Публикация "+key,
                       type=[pick(list(types))], format=pick(["HTML","PDF"]))
            if n%3 == 0:
                yield dict(base, id="A"+key, kind="Договорённость", title="Договорённость "+key)
            for j in range(pick([0,1,1,2])):
                yield dict(base, id=f"I{key}-{j}", kind="Инициатива", title="Инициатива "+key,
                           agreement=f"A{2019+i}-{n-n%3+1}", scope="Многосторонняя" if base["country"]==["АСЕАН"] else "Двусторонняя",
                           phase=pick(["Новая","Продолжающаяся"]), instrument=pick(["Проект","Мероприятие"]),
                           role=pick(["Партнёр","Инициатор","Финансирование"]),
                           institution=pick(["Рабочая группа","Министерство","Комитет"]),
                           level=pick(["Постоянный орган","Временная группа"]), interest=pick(["Развитие рынка","Региональная безопасность"]),
                           status=pick(["Заявлена","В работе","Завершена"]))


def save(db, folder=None):
    if folder:
        paths = sorted(p for p in folder.iterdir() if p.suffix.lower() in (".pdf",".html",".htm"))
        rows = [read(p) for p in paths]
        meta = folder/"records.json"
        records = json.loads(meta.read_text("utf-8-sig")) if meta.exists() else {}
        for r in rows:
            r.update(records.pop(r["id"], {}))
        rows.extend(dict(r, id=k) for k,r in records.items())
    else:
        rows = list(demo())
    if not rows:
        raise ValueError("Нет данных")
    refs = {r["id"] for r in rows if r["kind"]=="Договорённость"}
    for r in rows:
        if r.get("agreement") and r["agreement"] not in refs:
            raise ValueError(r["agreement"])
        for k in ("country","field","agency","topic","type"):
            if not isinstance(r.get(k,[]),list):
                raise ValueError(k)
    with db:
        db.execute("CREATE TABLE IF NOT EXISTS results(id TEXT PRIMARY KEY, payload TEXT)")
        db.execute("DELETE FROM results")
        db.executemany("INSERT INTO results VALUES (?,?)", [(r["id"],json.dumps(r)) for r in rows])
        db.execute(f"PRAGMA user_version={int(folder is None)}")
    print(len(rows))


def report(db, country="", field="", year=""):
    allrows = [json.loads(x[0]) for x in db.execute("SELECT payload FROM results")]
    rows = [r for r in allrows if (not country or country in r.get("country",[]))
            and (not field or field in r.get("field",[])) and (not year or str(r.get("year"))==year)]
    docs, acts, deals = ([r for r in rows if r["kind"]==k] for k in ("Документ","Инициатива","Договорённость"))
    def group(items, *keys):
        result = Counter()
        for r in items:
            labels = [""]
            for k in keys:
                v = r.get(k) or unknown
                labels = [(a+" · "+str(b)).strip(" ·") for a in labels for b in (v if isinstance(v,list) else [v])]
            result.update(set(labels))
        return dict(sorted(result.items()))
    years = [int(year)] if year else list(range(2019,2027))
    series = [[group(data,"year").get(str(y),0) for y in years] for data in (docs,acts)]
    first = {}
    second = {}
    for data, name in [(docs,"Документы"),(acts,"Инициативы")]:
        for label,key in [("страны","country"),("направления","field"),("ведомства","agency")]:
            first[name+" · "+label] = group(data,key)
        first[name+" · динамика по странам и направлениям"] = group(data,"country","field","year")
    first["Виды документов"] = group(docs,"type")
    first["Форматы файлов"] = group(docs,"format")
    first["Состав участников"] = group(acts,"scope")
    first["Новые и продолжающиеся инициативы"] = group(acts,"year","phase")
    for label, keys in {"Приоритеты по направлениям":["field","topic"],"Темы по странам":["country","topic"],
                        "Темы по годам":["year","topic"],"Инструменты":["instrument"],
                        "Органы и ведомства":["agency","institution"],"Роль Японии":["country","role"],
                        "Интересы Японии":["country","interest"],"Ход реализации":["topic","status"]}.items():
        second[label] = group(acts,*keys)
    second["Совместное упоминание ИИ и кибербезопасности"] = {"Документы":sum(set(fields)<=set(r["field"]) for r in docs)}
    second["Заявленные договорённости"] = group(deals,"country","topic")
    done = [r for r in allrows if r["kind"]=="Инициатива" and r.get("status") in ("В работе","Завершена")]
    confirmed = {r.get("agreement") for r in done}
    second["Проекты и мероприятия по договорённостям"] = group([r for r in acts if r.get("agreement")],"agreement","instrument")
    for key in ["country","topic"]:
        total = group(deals,key)
        ok = group([r for r in deals if r["id"] in confirmed],key)
        second["Подтверждённая реализация · "+("страны" if key=="country" else "темы")] = {
            k:f"{ok.get(k,0)} / {v} ({ok.get(k,0)/v:.0%})" for k,v in total.items()}
    second["Уровень институционализации по органам"] = group(acts,"institution","level")
    second["Статусы по странам и темам"] = group(acts,"country","topic","status")
    second["Заявлено и реализуется по странам"] = {}
    for c in group(acts,"country"):
        subset = [r for r in acts if c in r.get("country",[])]
        if subset:
            for status in ("Заявлена","В работе","Завершена",unknown):
                n = sum((r.get("status") or unknown)==status for r in subset)
                second["Заявлено и реализуется по странам"][c+" · "+status] = f"{n} / {len(subset)} ({n/len(subset):.1%})"
    for r in deals:
        if not any(a.get("agreement")==r["id"] for a in acts):
            second["Проекты и мероприятия по договорённостям"][r["id"]] = 0
    return dict(demo=bool(db.execute("PRAGMA user_version").fetchone()[0]), years=years, series=series,
                counts=[len(docs),len(acts),len(deals),sum(r["id"] in confirmed for r in deals)],
                countries=group(docs,"country"), first=first, second=second, rows=rows)


if __name__ == "__main__":
    db = sqlite3.connect(Path(__file__).with_name("research.sqlite"))
    mode,*args = sys.argv[1:]
    if mode=="report":
        print(json.dumps(report(db,*args)))
    elif mode=="demo":
        save(db)
    elif mode=="import":
        save(db,Path(args[0]))
    else:
        raise ValueError(mode)



"""Regression tests on a small synthetic corpus. No network or private files."""
import sqlite3
import unittest

from annual import as_date, build, report, validate


def document(code, when):
    return [when, "Название", "Описание", "https://example.org/shared.pdf", "Отчёт",
            "A / B", code, "Издатель", "ИИ", "Страна"]


def project(code, year, status, *documents):
    return dict(id=code, year=year, status=status, name="Проект "+code, scope="АСЕАН",
                note="См. текст", source=documents[0], reference="", documents=list(documents))


class AnnualTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        header = ["Дата", "", "", "", "", "Код группы", "Код документа", "", "", ""]
        self.tabs = [
            [["Код группы", "Название"], ["A", "Группа A"], ["B", "Группа B"]],
            [header, document("D1", "2020-02"), document("D2", "2026-03-04")],
            [header, document("D3", "2020"), document("D4", "2019")],
        ]
        self.items = [
            project("P1", 2019, "count", "D1", "D2"),
            project("P2", 2020, "count", "D1"),
            project("P3", 2016, "earlier", "D2"),
            project("P4", None, "review", "D3"),
        ]
        self.registry = dict(initiatives=self.items, context={"D4": "Вводная справка"})

    def test_many_to_many_and_different_texts_in_one_file(self):
        build(self.db, self.tabs, self.registry)
        result = report(self.db)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM evidence").fetchone()[0], 5)
        annual = result["annual"]
        self.assertEqual([x["year"] for x in annual], list(range(2019, 2027)))
        self.assertEqual([x["documents"] for x in annual], [1,2,0,0,0,0,0,1])
        self.assertEqual([x["starts"] for x in annual], [1,1,0,0,0,0,0,0])
        self.assertEqual(result["context"], 1)
        self.assertEqual(result["status"], dict(count=2, earlier=1, review=1))

    def test_every_document_needs_one_decision(self):
        for context in [{}, {"D4": ""}, {"D4":"text","D1":"text"}, {"D4":"text","DX":"text"}]:
            with self.subTest(context=context), self.assertRaises(ValueError):
                validate(self.tabs, dict(self.registry, context=context))

    def test_reject_duplicate_codes(self):
        self.tabs[2].append(document("D1", "2026"))
        with self.assertRaises(ValueError):
            validate(self.tabs, self.registry)
        self.tabs[2].pop()
        self.items.append(self.items[0])
        with self.assertRaises(ValueError):
            validate(self.tabs, self.registry)

    def test_evidence_must_exist_and_include_source(self):
        for ids in [[], ["D2"], ["D1", "D1"], ["D1", "DX"]]:
            self.items[0]["documents"] = ids
            with self.subTest(ids=ids), self.assertRaises(ValueError):
                validate(self.tabs, self.registry)

    def test_status_matches_launch(self):
        for status, year in [("count", None), ("earlier", 2019), ("review", 2026),
                             ("count", 2018), ("count", 2027), ("count", 2023.5)]:
            self.items[0].update(status=status, year=year)
            with self.subTest(year=year), self.assertRaises(ValueError):
                validate(self.tabs, self.registry)

    def test_dates(self):
        self.assertEqual(as_date(43466), ("2019-01-01", 2019))
        self.assertEqual(as_date("2021-08"), ("2021-08", 2021))
        for value in ["2025-02-29", "", "2027", "2018-12-31"]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                as_date(value)

    def test_rebuild_is_repeatable_and_failure_keeps_previous_edition(self):
        build(self.db, self.tabs, self.registry)
        original = report(self.db)
        build(self.db, self.tabs, self.registry)
        self.assertEqual(report(self.db), original)
        self.tabs[1].append(document("D5", "2025"))
        with self.assertRaises(ValueError):
            build(self.db, self.tabs, self.registry)
        self.assertEqual(report(self.db), original)
        self.registry["context"]["D5"] = "Новая справка"
        self.db.execute("""CREATE TRIGGER reject_update BEFORE INSERT ON documents
                        BEGIN SELECT RAISE(FAIL, 'test'); END;""")
        with self.assertRaises(sqlite3.IntegrityError):
            build(self.db, self.tabs, self.registry)
        self.assertEqual(report(self.db), original)


if __name__ == "__main__":
    unittest.main()

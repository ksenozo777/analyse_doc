"""Regression tests on a small synthetic corpus. No network or private files."""
import sqlite3
import unittest

from annual import DOC_HEADER, GROUP_HEADER, as_date, build, report, validate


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
        header = DOC_HEADER.copy()
        self.tabs = [
            [GROUP_HEADER.copy(), ["A", "Группа A", ""], ["B", "Группа B", ""]],
            [header, document("D1", "2020-02"), document("D2", "2026-03-04")],
            [header, document("D3", "2020"), document("D4", "2019-05")],
        ]
        self.items = [
            project("P1", 2019, "count", "D1", "D2"),
            project("P2", 2020, "count", "D1"),
            project("P3", 2016, "earlier", "D2"),
            project("P4", None, "review", "D3"),
        ]
        self.items[0]["inStudy"] = False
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

    def test_period_and_import(self):
        build(self.db, self.tabs, self.registry)
        study = report(self.db)["study"]
        self.assertEqual(study["documents"], ["D4"])
        self.assertEqual(study["starts"], ["P1"])
        for bad in ["false", None, 1]:
            self.items[0]["inStudy"] = bad
            with self.assertRaisesRegex(ValueError, "inStudy"):
                validate(self.tabs, self.registry)
        self.items[0]["inStudy"] = False
        header = self.tabs[1][0]
        header[1], header[2] = header[2], header[1]
        with self.assertRaisesRegex(ValueError, "заголовки"):
            validate(self.tabs, self.registry)

    def test_connection_lifetime(self):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from db import open_database
        with TemporaryDirectory() as tmp:
            path = Path(tmp)/"test.sqlite"
            with open_database(path) as conn:
                build(conn, self.tabs, self.registry)
            with open_database(path, read_only=True) as conn:
                self.assertEqual(len(report(conn)["documents"]), 4)
                with self.assertRaises(sqlite3.OperationalError):
                    conn.execute("DELETE FROM evidence")
            with self.assertRaises(sqlite3.ProgrammingError):
                conn.execute("SELECT 1")

    def test_participation_is_not_a_launch(self):
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from annual import write_participation
        self.items[1]["participation"] = {"Вьетнам": {
            "date": "2023", "role": "Участник", "source": "D1"}}
        build(self.db, self.tabs, self.registry)
        result = report(self.db)
        with TemporaryDirectory() as tmp:
            path = Path(tmp)/"participation.csv"
            write_participation(result, path)
            rows = path.read_text("utf-8-sig").splitlines()
            self.assertEqual(len(rows), 3)
            self.assertIn("2020;Вьетнам;2023", rows[1])
            self.assertIn("Требует проверки", rows[2])
            self.assertIn("https://example.org/shared.pdf", rows[1])
            next(d for d in result["documents"] if d["id"] == "D1")["alt"] = "https://example.org/alt"
            write_participation(result, path)
            self.assertIn("https://example.org/alt", path.read_text("utf-8-sig").splitlines()[1])
        self.items[1]["participation"]["Вьетнам"]["source"] = "D2"
        with self.assertRaises(ValueError):
            validate(self.tabs, self.registry)

    def test_thematic_links_do_not_prove_participation(self):
        self.registry["requireLinks"] = True
        with self.assertRaisesRegex(ValueError, "D4"):
            validate(self.tabs, self.registry)
        self.registry["context"] = {}
        self.items[1]["documents"].append("D4")
        self.items[1]["contextLinks"] = {"D4": "Общий план"}
        build(self.db, self.tabs, self.registry)
        result = report(self.db)
        doc = next(d for d in result["documents"] if d["id"] == "D4")
        self.assertEqual(doc["contextLinks"], {"P2": "Общий план"})
        self.assertEqual(result["context"], 0)
        self.items[1]["participation"] = {"Вьетнам": dict(date="2024", role="Участник", source="D4")}
        with self.assertRaisesRegex(ValueError, "P2"):
            validate(self.tabs, self.registry)
        del self.items[1]["participation"]
        self.items[1]["contextLinks"] = {"D1": "Тема"}
        with self.assertRaisesRegex(ValueError, "P2"):
            validate(self.tabs, self.registry)

    def test_audit_and_basis(self):
        self.items[0]["basisLinks"] = {"D2": "D1"}
        self.registry.update(audit={"D2": ["P1", "P3"]}, notes={"D2": "Проверено"})
        docs, _ = validate(self.tabs, self.registry)
        self.assertEqual(docs["D2"]["basisLinks"], {"P1": "D1"})
        self.registry["audit"]["D2"] = ["P3"]
        with self.assertRaisesRegex(ValueError, "D2"):
            validate(self.tabs, self.registry)
        self.items[0]["basisLinks"] = {"D2": "D2"}
        with self.assertRaisesRegex(ValueError, "P1"):
            validate(self.tabs, self.registry)

    def test_supplements_do_not_add_launches(self):
        self.items[1]["status"] = "supplement"
        build(self.db, self.tabs, self.registry)
        snapshot = report(self.db)
        self.assertEqual(snapshot["annual"][1]["starts"], 0)
        self.assertEqual(snapshot["study"]["annual"][1]["starts"], 0)
        self.assertIn("P2", next(d for d in snapshot["documents"] if d["id"] == "D1")["supplements"])
        self.items[1]["participation"] = {"Вьетнам": dict(date="2024", role="Участник", source="D1")}
        with self.assertRaisesRegex(ValueError, "P2"):
            validate(self.tabs, self.registry)

    def test_publication(self):
        from annual import publish
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from unittest.mock import patch
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            def snapshot():
                return {p.name: p.read_bytes() for p in folder.iterdir()}
            publish(folder, self.tabs, self.registry)
            before = snapshot()
            self.assertEqual(len(before), 4)
            self.items[1]["name"] = "Changed"
            self.items[1].pop("scope")
            for scope in (None, "АСЕАН "):
                if scope:
                    self.items[1]["scope"] = scope
                with self.assertRaisesRegex(ValueError, "P2"):
                    publish(folder, self.tabs, self.registry)
                self.assertEqual(snapshot(), before)
            self.items[1]["scope"] = "АСЕАН"
            with patch("annual.write_participation", side_effect=OSError), self.assertRaises(OSError):
                publish(folder, self.tabs, self.registry)
            self.assertEqual(snapshot(), before)

    def test_invalid_participation(self):
        for bad in [dict(date="2025-02-29"), dict(date={}), dict(role="  "), dict(role=1)]:
            evidence = dict(date="2024-02-29", role="Участник", source="D1")
            evidence.update(bad)
            self.items[1]["participation"] = {"Вьетнам": evidence}
            with self.assertRaisesRegex(ValueError, "P2"):
                validate(self.tabs, self.registry)

    def test_warp(self):
        import sources
        from pathlib import Path
        from tempfile import TemporaryDirectory
        from unittest.mock import patch
        url = "https://warp.ndl.go.jp/info:ndljp/pid/1"
        with TemporaryDirectory() as tmp, patch.object(sources, "CACHE", Path(tmp)), patch.object(sources, "build_opener") as opener:
            response = opener.return_value.open.return_value.__enter__.return_value
            response.geturl.return_value = url
            response.read.return_value = ("（WARP）でのクッキーの使用" + " Cookie"*30).encode()
            result = sources.fetch(url)
            self.assertEqual(result["status"], "check")
            info = Path(tmp)/(result["key"]+".json")
            info.write_text('{"status":"text"}', encoding="utf8")
            self.assertEqual(sources.fetch(url)["status"], "check")
            info.write_text('{"status":"text"}', encoding="utf8")
            response.read.return_value = ("WARP " + "国際協力に関する会合"*30).encode()
            self.assertEqual(sources.fetch(url, retry=True)["status"], "text")

    def test_evidence_rollback(self):
        build(self.db, self.tabs, self.registry)
        original = self.db.execute("SELECT * FROM evidence ORDER BY 1,2").fetchall()
        self.db.execute("""CREATE TRIGGER reject_link BEFORE INSERT ON evidence
                        BEGIN SELECT RAISE(FAIL, 'test'); END;""")
        self.items[0]["documents"].append("D3")
        with self.assertRaises(sqlite3.IntegrityError):
            build(self.db, self.tabs, self.registry)
        self.assertEqual(self.db.execute("SELECT * FROM evidence ORDER BY 1,2").fetchall(), original)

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

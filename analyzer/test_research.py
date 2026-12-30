import unittest
import sqlite3
from research import ingest, report


class Research(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        row = ["2024-01","Пример","Япония предложила подготовку кадров.","https://example.org",
               "Отчёт","A / B","D1","A / B","ИИ и кибербезопасность","Вьетнам и Сингапур"]
        self.tabs = [[[],["A","A"],["B","B"]],[[],row],[[],["Без даты",*row[1:5],"B","D2",*row[7:]]]]
        ingest(self.db,self.tabs,{"I":{"name":"Программа","documents":["D1","D2"]}})

    def test_overlap(self):
        data = report(self.db)
        self.assertEqual(data["counts"],[2,1,2,2])
        self.assertEqual(data["series"][0][-1],1)
        self.assertEqual(data["roles"]["Инициатор предложения"],2)
        self.assertEqual(data["themes"]["ИИ"]["Кадры и образование"],2)
        self.assertEqual(report(self.db,"Сингапур","Кибербезопасность","2024","B")["counts"],[1,1,2,2])

    def test_reject_duplicate(self):
        self.tabs[2][1][6]="D1"
        with self.assertRaises(ValueError):
            ingest(self.db,self.tabs,{})
        self.assertEqual(report(self.db)["counts"][0],2)

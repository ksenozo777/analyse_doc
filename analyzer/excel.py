from datetime import datetime, date
from openpyxl import load_workbook


def read_book(path):
    book = load_workbook(path,read_only=True,data_only=True)
    try:
        tabs = []
        for prefix, width in [("Указатель инициатив",3),("Министерства Японии",10),("Япония — другие издатели",10)]:
            name, = [name for name in book.sheetnames if name.startswith(prefix)]
            rows = []
            for cells in book[name].iter_rows(max_col=width,values_only=True):
                if not any(cells):
                    continue
                row = [x.strip() if isinstance(x,str) else x if x is not None else "" for x in cells]
                if isinstance(row[0],(datetime,date)):
                    row[0] = row[0].strftime("%Y-%m-%d")
                rows.append(row)
            if rows[0][0] != ("Дата" if width==10 else "Код группы"):
                raise ValueError(name)
            tabs.append(rows)
        return tabs
    finally:
        book.close()

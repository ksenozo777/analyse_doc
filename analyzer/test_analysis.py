import unittest, tempfile
from analyse import *


class Analysis(unittest.TestCase):
    def test_import(self):
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)/"test.html"
            p.write_text("<nav>Singapore</nav><main>Vietnam 2023 AI cybersecurity</main>")
            db = sqlite3.connect(":memory:")
            save(db,p.parent)
            result = report(db,"Вьетнам","ИИ","2023")
            self.assertEqual(result["countries"],{"Вьетнам":1})
            self.assertEqual(result["counts"],[1,0,0,0])
            self.assertEqual(result["rows"][0]["field"],list(fields))

    def test_pdf(self):
        from pypdf import PdfWriter
        from pypdf.generic import DictionaryObject, NameObject, DecodedStreamObject
        with tempfile.TemporaryDirectory() as tmp:
            p = Path(tmp)/"sample.pdf"
            writer = PdfWriter()
            page = writer.add_blank_page(300,300)
            page[NameObject("/Resources")] = DictionaryObject.read_from_stream(
                __import__("io").BytesIO(b"<< /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >> >>"),None)
            stream = DecodedStreamObject()
            stream.set_data(b"BT /F1 12 Tf 12 50 Td (Singapore AI 2024) Tj ET")
            page[NameObject("/Contents")] = writer._add_object(stream)
            writer.write(p)
            self.assertEqual(read(p)["country"],["Сингапур"])

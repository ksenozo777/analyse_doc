"""Read the public sources from a trusted local spreadsheet snapshot."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
from urllib.parse import urldefrag, urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
import json
import re
import time
import threading
from collections import defaultdict, Counter

from bs4 import BeautifulSoup
import pymupdf

ROOT = Path(__file__).resolve().parent
CACHE = ROOT/"data"/"sources"
locks = defaultdict(threading.Lock)
pdf_lock = threading.Lock()


def check(url):
    u = urlsplit(url)
    if u.scheme not in ("http", "https") or u.port or not (u.hostname or "").endswith((".go.jp",".emb-japan.go.jp")):
        raise ValueError("outside public agencies")


class PublicRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check(newurl)
        return super().redirect_request(req,fp,code,msg,headers,newurl)


def extract(raw):
    if raw.startswith(b"%PDF"):
        with pdf_lock, pymupdf.open(stream=raw,filetype="pdf") as doc:
            return "PDF", [page.get_text() for page in doc]
    try:
        html = raw.decode("utf8")
    except UnicodeDecodeError:
        html = raw.decode("cp932","replace")
    soup = BeautifulSoup(html, "html.parser")
    for e in soup.select("header,footer,nav,script,style,noscript"):
        e.decompose()
    return "HTML", [soup.get_text(" ",strip=True)]


def warp_notice(text):
    return bool(re.search(r"WARP[）)]でのクッキーの使用", text[:500], re.I))


def fetch(url, retry=False):
    key = sha256(url.encode()).hexdigest()
    info = CACHE/(key+".json")
    if info.exists():
        prev = json.loads(info.read_text("utf8"))
        if prev["status"] == "text" and prev.get("format") != "PDF":
            cached = info.with_suffix(".txt")
            if not cached.exists() or warp_notice(cached.read_text("utf8")):
                prev["status"] = "check"
                info.write_text(json.dumps(prev), encoding="utf8")
        if prev["status"]=="text" or not retry:
            return prev
    result = dict(url=url,key=key,status="failed")
    try:
        check(url)
        with locks[urlsplit(url).hostname]:
            time.sleep(.25)
            with build_opener(PublicRedirect).open(Request(url,headers={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"}),timeout=14) as r:
                raw = r.read(60000001)
                if len(raw)>60000000:
                    raise ValueError("file exceeds 60 MB")
                result["final"]=r.geturl()
        fmt, pages = extract(raw)
        pages = [" ".join(x.split()) for x in pages]
        size = sum(map(len,pages))
        missing = size<100 or (fmt == "HTML" and warp_notice(pages[0])) or re.search("page not found|404 not found|お探しのページは|アクセスが集中|access denied|ページが見つかりません",pages[0][:400],re.I)
        result.update(status="check" if missing else "text",format=fmt,chars=size,
                      pages=len(pages),sha256=sha256(raw).hexdigest())
        (CACHE/(key+".txt")).write_text("\f".join(pages),encoding="utf8")
    except Exception as exc:
        result["error"]=str(exc)[:150]
    info.write_text(json.dumps(result),encoding="utf8")
    return result


if __name__=="__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--xlsx",type=Path)
    parser.add_argument("--retry",action="store_true")
    args = parser.parse_args()
    CACHE.mkdir(exist_ok=True,parents=True)
    if args.xlsx:
        from excel import read_book
        data=read_book(args.xlsx)
    else:
        data=json.loads((ROOT.parent/"outputs/data/sources.json").read_text("utf-8-sig"))
    urls=list(dict.fromkeys(urldefrag(r[3]).url for tab in data[1:] for r in tab[1:]))
    with ThreadPoolExecutor(8) as pool:
        print(Counter(x["status"] for x in pool.map(lambda url: fetch(url, args.retry),urls)))

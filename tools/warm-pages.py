"""Warm public journal routes from the calling region, without cache busters."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json
import os
import sys
import time
from urllib.request import Request, urlopen
from urllib.parse import quote

ORIGIN = "https://www.gitiu.com"
DOCS = Path(__file__).resolve().parents[1] / "docs"


def routes():
    yield "/"
    yield "/tag.html"
    yield "/talk.html"
    yield "/link.html"
    yield "/about.html"
    for page in sorted(DOCS.glob("page[0-9]*.html")):
        yield "/" + page.name
    meta = json.loads((DOCS / "gitiu-post-meta.json").read_text(encoding="utf-8"))
    for item in meta.values():
        path = item.get("postUrl", "").lstrip("/")
        if path.startswith("post/") and path.endswith(".html") and ".." not in path:
            yield "/" + quote(path, safe="/%")


def warm(path, retry=True):
    req = Request(ORIGIN + path, headers={"Accept-Encoding": "gzip", "Accept": "text/html"})
    try:
        start = time.monotonic()
        with urlopen(req, timeout=8) as response:
            elapsed = round((time.monotonic() - start) * 1000)
            if (response.status != 200 or response.url != req.full_url
                    or response.headers.get_content_type() != "text/html" or not response.read()):
                raise ValueError("Unexpected page response")
            return path, response.headers.get("X-Cache", "unknown"), response.headers.get("X-Served-By"), elapsed
    except (OSError, ValueError) as exc:
        if retry:
            time.sleep(1)
            return warm(path, retry=False)
        return path, "error", str(exc), 0


if __name__ == "__main__":
    if sys.argv[1:] == ["--list"]:
        print(json.dumps(list(dict.fromkeys(routes()))))
        sys.exit(0)
    paths = json.loads(os.environ["JOURNAL_PATHS"]) if "JOURNAL_PATHS" in os.environ else routes()
    with ThreadPoolExecutor(max_workers=3) as pool:
        results = list(pool.map(warm, dict.fromkeys(paths)))
    for row in results:
        print(*row)
    sys.exit(int(any(row[1] == "error" for row in results)))

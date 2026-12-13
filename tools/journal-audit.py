"""Check the static site after prerendering. No browser or network required."""
import json
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

DOCS = Path(__file__).resolve().parents[1] / "docs"


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        self.links = []
        self.entries = []
        self.images = []
        self.scripts = []
        self.feed(path.read_text(encoding="utf-8"))

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("rel") == "stylesheet":
            raise AssertionError(f"Blocking stylesheet on {self.path}: {attrs['href']}")
        if tag == "script" and attrs.get("src"):
            self.scripts.append(attrs["src"])
        if tag == "a" and attrs.get("href"):
            target = urlsplit(attrs["href"])
            if "SideNav-item" in attrs.get("class", "").split():
                self.entries.append(target.path.lstrip("/"))
            if not target.scheme and not target.netloc and target.path:
                self.links.append(target.path)
        if tag == "img":
            self.images.append(attrs)


def main():
    meta = json.loads((DOCS / "gitiu-post-meta.json").read_text(encoding="utf-8"))
    paths = [post["postUrl"].lstrip("/") for key, post in meta.items() if key != "labelColorDict"]
    roots = ["index.html", "tag.html", "talk.html", "about.html", "link.html"]
    roots.extend(path.name for path in DOCS.glob("page[0-9]*.html"))
    for name in roots + paths:
        page = Page(DOCS / name)
        for link in page.links:
            target = DOCS / link[1:] if link.startswith("/") else page.path.parent / link
            assert target.exists(), (name, link)
        if name == "tag.html":
            assert sorted(page.entries) == sorted(paths), "Incomplete static archive"
        assert not any("gitiu-bento" in src for src in page.scripts), name
        if name in paths:
            photos = [img for img in page.images if "gitiu-brand-logo" not in img.get("class", "")]
            assert bool(photos) == any("lightbox.js" in url for url in page.scripts), name
            for image in photos:
                if "srcset" in image:
                    assert image.get("width") and image.get("height") and image.get("sizes"), name
    print(f"Verified {len(roots) + len(paths)} pages and {len(paths)} archive entries")


if __name__ == "__main__":
    main()

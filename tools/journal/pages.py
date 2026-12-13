"""Build standalone journal pages from Gmeek's generated posts."""
import hashlib
from functools import lru_cache
import json
import re
from collections import Counter
from html import escape, unescape
from pathlib import Path
from urllib.parse import quote, urlsplit

from rcssmin import cssmin
from rjsmin import jsmin

HERE = Path(__file__).resolve().parent
SIZES = "(max-width: 800px) calc(100vw - 40px), 760px"


def asset(name):
    text = (HERE / name).read_text(encoding="utf-8").strip()
    # Compact only template assets, never article code or user-supplied markup.
    if name.endswith(".css"):
        return cssmin(text)
    if name.endswith(".js"):
        return jsmin(text)
    return text


def brand():
    # The same paths work in both themes. Let CSS choose the colors before paint.
    logo = asset("../../static/logos/gitiu-cat.svg")
    logo = logo.replace('width="240" height="72"', 'class="gitiu-brand-logo" width="120" height="36"')
    return logo.replace("#30372f", "currentColor").replace("#f1e7d4", "var(--line)").replace("#ad7950", "var(--accent)")


@lru_cache(maxsize=1)
def issues():
    base = json.loads((HERE.parents[1] / "blogBase.json").read_text(encoding="utf-8"))
    return {item["postUrl"].lstrip("/"): key[1:] for group in ("postListJson", "singeListJson")
            for key, item in base.get(group, {}).items() if key.startswith("P") and key[1:].isdigit()}


def archive(posts):
    counts = Counter(tag for post in posts for tag in post["labels"])
    filters = "".join(
        f'<button class="gitiu-control" data-label="{escape(tag)}" aria-pressed="{str(tag == "All").lower()}">'
        f'{"全部" if tag == "All" else escape(tag)} <small>{count}</small></button>'
        for tag, count in [("All", len(posts)), *counts.most_common()]
    )
    groups = {}
    for post in posts:
        date = escape(post["createdDate"])
        labels = escape(json.dumps(post["labels"], ensure_ascii=False))
        groups.setdefault(date[:4], []).append(
            f'<div class="lists" data-labels="{labels}"><a class="SideNav-item" href="/{escape(post["postUrl"].lstrip("/"))}">'
            f'<time datetime="{date}">{date[5:].replace("-", ".")}</time>'
            f'<span class="listTitle">{escape(post["postTitle"])}</span>'
            f'<small>{escape(" · ".join(post["labels"]))}</small></a></div>'
        )
    body = "".join(
        f'<section class="archive-group"><h2 class="gitiu-archive-year">{year}</h2><div>{"".join(rows)}</div></section>'
        for year, rows in groups.items()
    )
    return f'''
<form class="gitiu-archive-search" role="search">
<input type="search" name="q" aria-label="搜索文章标题" placeholder="搜索文章标题…">
<button class="gitiu-control primary" type="submit">搜索</button>
</form>
<div class="filters"><div id="taglabel">{filters}</div><span role="status">共 {len(posts)} 条记录</span></div>
<div class="SideNav">{body}</div><p class="notFind" hidden>没有找到匹配的文章，换个关键词试试。</p>'''


def friends(body):
    # Accept both Gmeek's table and our previous build when previewing locally.
    entries = []
    for row in re.findall(r'<tr>(.*?)</tr>', body, re.S):
        link = re.search(r'<a href="([^"]+)"[^>]*>(.*?)</a>', row)
        if link:
            entries.append((*link.groups(), re.findall(r'<td[^>]*>(.*?)</td>', row)[-1]))
    rules = re.search(r'<h3>[^<]*友链申请</h3>(.*)', body, re.S)
    if 'class="friend-grid"' in body:
        entries = re.findall(r'<a class="friend-card" href="([^"]+)".*?<strong>(.*?)</strong><small>(.*?)</small>', body, re.S)
        rules = re.search(r'<div class="friend-rules">(.*?)</div></details>', body, re.S)
    stamps = re.findall(r'<svg .*?</svg>', asset("stamps.svg.txt"), re.S)
    cards = []
    for url, name, desc in entries:
        site = urlsplit(unescape(url))
        if site.scheme not in ("https", "http") or not site.hostname or site.hostname in ("gitiu.com", "www.gitiu.com"):
            continue
        stamp = stamps[len(cards) % len(stamps)]
        cards.append(f'''<a class="friend-card" href="{url}" rel="nofollow noopener noreferrer" target="_blank">
<span class="friend-emblem">{stamp}</span>
<span class="address"><strong>{name}</strong><small>{desc}</small><small>{escape(site.hostname)}</small></span>
<span class="visit" aria-hidden="true">↗</span></a>''')
    if not cards or not rules:
        return body
    details = rules[1].replace("[https://www.gitiu.com](https://www.gitiu.com)", "https://www.gitiu.com/")
    return f'''<div class="friend-grid">{"".join(cards)}</div>
<div class="exchange"><details class="friend-application"><summary>交换友链</summary>
<div class="friend-rules">{details}</div></details>
<button class="gitiu-control" id="copy-site">复制本站信息</button></div>'''


def extract_body(source):
    # On subsequent builds use the explicit end marker, independent of nested divs.
    start = '<div class="markdown-body" id="postBody">'
    body = source.split(start, 1)[1]
    match = re.search(r'</div>(?:<!--end-post-->|\s*<div style="font-size:small;|\s*<button [^>]*id="cmButton")', body)
    if not match:
        raise ValueError("Unrecognized Gmeek post boundary")
    return body[:match.start()]


def reading(source, kind, post, scripts, styles, issue):
    body = extract_body(source)
    extras = ""
    tools = ""
    if kind == "link":
        body = friends(body)
        scripts.append(asset("friends.js"))
        styles.append(asset("friends.css"))
    if '<img ' in body:
        body = body.replace('sizes="(max-width: 760px) calc(100vw - 36px), 900px"', f'sizes="{SIZES}"')
        styles.append(asset("viewer.css"))
        scripts.append(asset("photos.js"))
        extras += '<script defer src="/plugins/lightbox.js?v=20260910m"></script>'
    if '<pre' in body:
        scripts.append(asset("copy.js"))
    if 'MathJax =' in source:
        # Simple products and powers need no runtime typesetter. Leave other TeX to MathJax.
        body = re.sub(r'<p>\$\$\s*([A-Za-z])=([A-Za-z])([A-Za-z])\^(\d+)\s*\$\$</p>',
                      r'<p><math display="block"><mi>\1</mi><mo>=</mo><mi>\2</mi>'
                      r'<msup><mi>\3</mi><mn>\4</mn></msup></math></p>', body)
    prose = re.sub(r'<(?:pre|code)\b[^>]*>.*?</(?:pre|code)>', '', body, flags=re.S)
    if 'MathJax =' in source and ('$' in prose or r'\(' in prose or r'\[' in prose):
        extras += '<script>MathJax = {tex:{inlineMath:[["$","$"]]}};</script><script async src="https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js"></script>'
    if kind == "post" and re.search(r'<h[1-6]\b', body):
        scripts.append(asset("toc.js"))
        tools = '''<div class="contents"><button class="gitiu-control toc-icon" aria-expanded="false"
aria-label="文章目录" aria-controls="chapters">目录</button><nav id="chapters" hidden></nav></div>'''
    comments = ""
    if 'id="cmButton"' in source:
        repo = re.search(r'(?:data-repo="|setAttribute\("repo",\s*")([^"]+)"', source)
        label = "留言 / 申请友链" if kind == "link" else "评论"
        number = f' data-issue="{issue}"' if issue else ""
        target = f"issues/{issue}" if issue else "issues"
        comments = f'''<div class="discussion"><button id="cmButton" class="gitiu-control" data-repo="{escape(repo[1])}"{number}>{label}</button>
<a href="https://github.com/{escape(repo[1])}/{target}" target="_blank" rel="noopener noreferrer">历史留言 · GitHub ↗</a></div>
<div role="status" id="comment-status"></div>
<div id="comments" class="giscus"></div>'''
    info = ""
    if post:
        tags = "".join(f'<a href="/tag.html#{quote(tag)}">{escape(tag)}</a>' for tag in post["labels"])
        info = f'<div class="byline"><time>{escape(post["createdDate"])}</time>{tags}</div>'
    scripts.append(asset("reading.js"))
    styles.append(asset("reading.css"))
    return f'''{info}{tools}<div class="markdown-body" id="postBody">{body}</div><!--end-post-->
{comments}{extras}'''


def copyright_footer(source):
    # Keep only the copyright line, including its year and home link.
    line = re.search(r'<div id="footer1">.*?</div>', source, re.S)[0]
    line = line.replace('href="https://www.gitiu.com"', 'href="/"')
    return f'<footer id="footer">{line}</footer>'


def render(path, kind, posts, timeline, bootstrap):
    source = path.read_text(encoding="utf-8")
    head = source.split("</head>", 1)[0]
    # Keep complete multiline descriptions, including quoted angle brackets.
    metadata = "\n".join(re.findall(r'''<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>|<title>.*?</title>|<link\b[^>]*rel=["'](?:icon|canonical|alternate)["'][^>]*>''', head, re.I | re.S))
    scripts = [asset("../home/home.js")]
    styles = [asset("base.css"), asset("journal.css"), asset("heading.css")]
    headings = {"tag": ("文章归档", "Archive"), "talk": ("说说", "Notes"),
                "link": ("友链", "Friends"), "about": ("关于", "About")}
    post = next((p for p in posts if p["postUrl"].lstrip("/") == "post/" + path.name), None)
    if kind in headings:
        title, caption = headings[kind]
    else:
        title = re.search(r'<h1 class="postTitle">(.*?)</h1>', source, re.S)[1]
        caption = "Note" if post and "说说" in post["labels"] else "Journal"
    if kind == "tag":
        content = archive(posts)
        scripts.append(asset("archive.js"))
        styles.append(asset("archive.css"))
        metadata = re.sub(r'<title>.*?</title>', '<title>文章归档 · Gitiu’s Blog</title>', metadata)
    elif kind == "talk":
        content = timeline
        styles.append(asset("talk.css"))
    else:
        url = ("post/" if kind == "post" else "") + path.name
        content = reading(source, kind, post, scripts, styles, issues().get(url))
    links = []
    for slug, label in [("tag","归档"), ("talk","说说"), ("link","友链"), ("about","关于")]:
        active = ' aria-current="page"' if kind == slug else ''
        links.append(f'<a href="/{slug}.html"{active}>{label}</a>')
    illustration = asset("postmark.svg" if kind == "link" else "ridge.svg")
    page_class = "gitiu-post-page " if kind in ("about", "link") else ""
    html = f'''<!DOCTYPE html>
<html lang="zh-CN" data-color-mode="light">
<head>
{metadata}
<style>
{chr(10).join(styles)}
</style>
</head>
<body class="{page_class}gitiu-{kind}-page">
<header id="header">
<a href="/" id="buttonHome" aria-label="首页">{brand()}</a>
<nav aria-label="探索博客">{"".join(links)}{asset("theme.html")}</nav>
</header>
<main id="content">
<div class="heading"><div><span>{caption}</span><h1 class="postTitle">{title}</h1></div>{illustration}</div>
{content}
</main>
{copyright_footer(source)}
<script type="module">
{chr(10).join(scripts)}
</script>
</body>
</html>
'''
    path.write_text(bootstrap(html, home=True), encoding="utf-8")



def build_cache(docs):
    routes = ["/", "/tag.html", "/talk.html", "/link.html", "/about.html", "/pages/talk.html"]
    routes += ["/" + p.name for p in sorted(docs.glob("page[0-9]*.html"))]
    routes += ["/post/" + p.name for p in sorted((docs / "post").glob("*.html"))]
    assets = ["/journal-nav.js", "/logos/mark.svg", "/plugins/lightbox.js?v=20260910m"]
    assets += ["/logos/" + p.name for p in sorted((docs / "logos").glob("gitiu-*.svg"))]
    (docs / "journal-nav.js").write_bytes((docs.parent / "static/journal-nav.js").read_bytes())
    (docs / "logos/mark.svg").write_bytes((docs.parent / "static/logos/mark.svg").read_bytes())
    worker = asset("worker.js")
    digest = hashlib.sha256(worker.encode())
    for url in routes + assets:
        path = docs / (url.lstrip("/").split("?")[0] or "index.html")
        digest.update(url.encode())
        if path.exists():
            digest.update(path.read_text(encoding="utf-8").encode())
    worker = worker.replace("__REVISION__", digest.hexdigest()[:16])
    worker = worker.replace("__PAGES__", json.dumps(routes)).replace("__ASSETS__", json.dumps(assets))
    (docs / "journal-sw.js").write_text(worker + "\n", encoding="utf-8")

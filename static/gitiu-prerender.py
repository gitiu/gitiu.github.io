import base64
import json
import re
from datetime import datetime
from html import escape
from pathlib import Path
import sys


BENTO_VERSION = "20260910m"
ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"

sys.path.insert(0, str(ROOT / "tools"))
from journal import pages as journal


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def ordered_posts(meta):
    posts = [item for key, item in meta.items() if key != "labelColorDict" and isinstance(item, dict)]
    return sorted(posts, key=lambda item: item.get("createdDate", ""), reverse=True)


def normalize_whitespace(value):
    return re.sub(r"\s+", " ", value or "").strip()


def strip_markdown(value):
    value = re.sub(r"!\[[^\]]*\]\([^)]+\)", "", value or "")
    value = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", value)
    value = re.sub(r"https?://\S+", "", value)
    value = re.sub(r"[#>*_`~-]", "", value)
    value = re.sub(r"^\d+\.\s*", "", value, flags=re.MULTILINE)
    return normalize_whitespace(value)


def summarize(post, max_length=34):
    labels = post.get("labels", [])
    cleaned = strip_markdown(post.get("description", ""))
    fallback = "短句、生活瞬间和一些当时的心情。" if "说说" in labels else "文章、照片和一段值得留下的时间。"
    if not cleaned:
        return fallback
    return cleaned[:max_length] + "..." if len(cleaned) > max_length else cleaned


def quote_from(post):
    lines = [
        normalize_whitespace(re.sub(r"https?://\S+", "", line))
        for line in (post.get("description") or "").splitlines()
    ]
    lines = [line for line in lines if line]
    preferred = next((line for line in lines if "夕阳" in line), None) or (lines[1] if len(lines) > 1 else "") or (lines[0] if lines else "") or post.get("postTitle", "")
    return preferred[:24] + "..." if len(preferred) > 24 else preferred


def label_kind(text):
    if text == "说说":
        return "talk"
    if text == "转载":
        return "repost"
    if text == "文章":
        return "article"
    return "neutral"


def label(text, kind):
    return f'<span class="gitiu-label-{kind}">{escape(str(text))}</span>'


def post_meta(post):
    parts = []
    if post.get("commentNum"):
        parts.append(label(post["commentNum"], "count"))
    parts.extend(label(item, label_kind(item)) for item in post.get("labels", []))
    if post.get("createdDate"):
        parts.append(label(post["createdDate"], "date"))
    return '<div class="gitiu-post-meta">' + "".join(parts) + "</div>"


def post_item(post):
    title = escape(post.get("postTitle", ""))
    desc = escape(summarize(post))
    href = escape(post.get("postUrl", "#"))
    return f'''
      <a class="gitiu-post-item" href="{href}">
        <div>
          <h2>{title}</h2>
          <p>{desc}</p>
        </div>
        {post_meta(post)}
      </a>'''


def render_home(page, config, posts, page_posts, index):
    # Retain Gmeek's SEO metadata and filing links, without its hidden header,
    # Primer stylesheet or scripts that depend on the replaced navigation.
    source = page.read_text(encoding="utf-8")
    head = source.split("</head>", 1)[0]
    metadata = re.findall(r'<meta\b[^>]*>|<title>.*?</title>|<link\b[^>]*rel=["\'](?:icon|canonical|alternate)["\'][^>]*>', head, re.I)
    metadata = "\n".join(metadata)
    footer = source.split('<div id="footer">', 1)[1].split('<script', 1)[0].strip()
    footer = re.sub(r'<span id="runday">.*?</span>', '', footer)
    footer = footer.replace('href="https://www.gitiu.com"', 'href="index.html"')
    articles = [post for post in page_posts if "说说" not in post.get("labels", [])][:4]
    talk = next((post for post in posts if "说说" in post.get("labels", [])), posts[0])
    article_count = sum("文章" in post.get("labels", []) for post in posts)
    notes = sum("说说" in post.get("labels", []) for post in posts)
    timeline = ""
    try:
        start = datetime.strptime(config.get("startSite", "10/24/2019"), "%m/%d/%Y")
        timeline = f'<time class="since" datetime="{start.date()}" title="始于 {start:%Y.%m.%d}">相伴 <b id="days">{(datetime.now()-start).days}</b> 天</time>'
    except ValueError:
        pass

    def asset(name):
        return journal.asset("../home/" + name)

    headline = escape(config["subTitle"])
    if headline.endswith("！"):
        headline = headline[:-1] + '<span>！</span>'
    # Inline only the seven characters used in the original slogan.
    fonts = ROOT / "tools" / "home" / "fonts"
    font = base64.b64encode((fonts / "zcool-xiaowei-heading.woff2").read_bytes()).decode("ascii")
    html = f'''<!DOCTYPE html>
<html lang="zh-CN" data-color-mode="light">
<head>
{metadata}
<style>
{journal.asset("base.css")}
{journal.asset("journal.css")}
/* ZCOOL XiaoWei — SIL OFL 1.1, see /fonts/ZCOOLXiaoWei-OFL.txt */
@font-face{{font-family:"ZCOOL XiaoWei";src:url(data:font/woff2;base64,{font}) format("woff2");font-display:swap;unicode-range:U+6211,U+6D3B,U+751F,U+7684,U+9047,U+9645,U+FF01}}
{asset("home.css")}
</style>
</head>
<body class="gitiu-home">
<header id="header">
<a href="/" id="buttonHome" aria-label="首页">{journal.brand()}</a>
<nav aria-label="探索博客"><a href="/tag.html">归档</a><a href="/talk.html">说说</a><a href="/link.html">友链</a><a href="/about.html">关于</a>{journal.asset("theme.html")}</nav>
</header>
<main id="content" class="gitiu-bento-grid">
  <section class="cover">
    <div class="intro">
      <h1>{headline}</h1>
      <div class="stats"><a href="/tag.html#文章"><b>{article_count}</b> 篇文章</a><a href="/talk.html"><b>{notes}</b> 则说说</a>{timeline}</div>
    </div>
    {asset("lake.svg")}
    <button id="motion" hidden aria-label="暂停风景动画" title="暂停风景动画"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zm7 0h3v14h-3Z"/><path d="M7 4v16l13-8Z"/></svg></button>
  </section>
  <section class="journal">
    <header><h2>{"最近更新" if not index else "往期文章"}</h2><a href="tag.html#文章">全部文章 ↗</a></header>
    <div class="gitiu-post-list">{"".join(post_item(post) for post in articles)}</div>
  </section>
  <aside><a class="gitiu-quick-card" href="talk.html">
    <header><span>最新说说</span><span>全部动态 ↗</span></header>
    <p>“{escape(quote_from(talk))}”</p>
    <time>{escape(talk.get("createdDate", ""))}</time>
  </a>
  <div class="extras">
    <a class="gitiu-control" href="tag.html?search" aria-label="搜索" title="搜索"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>搜索文章</a>
    <a class="gitiu-control" href="rss.xml"><svg viewBox="0 0 24 24"><circle cx="5" cy="19" r="1"/><path d="M4 11a9 9 0 0 1 9 9M4 4a16 16 0 0 1 16 16"/></svg>RSS 订阅</a>
  </div></aside>
</main>
<div id="footer">{footer}
<script>
(() => {{
{asset("home.js")}
{asset("days.js")}
{asset("motion.js")}
}})();
</script></div>
</body>
</html>
'''
    page.write_text(inject_theme_bootstrap(html, home=True), encoding="utf-8")


def talk_item(post):
    date = post.get("createdDate", "")
    month_day = date[5:].replace("-", ".") or "—"
    return f'''
      <a class="gitiu-talk-item" href="/{escape(post["postUrl"].lstrip("/"))}">
        <time class="gitiu-talk-date" datetime="{escape(date)}">{escape(month_day)}</time>
        <div class="gitiu-talk-body">
          <h3>{escape(post.get("postTitle", "未命名说说"))}</h3>
          <p>{escape(summarize(post, 110))}</p>
        </div>
        <span class="gitiu-talk-arrow" aria-hidden="true">↗</span>
      </a>'''


def talk_content(posts):
    talks = [post for post in posts if "说说" in post.get("labels", [])]
    years = {}
    for post in talks:
        years.setdefault(post.get("createdDate", "")[:4] or "未注明年份", []).append(post)
    groups = "".join(
        f'<section class="gitiu-talk-year"><h2 class="gitiu-year-heading">{escape(year)}<span>{len(items)} 条记录</span></h2>'
        f'<div class="gitiu-talk-list">{"".join(talk_item(post) for post in items)}</div></section>'
        for year, items in years.items()
    )
    return groups


def inject_theme_bootstrap(text, *, home=False):
    # Resolve stored/system theme before any blocking stylesheet or body paint.
    if not home and "gitiu-bento.css" not in text:
        return text
    text = re.sub(r"\s*<!-- gitiu-theme-start -->.*?<!-- gitiu-theme-end -->\s*", "", text, flags=re.DOTALL)
    bootstrap = """<!-- gitiu-theme-start -->
<script>(function(){var r=document.documentElement,m='light';try{m=localStorage.getItem('meek_theme')||'light'}catch(e){}if(!['light','dark','auto'].includes(m))m='light';r.setAttribute('data-color-mode',m);r.setAttribute('data-gitiu-system-dark',String(matchMedia('(prefers-color-scheme: dark)').matches));})();</script>
<style id="gitiu-first-paint">html{background-color:#f6f5f1;color:#30332e;color-scheme:light}html[data-color-mode="dark"]{background-color:#1c1e22;color:#dedfe3;color-scheme:dark}@media(prefers-color-scheme:dark){html[data-color-mode="auto"]{background-color:#1c1e22;color:#dedfe3;color-scheme:dark}}</style>
<!-- gitiu-theme-end -->
"""
    # Keep the encoding declaration ahead of the inline bootstrap.
    head = re.search(r"<head[^>]*>", text, re.IGNORECASE)
    if not head:
        return text
    charset = re.search(r"<meta[^>]*(?:charset|http-equiv=[\"']content-type)[^>]*>", text[head.end():], re.IGNORECASE)
    pos = head.end() + charset.end() if charset else head.end()
    if home:
        text = text.replace('rel="icon" href="/cat.svg"', 'rel="icon" href="/logos/mark.svg"')
    return text[:pos] + "\n" + bootstrap + text[pos:]


def update_asset_versions(text):
    text = re.sub(r"gitiu-bento\.(css|js)\?v=[A-Za-z0-9_-]+", rf"gitiu-bento.\1?v={BENTO_VERSION}", text)
    return re.sub(r"/plugins/lightbox\.js(?:\?v=[A-Za-z0-9_-]+)?", f"/plugins/lightbox.js?v={BENTO_VERSION}", text)


def update_versions_everywhere():
    for base in [DOCS, ROOT / "static"]:
        if not base.exists():
            continue
        for path in base.rglob("*"):
            if not path.is_file() or path.suffix.lower() not in {".html", ".js", ".css"}:
                continue
            text = path.read_text(encoding="utf-8")
            updated = update_asset_versions(text)
            if path.suffix.lower() == ".html":
                updated = inject_theme_bootstrap(updated)
            if updated != text:
                path.write_text(updated, encoding="utf-8")
    for rel in ["config.json", "blogBase.json"]:
        path = ROOT / rel
        if path.exists():
            text = path.read_text(encoding="utf-8")
            updated = update_asset_versions(text)
            if updated != text:
                path.write_text(updated, encoding="utf-8")


def main():
    (DOCS / "fonts").mkdir(exist_ok=True)
    (DOCS / "fonts/ZCOOLXiaoWei-OFL.txt").write_bytes((ROOT / "tools/home/fonts/OFL.txt").read_bytes())
    config = read_json(ROOT / "config.json")
    meta = read_json(DOCS / "gitiu-post-meta.json")
    posts = ordered_posts(meta)
    page_size = int(config.get("onePageListNum", 10))
    pages = [DOCS / "index.html"] + sorted(DOCS.glob("page[0-9]*.html"), key=lambda page: int(page.stem[4:]))
    for index, page in enumerate(pages):
        page_posts = posts[index * page_size : (index + 1) * page_size]
        if page_posts:
            render_home(page, config, posts, page_posts, index)
    timeline = talk_content(posts)
    for page in [DOCS / "talk.html", DOCS / "pages" / "talk.html", ROOT / "static" / "pages" / "talk.html"]:
        if page.exists():
            journal.render(page, "talk", posts, timeline, inject_theme_bootstrap)
    for kind in ["link", "about", "tag"]:
        page = DOCS / f"{kind}.html"
        if page.exists():
            journal.render(page, kind, posts, timeline, inject_theme_bootstrap)
    for page in sorted((DOCS / "post").glob("*.html")):
        journal.render(page, "post", posts, timeline, inject_theme_bootstrap)
    update_versions_everywhere()
    journal.build_cache(DOCS)


if __name__ == "__main__":
    main()

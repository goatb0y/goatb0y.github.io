import datetime
import html
import json
import os
import re

SITE_URL = "https://sid.com.de"
SITE_AUTHOR = "Siddharth Arya"
DEFAULT_HERO_IMAGE = "/assets/images/dithered-sid.PNG"

CONTENT_DIR = "content"
OUTPUT_DATA_FILE = os.path.join("assets", "js", "data.js")
CSS_DIR = os.path.join("assets", "css")
CSS_ENTRY_FILE = os.path.join(CSS_DIR, "styles.css")
CSS_BUNDLE_FILE = os.path.join(CSS_DIR, "bundle.css")
INDEX_TEMPLATE_FILE = "index.html"
MANIFEST_FILE = ".build-manifest.json"
SITEMAP_FILE = "sitemap.xml"
FEED_FILE = "feed.xml"

PROTECTED_ROOTS = {"assets", "content", "data", "scripts", "node_modules", ".git", ".github"}


def parse_markdown_file(filepath):
    with open(filepath, "r", encoding="utf-8") as f:
        file_content = f.read()

    frontmatter = {}
    content = ""

    if file_content.startswith("---"):
        parts = file_content.split("---", 2)
        if len(parts) >= 3:
            fm_text = parts[1]
            content = parts[2]
            for line in fm_text.split("\n"):
                if ":" in line:
                    key, val = line.split(":", 1)
                    frontmatter[key.strip().lower()] = val.strip().strip('"').strip("'")
        else:
            content = file_content
    else:
        content = file_content

    return frontmatter, content.strip()


def compute_word_count(markdown_text):
    """Strip markdown image/code/formatting syntax and count prose words."""
    text = re.sub(r"```[\s\S]*?```", " ", markdown_text)
    text = re.sub(r"!\[[^\]]*\]\([^)]*\)(?:\{[^}]*\})?", " ", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"[#*_`>-]", " ", text)
    words = re.findall(r"\b\w+\b", text)
    return len(words)


def extract_hero_image(frontmatter, markdown_text):
    """Return explicit hero frontmatter, first markdown image, or site default."""
    explicit = frontmatter.get("hero")
    if explicit:
        return explicit if explicit.startswith("/") else "/" + explicit
    match = re.search(r"!\[[^\]]*\]\(([^)]+)\)", markdown_text)
    if match:
        img_path = match.group(1).strip()
        return img_path
    return DEFAULT_HERO_IMAGE


def parse_tags(frontmatter, collection):
    raw_tags = frontmatter.get("tags", "")
    if raw_tags:
        tags = [t.strip() for t in raw_tags.split(",") if t.strip()]
        if tags:
            return tags
    return [collection]


def collect_posts():
    blog_data = []
    if not os.path.exists(CONTENT_DIR):
        print(f"Directory '{CONTENT_DIR}' not found.")
        return blog_data

    for root, _, files in os.walk(CONTENT_DIR):
        for filename in sorted(files):
            if not filename.endswith(".md"):
                continue

            filepath = os.path.join(root, filename)
            rel_path = os.path.relpath(filepath, CONTENT_DIR)
            path_parts = rel_path.split(os.sep)

            collection = "Misc"
            sub_collection = "General"
            if len(path_parts) >= 3:
                collection = path_parts[0]
                sub_collection = path_parts[1]
            elif len(path_parts) == 2:
                collection = path_parts[0]
                sub_collection = "General"
            elif len(path_parts) == 1:
                collection = "General"
                sub_collection = "Posts"

            frontmatter, content = parse_markdown_file(filepath)

            title = frontmatter.get("title", filename.replace(".md", ""))
            date = frontmatter.get("date", "Unknown Date")
            summary = frontmatter.get("summary", "")

            post_id = frontmatter.get("slug")
            if not post_id:
                post_id = frontmatter.get(
                    "id", rel_path.replace(os.sep, "-").replace(" ", "-").lower()[:-3]
                )
            post_id = post_id.strip("/")

            word_count = compute_word_count(content)
            reading_time = max(1, round(word_count / 200))
            hero_image = extract_hero_image(frontmatter, content)
            tags = parse_tags(frontmatter, collection)

            blog_data.append(
                {
                    "id": post_id,
                    "title": title,
                    "date": date,
                    "collection": collection,
                    "subCollection": sub_collection,
                    "summary": summary,
                    "tags": tags,
                    "wordCount": word_count,
                    "readingTime": reading_time,
                    "heroImage": hero_image,
                    "content": content,
                }
            )

    blog_data.sort(key=lambda x: x["date"], reverse=True)
    return blog_data


def write_data_js(blog_data):
    os.makedirs(os.path.dirname(OUTPUT_DATA_FILE), exist_ok=True)
    with open(OUTPUT_DATA_FILE, "w", encoding="utf-8") as f:
        json_data = json.dumps(blog_data, indent=4, ensure_ascii=False)
        f.write(f"const blogData = {json_data};\n")
    print(f"Built {OUTPUT_DATA_FILE} with {len(blog_data)} posts.")


def bundle_css():
    if not os.path.exists(CSS_ENTRY_FILE):
        print(f"Warning: {CSS_ENTRY_FILE} not found; skipping CSS bundle.")
        return

    with open(CSS_ENTRY_FILE, "r", encoding="utf-8") as f:
        entry_css = f.read()

    imports = re.findall(r"""@import\s+url\(['"]?([^'")]+)['"]?\)\s*;""", entry_css)
    chunks = [
        "/* =========================================================================\n"
        "   bundle.css — Auto-generated by build.py from styles.css partials\n"
        "   ========================================================================= */\n"
    ]

    for rel_partial in imports:
        partial_path = os.path.join(CSS_DIR, rel_partial)
        if not os.path.exists(partial_path):
            print(f"Warning: CSS partial '{partial_path}' not found.")
            continue
        with open(partial_path, "r", encoding="utf-8") as pf:
            chunks.append(f"\n/* --- {rel_partial} --- */\n")
            chunks.append(pf.read().rstrip() + "\n")

    with open(CSS_BUNDLE_FILE, "w", encoding="utf-8") as bf:
        bf.write("\n".join(chunks))
    print(f"Bundled {len(imports)} CSS partials into {CSS_BUNDLE_FILE}.")


def is_safe_post_id(post_id):
    if not post_id:
        return False
    parts = [p for p in post_id.split("/") if p]
    if not parts:
        return False
    if parts[0].lower() in PROTECTED_ROOTS:
        return False
    for part in parts:
        if part in {".", ".."} or part.startswith("."):
            return False
        if not re.match(r"^[a-zA-Z0-9_-]+$", part):
            return False
    return True


def markdown_to_basic_noscript_html(md_text):
    """Minimal safe HTML conversion for crawler/noscript fallback blocks."""
    cleaned = re.sub(r"!\[([^\]]*)\]\([^)]*\)(?:\{[^}]*\})?", "", md_text)
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", cleaned) if p.strip()]
    html_parts = []
    for para in paragraphs:
        if para.startswith("### "):
            html_parts.append(f"<h3>{html.escape(para[4:].strip())}</h3>")
        elif para.startswith("## "):
            html_parts.append(f"<h2>{html.escape(para[3:].strip())}</h2>")
        elif para.startswith("# "):
            html_parts.append(f"<h1>{html.escape(para[2:].strip())}</h1>")
        elif para == "---":
            html_parts.append("<hr>")
        else:
            html_parts.append(f"<p>{html.escape(para)}</p>")
    return "\n".join(html_parts)


def load_manifest():
    if not os.path.exists(MANIFEST_FILE):
        return []
    try:
        with open(MANIFEST_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            return data.get("routes", [])
    except Exception:
        return []


def cleanup_stale_routes(old_routes, new_routes):
    stale = set(old_routes) - set(new_routes)
    for route_file in stale:
        if os.path.exists(route_file):
            os.remove(route_file)
            parent = os.path.dirname(route_file)
            while parent and parent not in {".", ""}:
                try:
                    os.rmdir(parent)
                    parent = os.path.dirname(parent)
                except OSError:
                    break


def absolute_asset_url(path):
    if path.startswith("http://") or path.startswith("https://"):
        return path
    return f"{SITE_URL}{path if path.startswith('/') else '/' + path}"


def prerender_routes(blog_data):
    if not os.path.exists(INDEX_TEMPLATE_FILE):
        print(f"Warning: {INDEX_TEMPLATE_FILE} not found; skipping route prerendering.")
        return

    with open(INDEX_TEMPLATE_FILE, "r", encoding="utf-8") as f:
        template = f.read()

    old_routes = load_manifest()
    generated_routes = []

    for post in blog_data:
        post_id = post["id"]
        if not is_safe_post_id(post_id):
            print(f"Skipping unsafe route slug '{post_id}'.")
            continue

        page_url = f"{SITE_URL}/{post_id}"
        page_title = f"{post['title']} — {SITE_AUTHOR}"
        description = post["summary"] or f"{post['title']} ({post['collection']})"
        og_image = absolute_asset_url(post["heroImage"])

        ld_json = json.dumps(
            {
                "@context": "https://schema.org",
                "@type": "BlogPosting",
                "headline": post["title"],
                "description": description,
                "datePublished": post["date"],
                "image": og_image,
                "url": page_url,
                "author": {
                    "@type": "Person",
                    "name": SITE_AUTHOR,
                    "url": SITE_URL,
                },
            },
            ensure_ascii=False,
        )

        rendered = template
        rendered = re.sub(
            r"<title>.*?</title>",
            f"<title>{html.escape(page_title)}</title>",
            rendered,
            count=1,
            flags=re.DOTALL,
        )
        rendered = re.sub(
            r'<meta\s+name="description"\s+content="[^"]*"\s*/?>',
            f'<meta name="description" content="{html.escape(description, quote=True)}">',
            rendered,
            count=1,
        )
        rendered = re.sub(
            r'<link\s+rel="canonical"\s+href="[^"]*"\s*/?>',
            f'<link rel="canonical" href="{html.escape(page_url, quote=True)}">',
            rendered,
            count=1,
        )

        meta_replacements = {
            'property="og:type"': "article",
            'property="og:title"': page_title,
            'property="og:description"': description,
            'property="og:url"': page_url,
            'property="og:image"': og_image,
            'name="twitter:title"': page_title,
            'name="twitter:description"': description,
            'name="twitter:image"': og_image,
        }
        for attr_key, attr_val in meta_replacements.items():
            pattern = rf'(<meta\s+{re.escape(attr_key)}\s+content=")[^"]*(")'
            rendered = re.sub(
                pattern,
                lambda m, v=html.escape(attr_val, quote=True): m.group(1) + v + m.group(2),
                rendered,
                count=1,
            )

        rendered = re.sub(
            r'<script\s+type="application/ld\+json">.*?</script>',
            f'<script type="application/ld+json">{ld_json}</script>',
            rendered,
            count=1,
            flags=re.DOTALL,
        )

        rendered = re.sub(
            r'(<script(?:\s+defer)?\s+src="/assets/js/app\.js")',
            lambda m: f'<script>window.__INITIAL_POST_ID__ = {json.dumps(post_id)};</script>\n    {m.group(1)}',
            rendered,
            count=1,
        )

        noscript_block = (
            "<noscript><article class=\"noscript-article\" style=\"padding:24px;max-width:760px;margin:0 auto;\">"
            f"<h1>{html.escape(post['title'])}</h1>"
            f"<p><strong>{html.escape(post['date'])}</strong> — {html.escape(description)}</p>"
            f"{markdown_to_basic_noscript_html(post['content'])}"
            "</article></noscript>\n</body>"
        )
        rendered = rendered.replace("</body>", noscript_block, 1)

        out_dir = os.path.join(*post_id.split("/"))
        os.makedirs(out_dir, exist_ok=True)
        out_path = os.path.join(out_dir, "index.html").replace("\\", "/")
        with open(out_path, "w", encoding="utf-8") as out_f:
            out_f.write(rendered)
        generated_routes.append(out_path)

    cleanup_stale_routes(old_routes, generated_routes)
    with open(MANIFEST_FILE, "w", encoding="utf-8") as mf:
        json.dump(
            {
                "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "routes": sorted(generated_routes),
            },
            mf,
            indent=2,
        )
    print(f"Pre-rendered {len(generated_routes)} static route(s).")


def write_sitemap_and_feed(blog_data):
    today_iso = datetime.date.today().isoformat()
    sitemap_entries = [
        f"  <url>\n    <loc>{SITE_URL}/</loc>\n    <lastmod>{today_iso}</lastmod>\n    <priority>1.0</priority>\n  </url>"
    ]
    for post in blog_data:
        loc = f"{SITE_URL}/{post['id']}"
        lastmod = post["date"] if re.match(r"^\d{4}-\d{2}-\d{2}$", post["date"]) else today_iso
        sitemap_entries.append(
            f"  <url>\n    <loc>{html.escape(loc)}</loc>\n    <lastmod>{lastmod}</lastmod>\n    <priority>0.8</priority>\n  </url>"
        )

    sitemap_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(sitemap_entries)
        + "\n</urlset>\n"
    )
    with open(SITEMAP_FILE, "w", encoding="utf-8") as sf:
        sf.write(sitemap_xml)

    rss_items = []
    for post in blog_data:
        link = f"{SITE_URL}/{post['id']}"
        pub_date = post["date"]
        try:
            dt = datetime.datetime.strptime(post["date"], "%Y-%m-%d").replace(
                tzinfo=datetime.timezone.utc
            )
            pub_date = dt.strftime("%a, %d %b %Y 00:00:00 +0000")
        except ValueError:
            pass

        rss_items.append(
            "    <item>\n"
            f"      <title>{html.escape(post['title'])}</title>\n"
            f"      <link>{html.escape(link)}</link>\n"
            f"      <guid isPermaLink=\"true\">{html.escape(link)}</guid>\n"
            f"      <pubDate>{html.escape(pub_date)}</pubDate>\n"
            f"      <category>{html.escape(post['collection'])}</category>\n"
            f"      <description>{html.escape(post['summary'])}</description>\n"
            "    </item>"
        )

    now_rfc = datetime.datetime.now(datetime.timezone.utc).strftime("%a, %d %b %Y %H:%M:%S +0000")
    feed_xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<?xml-stylesheet type="text/xsl" href="/feed.xsl"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n'
        "  <channel>\n"
        f"    <title>{SITE_AUTHOR} // Personal Logs</title>\n"
        f"    <link>{SITE_URL}/</link>\n"
        f"    <atom:link href=\"{SITE_URL}/feed.xml\" rel=\"self\" type=\"application/rss+xml\" />\n"
        "    <description>Service design, design research, makerspaces, and existential systems.</description>\n"
        "    <language>en</language>\n"
        f"    <lastBuildDate>{now_rfc}</lastBuildDate>\n"
        + "\n".join(rss_items)
        + "\n  </channel>\n"
        "</rss>\n"
    )
    with open(FEED_FILE, "w", encoding="utf-8") as ff:
        ff.write(feed_xml)
    print(f"Generated {SITEMAP_FILE} and {FEED_FILE}.")


def build_all():
    blog_data = collect_posts()
    write_data_js(blog_data)
    bundle_css()
    prerender_routes(blog_data)
    write_sitemap_and_feed(blog_data)


if __name__ == "__main__":
    build_all()

<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:atom="http://www.w3.org/2005/Atom">
  <xsl:output method="html" encoding="UTF-8" doctype-system="about:legacy-compat"/>

  <xsl:template match="/">
    <html lang="en">
      <head>
        <meta charset="UTF-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
        <title><xsl:value-of select="/rss/channel/title"/> — RSS 2.0</title>
        <link rel="icon" type="image/svg+xml" href="/assets/images/favicon.svg"/>
        <link rel="preconnect" href="https://fonts.googleapis.com"/>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous"/>
        <link href="https://fonts.googleapis.com/css2?family=Anaheim:wght@400..800&amp;family=JetBrains+Mono:wght@400;500;600;700&amp;display=swap" rel="stylesheet"/>
        <style>
          :root {
            --bg: #04060b;
            --panel: #090d16;
            --border: #1b2538;
            --border-strong: #2b3a55;
            --text-bright: #eef2f6;
            --text-main: #c2ccd8;
            --text-muted: #7f90a8;
            --accent: #38bdf8;
            --accent-dim: rgba(56, 189, 248, 0.12);
            --accent-alt: #818cf8;
            --font-sans: 'Anaheim', -apple-system, BlinkMacSystemFont, sans-serif;
            --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;
          }
          * { box-sizing: border-box; margin: 0; padding: 0; }
          body {
            background: var(--bg);
            color: var(--text-main);
            font-family: var(--font-sans);
            line-height: 1.6;
            min-height: 100vh;
          }
          .topbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 12px 24px;
            border-bottom: 1px solid var(--border);
            background: var(--panel);
            font-family: var(--font-mono);
            font-size: 0.72rem;
            letter-spacing: 0.12em;
            text-transform: uppercase;
          }
          .brand {
            color: var(--text-bright);
            font-weight: 700;
          }
          .back-link {
            color: var(--accent);
            text-decoration: none;
            border: 1px solid var(--border-strong);
            padding: 5px 10px;
            border-radius: 3px;
            transition: background-color 0.2s, border-color 0.2s;
          }
          .back-link:hover {
            border-color: var(--accent);
            background: var(--accent-dim);
          }
          .container {
            max-width: 820px;
            margin: 0 auto;
            padding: 36px 20px 64px 20px;
          }
          .banner {
            background: var(--panel);
            border: 1px solid var(--border);
            border-left: 3px solid var(--accent);
            border-radius: 4px;
            padding: 20px;
            margin-bottom: 28px;
          }
          .kicker {
            font-family: var(--font-mono);
            font-size: 0.68rem;
            color: var(--accent);
            letter-spacing: 0.14em;
            text-transform: uppercase;
            margin-bottom: 6px;
          }
          h1 {
            font-size: 1.8rem;
            color: var(--text-bright);
            margin-bottom: 8px;
          }
          .banner p {
            font-size: 0.98rem;
            margin-bottom: 16px;
          }
          .feed-url-row {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            align-items: center;
          }
          .feed-url-input {
            flex: 1;
            min-width: 220px;
            background: var(--bg);
            border: 1px solid var(--border-strong);
            color: var(--text-bright);
            font-family: var(--font-mono);
            font-size: 0.78rem;
            padding: 8px 12px;
            border-radius: 3px;
          }
          .copy-btn {
            background: var(--accent-dim);
            border: 1px solid var(--accent);
            color: var(--accent);
            font-family: var(--font-mono);
            font-size: 0.7rem;
            font-weight: 700;
            letter-spacing: 0.1em;
            text-transform: uppercase;
            padding: 9px 14px;
            border-radius: 3px;
            cursor: pointer;
          }
          .copy-btn:hover {
            background: var(--accent);
            color: var(--bg);
          }
          .section-label {
            font-family: var(--font-mono);
            font-size: 0.7rem;
            color: var(--text-muted);
            letter-spacing: 0.14em;
            text-transform: uppercase;
            margin-bottom: 14px;
          }
          .items {
            display: flex;
            flex-direction: column;
            gap: 14px;
          }
          .item-card {
            background: var(--panel);
            border: 1px solid var(--border);
            border-radius: 4px;
            padding: 18px 20px;
            transition: border-color 0.2s;
          }
          .item-card:hover {
            border-color: var(--accent-alt);
          }
          .item-meta {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            align-items: center;
            font-family: var(--font-mono);
            font-size: 0.68rem;
            color: var(--text-muted);
            letter-spacing: 0.08em;
            text-transform: uppercase;
            margin-bottom: 6px;
          }
          .item-cat {
            color: var(--accent-alt);
            border: 1px solid var(--border-strong);
            padding: 1px 6px;
            border-radius: 2px;
          }
          .item-title {
            display: inline-block;
            font-size: 1.25rem;
            font-weight: 700;
            color: var(--text-bright);
            text-decoration: none;
            margin-bottom: 6px;
          }
          .item-title:hover {
            color: var(--accent);
          }
          .item-desc {
            font-size: 0.96rem;
            color: var(--text-main);
          }
        </style>
      </head>
      <body>
        <header class="topbar">
          <span class="brand">SID.COM.DE // RSS 2.0 FEED</span>
          <a class="back-link" href="/">← RETURN TO SITE</a>
        </header>
        <main class="container">
          <section class="banner">
            <div class="kicker">LIVE WEB SYNDICATION // RSS 2.0</div>
            <h1><xsl:value-of select="/rss/channel/title"/></h1>
            <p>This is a live RSS 2.0 feed. Copy the feed URL below into your feed reader (Feedly, NetNewsWire, Reeder, Inoreader) to subscribe.</p>
            <div class="feed-url-row">
              <input class="feed-url-input" id="rss-feed-url" type="text" readonly="readonly">
                <xsl:attribute name="value">
                  <xsl:value-of select="/rss/channel/atom:link/@href"/>
                </xsl:attribute>
              </input>
              <button class="copy-btn" id="copy-rss-btn" type="button">COPY URL</button>
            </div>
          </section>

          <div class="section-label">PUBLISHED FIELD LOGS (<xsl:value-of select="count(/rss/channel/item)"/>)</div>
          <div class="items">
            <xsl:for-each select="/rss/channel/item">
              <article class="item-card">
                <div class="item-meta">
                  <span><xsl:value-of select="pubDate"/></span>
                  <xsl:if test="category">
                    <span class="item-cat"><xsl:value-of select="category"/></span>
                  </xsl:if>
                </div>
                <a class="item-title">
                  <xsl:attribute name="href">
                    <xsl:value-of select="link"/>
                  </xsl:attribute>
                  <xsl:value-of select="title"/>
                </a>
                <p class="item-desc"><xsl:value-of select="description"/></p>
              </article>
            </xsl:for-each>
          </div>
        </main>
        <script><![CDATA[
          (function () {
            var btn = document.getElementById('copy-rss-btn');
            var input = document.getElementById('rss-feed-url');
            if (!btn || !input) return;
            if (!input.value) {
              input.value = window.location.href;
            }
            btn.addEventListener('click', function () {
              var text = input.value || window.location.href;
              if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).then(function () {
                  btn.textContent = 'COPIED';
                  setTimeout(function () { btn.textContent = 'COPY URL'; }, 1800);
                });
              } else {
                input.select();
                document.execCommand('copy');
                btn.textContent = 'COPIED';
                setTimeout(function () { btn.textContent = 'COPY URL'; }, 1800);
              }
            });
          })();
        ]]></script>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>

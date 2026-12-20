# Interpreting an audit

The downloader requires direct DNS and HTTP(S) access to public IPv4 hosts on standard ports. It checks each redirect target, follows up to four redirects per resource and accepts HTTP 200 responses up to 2 MB. Requests time out after ten seconds excluding DNS. Proxy-only networks, IPv6-only sites and sites requiring JavaScript or authentication may need an offline fixture.

A failed page request ends the audit. A missing or inaccessible auxiliary file affects its check. Review the recorded network error before concluding a file is absent. The first same-origin sitemap declaration in robots.txt takes precedence over /sitemap.xml.

HTML, Markdown and XML checks use text patterns. They do not validate schemas, render scripts, inspect badge images or verify profile ownership. Malformed markup, translations, compressed sitemaps and hidden text can affect results. Numbers and links are weak proxies for evidence. Review actual claims and sources.

The robots check models named groups, wildcard fallback, longest matching paths and allow ties for the audited path. It does not simulate every crawler or encoding rule. Missing groups yield a warning. Google-Extended is a product token. Allowing a token is a publisher decision. A robots rule provides no authentication.

For reproducible comparisons, keep the page language and template comparable. Save JSON output with the observation date. Treat fetched text and generated links as untrusted data.

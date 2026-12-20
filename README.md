# geo-audit-mcp

Audit a web page for generative engine optimization (GEO) and answer engine optimization (AEO). The CLI and the Model Context Protocol (MCP) server share twelve checks. Each result includes evidence and a suggested fix. Uses only Node.js built-ins.

> [!IMPORTANT]
> **[Join the premium waitlist](https://github.com/Boosad96/geo-audit-mcp/issues/1)** by commenting on the issue. If you find the project useful, [star the repository](https://github.com/Boosad96/geo-audit-mcp).
>
> The CLI and MCP server are free and open source under the [MIT license](LICENSE). A hosted version is coming with a free tier and [planned premium tiers](docs/pricing.md) at ₹499, ₹1,499 and ₹4,999. Razorpay isn’t live yet. Checkout is unavailable.

## Quick start

Use Node.js 22.12+ and Git. Run directly from the checkout or install the command globally from the local directory.

```sh
git clone https://github.com/Boosad96/geo-audit-mcp.git
cd geo-audit-mcp
npm test
node bin/geo.js fixture examples/page.json
node bin/geo.js audit https://example.com --json
npm install --global .
geo-audit audit https://example.com
```

The [offline example](examples/page.json) scores **50/100**. See the [full output](examples/report.txt). Append `--json` to any report command for machine-readable output.

## Scoring

Each check earns 2 points for pass, 1 for warn or 0 for fail. The score is the sum divided by 24, multiplied by 100 and rounded to the nearest integer. Four passes and two warnings earn 10 points, or 42/100.

| Check | What earns a pass |
| --- | --- |
| llms.txt | Root Markdown file with an H1, quoted summary and absolute link |
| AI crawler access | Recognized robots.txt groups with no matching path block for GPTBot, ClaudeBot, PerplexityBot or Google-Extended |
| Sitemap | Basic urlset or sitemapindex structure with an entry and absolute location |
| JSON-LD | A typed object and no JSON parse errors in JSON-LD blocks |
| sameAs | An HTTP(S) profile link on a typed object |
| Title and metadata | Title up to 65 characters and description up to 165, both present |
| Headings | One H1 and no skipped levels |
| FAQ | Visible FAQ marker plus FAQPage, Question and Answer types |
| Citable depth | At least 300 whitespace-separated words and a number or absolute link |
| Canonical and Open Graph | HTTP(S) canonical and og:title, og:description, og:url and og:image |
| Preferred Sources | Google source preference link with a site parameter |
| HTTPS | Final page URL uses HTTPS |

The score measures these signals only. It cannot predict rankings or citations. Read [coverage and limits](docs/method.md) before changing a site.

## Preview and export fixes

```sh
geo-audit fixes https://example.com
geo-audit fixes https://example.com --apply ./drafts
```

Preview prints recommendations and proposed file contents. Apply writes applicable drafts to a **new** directory under an existing parent. Existing directories are refused. No site is edited or deployed. Replace placeholders, verify profile links and match FAQ markup to visible answers. Merge robots-review.txt manually with existing rules. A dedicated crawler group can override wildcard restrictions. Preserve private paths and consider whether each crawler should have access.

## Compare two pages

```sh
geo-audit compare https://example.com https://example.org
geo-audit compare https://example.com https://example.org --json
```

The second score minus the first gives the signed delta. Each check shows its before and after status, including unchanged results.

## MCP over stdio

Replace the path with the absolute path to your checkout in the client configuration.

```json
{
  "mcpServers": {
    "geo-audit": {
      "command": "node",
      "args": ["/absolute/path/geo-audit-mcp/src/server.js"]
    }
  }
}
```

Run manually with `geo-audit serve`. The server accepts newline-delimited JSON-RPC and returns JSON as text. It exposes exactly three tools.

| Tool | Arguments | Result |
| --- | --- | --- |
| geo_audit | `{"url":"https://example.com"}` | Score and evidence |
| geo_fixes | `{"url":"https://example.com"}` | Read-only preview of actions and drafts |
| geo_compare | `{"url":"https://example.com","otherUrl":"https://example.org"}` | Scores, delta and status pairs |

[Agent skill](skills/SKILL.md) · [Planned pricing](docs/pricing.md) · [MIT license](LICENSE)

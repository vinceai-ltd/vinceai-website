# Technical SEO & Content Audit

**Scope:** All 31 HTML pages, `sitemap.xml`, `robots.txt`, `llms.txt`, and 6 unpublished drafts in `drafts/insights/`.

---

## Technical SEO Verification (`tests/run.mjs`)
- **Unique Titles & Meta Descriptions:** All 31 HTML pages have unique `<title>` tags and unique meta descriptions between 70 and 165 characters.
- **Canonical URLs:** All 31 pages point to apex `https://vinceai.co.uk/...` (no `www` mismatch).
- **Heading Hierarchy:** Every page has exactly one `<h1>` and zero skipped heading levels.
- **Structured Data:**
  - `index.html`: `Organization`, `ProfessionalService`, and `FAQPage` JSON-LD (Company No. `17307271`).
  - `pricing.html`: `OfferCatalog` JSON-LD matching all 7 package prices (`£0` to `£9,000` + `£1,850/mo`).
  - Service & landing pages: `Service` JSON-LD.
- **Indexability:** `robots.txt` allows `/` (disallows `/thank-you.html` which also has `noindex, follow`) and points to `https://vinceai.co.uk/sitemap.xml` (29 indexable URLs).
- **Unpublished Insight Drafts:** 6 drafts in `drafts/insights/` (`01`–`06`) remain separate and unpublished pending CEO editorial approval.

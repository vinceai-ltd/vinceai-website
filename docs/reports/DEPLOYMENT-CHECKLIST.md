# Production Deployment Checklist

**Target Branch:** `feature/vinceai-revenue-recovery` → `main`  
**Pre-condition:** Complete `CEO-APPROVAL-CHECKLIST.md` before merging or deploying.

1. Merge `feature/vinceai-revenue-recovery` into `main` only after CEO approval.
2. Deploy static files (`*.html`, `services/`, `assets/`, `config/`, `.htaccess`, `robots.txt`, `sitemap.xml`, `llms.txt`, `site.webmanifest`) to the production web root. Do **not** publish `drafts/` or `tests/` if excluded from public webroot, or restrict access.
3. Verify `.htaccess` clean-URL rewrites (`/workflow-review`, `/pricing`, `/book-consultation`) and `https://vinceai.co.uk/` apex redirect.
4. Submit one controlled live test enquiry on `https://vinceai.co.uk/book-consultation` and confirm delivery to `hello@vinceai.co.uk`.
5. Optionally deploy `integrations/google-apps-script/WebsiteEnquiriesWebhook.gs` with `WEBHOOK_SECRET` in Script Properties if automated Google Sheets logging is approved.
6. Submit updated `sitemap.xml` in Google Search Console and re-run Lighthouse on live URLs.

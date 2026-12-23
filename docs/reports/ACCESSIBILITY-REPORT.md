# Accessibility Report (`axe-core` & Keyboard/Motion Testing)

**Tools:** `axe-core` via Playwright + Chromium, Keyboard Navigation Checks, `prefers-reduced-motion` Emulation, and `tests/run.mjs` across all 31 HTML files.

---

## 1. Automated `axe-core` Results (After Contrast Fix)

| Page | Violations | Passes | Fix Applied During Audit |
|---|---|---|---|
| `index.html` | **0** | 42 | Fixed `.offer-spotlight .eyebrow` from `#666666` (3.65:1) to `#C0C0C0` (11.5:1) on `#000000` |
| `workflow-review.html` | **0** | 44 | Same `.offer-spotlight .eyebrow` contrast fix |
| `book-consultation.html` | **0** | 45 | — |
| `pricing.html` | **0** | 41 | — |
| `case-studies.html` | **0** | 41 | — |
| `education-automation.html` | **0** | 39 | — |
| `contact.html` | **0** | 46 | — |
| `services.html` | **0** | 41 | — |

## 2. Keyboard & Reduced Motion Verification
- First `Tab` targets `.skip-link` (`Skip to content`).
- Mobile `.nav-toggle` expands/collapses cleanly (`aria-expanded="true"` / `"false"`), and `Escape` closes and returns focus.
- Problem cards (`data-problem-card`) and FAQ accordions (`data-faq-trigger`) expose `aria-expanded` and `aria-controls`.
- `prefers-reduced-motion: reduce` disables transitions/animations and sets `.reveal` opacity to `1`.

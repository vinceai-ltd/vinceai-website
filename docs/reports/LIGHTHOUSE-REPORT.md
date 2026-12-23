# Lighthouse Performance & Quality Report

**Test Environment:** Local production-equivalent static server (`http://127.0.0.1:8000/`)  
**Tool:** Lighthouse CLI (`lighthouse` + Headless Google Chrome, 3 runs per page, mobile throttling default)  
**Targets:** Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95, LCP ≤ 2,500 ms, CLS ≤ 0.1

---

## Measured Medians (3 Runs per Priority Page)

| Page | Performance | Accessibility | Best Practices | SEO | LCP (ms) | CLS | TBT (ms) |
|---|---|---|---|---|---|---|---|
| `index.html` | **100** | **100** | **100** | **100** | 1,054 | 0 | 0 |
| `workflow-review.html` | **100** | **100** | **100** | **100** | 1,055 | 0 | 0 |
| `book-consultation.html` | **100** | **100** | **100** | **100** | 1,054 | 0 | 0 |
| `pricing.html` | **100** | **100** | **100** | **100** | 1,055 | 0 | 0 |
| `case-studies.html` | **100** | **100** | **100** | **100** | 1,352 | 0 | 0 |
| `education-automation.html` | **100** | **100** | **100** | **100** | 1,052 | 0 | 0 |
| `contact.html` | **100** | **100** | **100** | **100** | 1,052 | 0 | 0 |
| `services.html` | **100** | **100** | **100** | **100** | 1,053 | 0 | 0 |

*Note: Localhost network latency is lower than public internet TTFB; re-run Lighthouse against `https://vinceai.co.uk/` after deployment.*

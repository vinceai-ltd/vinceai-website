# Email & Lead Capture Delivery Test Report

**Form Handler:** Web3Forms (`https://api.web3forms.com/submit`, `access_key: 4426e9fc-749f-4993-b48e-621b1ae1bf85`)  
**Intended Mailbox:** `hello@vinceai.co.uk`  
**CSP Rules (`.htaccess`):** `connect-src` and `form-action` explicitly permit `https://api.web3forms.com`.

---

## Verification Scope & Distinction

1. **Frontend Validation & Error Handling (Verified):**
   - Tested via Playwright on `book-consultation.html`: submitting an empty form blocks submission, focuses the first invalid field, and renders `aria-live="polite"` inline errors (`This field is required.` / `Please confirm before sending.`).
   - 15-second client-side duplicate submission guard and honeypot (`botcheck`) field verified.
2. **Mocked Backend Acceptance (Verified):**
   - Intercepted `POST https://api.web3forms.com/submit` in Playwright; confirmed `full-name`, `email`, `company`, `problem`, `service`, `consent`, `landing_page`, `referrer`, `utm_source`, `utm_campaign`, and `submitted_at` are transmitted and redirect cleanly to `thank-you.html`.
   - Verified failure recovery message (`Submission could not be completed automatically. Please email hello@vinceai.co.uk or call +44 7366 859926.`).
3. **Actual Live Email Delivery (Not Verified Locally):**
   - Per safety rules, no real customer emails were sent during local testing. Live delivery to `hello@vinceai.co.uk` must be verified with one controlled test submission immediately after production deployment.

# Rollback Plan

If any issue is discovered after deploying `feature/vinceai-revenue-recovery`:

1. **Git Rollback:** Revert `main` back to the pre-release commit (`0db5e7f`):
   ```bash
   git checkout main
   git revert --no-commit 0db5e7f..HEAD && git commit -m "revert: restore pre-revenue-recovery site"
   ```
   *(Or re-deploy the `0db5e7f` static artifact directly to the hosting root.)*
2. **CRM Webhook Rollback:** If `WebsiteEnquiriesWebhook.gs` was deployed, disable the Web App deployment in Google Apps Script; Web3Forms continues delivering enquiries directly to `hello@vinceai.co.uk` with zero data loss.
3. **DNS / Hosting:** No DNS, database, or hosting architecture changes were made, so rollback is purely static file restoration (< 2 minutes).

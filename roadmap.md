# Manual order availability
- [x] Add persistent manual admin switch and enforce it for new orders.
- [x] Show paused state to customers without affecting existing orders.
- [x] Test pause/resume acceptance rules; verify menu-to-checkout still works.
- [ ] Verify actual admin pause/resume and customer readback — blocked: no authorized admin session available; user must sign in to preview.

# Password recovery
- [x] Replace emailed-code screen with a recovery-link flow and separate new-password page.
- [x] Keep staff activation separate and preserve existing admin and ordering functionality.
- [x] Verify validation, invalid links, simulated email request, simulated recovery-link password update and return to login on mobile/desktop; no real inbox available.
- [ ] Verify a real email link and subsequent sign-in — requires access to a test recovery email.
# Mixed orders and receipt deduplication
- [x] Save per-item serving choice and show it in checkout, kitchen, admin and print.
- [x] Enforce unique transfer references and file fingerprints; support staff review/search.
- [x] Run 11 rule tests and verify real-product checkout choices on desktop/mobile, takeaway override, paused state, and receipt reference validation; verify database unique indexes. Five legacy receipts remain explicitly unverified; edited images are not detected by exact-byte hashes.
- [x] Add per-line quantity splitting between dine-in and takeaway, with separate kitchen/admin/print lines; omit zero quantities and preserve the total. All 15 rule tests pass; verified a real five-juice cart as 3 dine-in / 2 takeaway on desktop and mobile, counter boundaries, unchanged price, and switching order types. Live submission remains blocked by the existing manual pause.
- [ ] Verify actual mixed order submission/readback and receipt upload/reuse rejection — blocked: café ordering is manually paused; no valid new transfer receipt available. Preserve the paused state until the user resumes.

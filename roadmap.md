# Multi-branch management — this phase only
- [ ] Review current relationships, permissions, order creation, and admin navigation.
- [ ] Add branches, staff branch membership, nullable order branch links, and a default branch for new website orders.
- [ ] Enforce owner/branch isolation in database policies and privileged server mutations; leave legacy unassigned orders owner-only.
- [ ] Add responsive branch management, manager assignment, and staff branch transfer without replacing current roles.
- [ ] Test owner, branch manager, employee, cross-branch denial, legacy orders, and unchanged public catalog/order rules.
- [ ] Report changed files, tables, policies, and verified/unverified checks; do not start payroll, inventory, expenses, or customer branch selection.

# Homepage LCP
- [x] Confirm homepage as the worst sufficiently sampled page: attached LCP p75 5.028s (268 readings); exact-window query 5.002s (266 readings), FCP 5.005s (356 readings).
- [x] Remove external font stylesheet dependency while retaining original typefaces; preload and prioritize the main photo; show first-screen copy without opacity animation.
- [ ] Verify desktop/mobile rendering, priority/preload behaviour, font loading, and build.

# Selected security findings
- [x] Replace log/default invitations with protected configuration; disable automatic first-admin assignment; reject self-granted permissions and non-staff/admin deletion.
- [x] Verify 20 rule tests, live browser rejection of default invitation, private invitation grants, preserved admin, and successful build; mark five selected findings fixed. Real privileged staff mutations remain untested without an authorized session.
- [ ] Restrict bank destination editing — requires user approval to remove bank managers' existing write access.
- [ ] Restrict payment-state changes to payment reviewers — requires user approval to remove order/kitchen staff's existing payment write access.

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

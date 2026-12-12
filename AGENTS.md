<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- New order availability is stored in café settings, changed through existing settings permissions, and checked by both the submission handler and an insert-only database trigger so pausing never blocks existing order updates.
- Password recovery uses Cloud Auth email links and a public `/reset-password` page; route recovery events and legacy Site URL links there so recovery sessions never bypass the new-password form.
- Use the shared PasswordInput for password and confirmation fields so visibility toggles remain consistent without changing form validation or submission.
- Store per-line serving type separately from the parent order; force all lines to takeaway for takeaway orders so mixed dine-in orders retain one bill and table.
- Use the shared quantity splitter for checkout counters and submitted lines; complementary counts preserve the cart total and omit empty lines.
- Normalize receipt references and hash original file bytes with Web Crypto; unique database indexes prevent concurrent reuse, and the insert trigger atomically advances the order without changing existing access policies.
- Legacy receipts without identity metadata remain reviewable and are explicitly marked unverified; do not claim exact-file deduplication detects edited images or proves bank payment.
- Staff invitations use service-only staff_invitation_settings, never activity logs or a default code, so log writers cannot mint staff access.
- Admin bootstrap only checks existing roles and never assigns them, because first-visitor ownership is unsafe after setup.
- Check staff mutation targets before privileged writes: no self-editing, and deletion requires a non-admin staff record to protect unrelated accounts.
- Serve the existing café fonts from CDN assets via local fonts.css with font-display swap, not a blocking third-party stylesheet, to keep first paint independent of Google Fonts.
- Preload only the homepage hero image on its own route, set high fetch priority, and keep above-fold copy visible without an opacity entrance animation to avoid delayed LCP.

# Personal contact pilot — production approval candidate

Updated 27 December 2026. This Draft PR prepares one bilingual contact form for
carlleger.github.io. It authorizes no merge, publication, form/network activation,
Worker deployment, recovery window, secret change or paid service.

## Decisions and evidence

- The owner approved the notice baseline, 30-day inquiry retention, daily manual
  purge and maximum 7-day encrypted backup retention from original creation.
  Final FR/EN text includes Canadian rights, possible foreign processing, and
  Turnstile's distinct roles for site protection and bot-detection improvement.
- The proportionate privacy assessment recommends the defined personal pilot.
  The owner reports that the Free account's native DPA page expressly incorporates
  Cloudflare DPA v6.4 (effective 3 April 2026) in the Self-Serve agreement. The
  documentary contract reserve is lifted, considering sections 1.1(c), 3, 7 and
  9.1 together. No separate signature date is inferred or legal compliance certified.
  Foreign legal access, subprocessors and non-Canadian processing remain risks;
  PRP/CBPR do not replace applicable Canadian laws or certify this application.
- Future visitor archives use private local storage and a dedicated offline USB
  drive, not Google Drive. Keys remain in the approved separate custody locations.
- The owner completed real synthetic FR/EN submissions in ordinary Chrome with
  mandatory Turnstile. Both were reread in Inbox/D1 through authenticated API
  queries, then removed; Inbox/deliveries were empty and the form/network closed.
  No raw SQL, payload, credential, private review dossier or backup is in this PR.
- Both owner passkeys already have distinct successful logins. A post-enrollment
  encrypted backup was restored locally with integrity/FK checks, 21 tables,
  21 indexes, four migrations, two passkey records and empty business tables.
  Its USB copy and return had identical SHA-256; the owner reports safe ejection
  and separate offline storage. This is not a complete account-recovery drill.
- Reuse the prior 17 frontend scenarios, 9 privacy/analytics delta scenarios,
  successful manual FR/EN recipe and operator validations. Final text-only checks
  and CI are reported in this PR; none is a new authentication/security audit.

The six prepared integration files remain the foundation. The final revision
only changes notices, the two About summaries and this operator guide. Contact
links, metadata, language routes, CSS, client and analytics logic are preserved.
No framework, font, third-party runtime or extra Worker is added.

## Closed configuration and initial analytics policy

The review candidate deliberately retains `enabled:false`,
`privacyNoticeApproved:false`, `analyticsApproved:false`. The privacy flag is a
release lock, not a denial of the owner's prior text approval. Final text/EFVP
disposition belongs with the separate launch approval.

GA4 remains disabled on both form pages even with saved analytics consent; other
pages retain their existing behavior. The dormant conversion hook accepts no
entered fields and only follows a confirmed successful storage response. Enabling
contact analytics is not a launch prerequisite and needs separate future approval
and stream-configuration verification. No live Analytics test is required here.

Keep the existing backend, origin and passkey RP ID, DB, ASSETS, five secrets,
owner pin and auth epoch. `AUTH_MODE=passkey`, `AUTH_RECOVERY_ENABLED=false`,
recovery START/UNTIL empty, `EMAIL_MODE=disabled`. Preview URLs remain disabled;
no domains, routes, cron, Queue/email trigger or Git integration is introduced.
Deploy Hooks remain unverified, an explicitly accepted residual uncertainty.
There is no recovery opening, new enrollment, migration or Worker upload for launch.

## Daily USB backup and recovery procedure

Carl is the sole operator; no substitute or guaranteed recovery time is claimed.
Use the existing approved private backup helpers, not commands copied into public
documentation. Each remote export or restoration still requires its own scope of
authorization; this guide does not grant it. Keep all clear SQL outside Git and
outside synchronized folders, in the approved private working directory.

1. On the trusted PC, connect only the dedicated USB drive; confirm its identity
   and sufficient space. Do not format it. Its current FAT32 format has a 4 GiB
   single-file ceiling and no NTFS permissions; archive encryption is essential.
2. Export only the approved database, record timestamp/size/SHA-256 privately.
   Never copy clear SQL or keys to USB. Encrypt locally in 7-Zip: 7z, AES-256,
   encrypted filenames. Enter the existing archive password personally through
   the private UI, never in CLI arguments, logs, chat or public files.
3. Run 7-Zip Test, copy only the encrypted archive to USB, copy it back into the
   private restore-check area and compare SHA-256 of source, USB and return.
   A changed archive, failed test or lack of space means stop; preserve last good
   backup within the seven-day policy, do not report success or remove safeguards.
4. For an authorized restore drill, extract privately, compare restored SQL SHA,
   import into an isolated local database and verify integrity/schema. Reuse
   unchanged schema checks; no restoration into the live D1 or passkey replacement.
   After acceptance remove only identified temporary SQL/local database files.
5. Keep archives at most seven days from original export, not from a later copy.
   Inspect/delete expired copies daily in every controlled location; keep a
   minimal deletion/revocation record separately. Do not delete keys or evidence.
   For the existing pre-visitor lot, all archive copies, including its historical
   private Drive copies, expire no later than **3 January 2027 03:01:22 UTC**
   (**2 January 2027 22:01:22 EST**). This is not a future visitor-Drive workflow.
6. Eject safely, wait for Windows permission, disconnect and store USB separately
   from the PC and recovery keys. Do not describe a connected USB as offline.
   After any real restoration keep collection closed, reapply deletion and
   credential/session revocation decisions, then verify before reopening.

A byte-identical copy reuses the prior restoration evidence; it is not a new
decryption or complete recovery test. A single USB can fail or be lost. Retention
of provider technical copies follows provider policies; seven days refers to our
controlled archives. D1 Free recovery history is separately seven days.

## Activation protocol — separate owner GO required

1. Approve this exact candidate and final FR/EN privacy/EFVP disposition. Record
   the seven-day pilot's UTC start/end. Verify latest CI and only volatile
   Free/quotas/target/closure state immediately before the authorized operation.
   A material unexplained difference or payment requirement means stop.
2. Reuse the verified post-enrollment backup while it is within retention and no
   intervening D1 change requires a new baseline. Do not repeat an export merely
   to replay tests. If stale or expired, obtain a distinct backup authorization.
3. Only within the launch GO, enable production workers.dev on the existing
   Worker; keep Preview false and recovery false. Use the validated bounded
   readiness checks for health, login ASSETS and anonymous admin refusal. If any
   protection or expected version differs, close network immediately and stop.
4. Owner signs in with an existing passkey, verifies the exact dedicated project
   and form, origin, fields, 30 days and no email. Verify no synthetic business
   rows remain before visitors; preserve authentication and audit records. Enable
   only that existing form. Do not recreate it or mix future QA with visitor data.
5. Apply only `enabled:true` and `privacyNoticeApproved:true` in
   `assets/js/steaforms-config.js`, keeping `analyticsApproved:false`. Record the
   resulting activation SHA and successful CI against the authorized two-line
   delta; any other change requires approval. Merge/publish only under explicit
   owner authorization covering that activation candidate. This Draft alone is inert.
6. In an ordinary browser check FR/EN rendering and one identified synthetic smoke
   inquiry, confirmation and Inbox durability, then remove only that fixture.
   Keep email/LinkedIn alternatives and monitor initial service/quotas. Do not
   infer field Core Web Vitals, traffic, conversion rates or certification.
7. If an API token is separately authorized, use only the existing target Worker,
   narrow temporary scope, then revoke immediately and remove its dedicated local
   entry after verification. No new token is authorized by this runbook.

## Operation, stop conditions and rollback

Daily manual owner maintenance uses the existing authenticated/CSRF-protected
`POST /api/admin/maintenance`, bounded to 500 expired rows per category per call.
Review backlog; retention can overrun during incidents or absence. Inquiries
expire after 30 days; audit/anti-abuse aggregates follow the existing 90-day
maintenance policy. No cron, automatic email or public maintenance endpoint.

Review Inbox/quotas morning and evening, purge/backup/expiry daily. Pause new
collection if absence, incident, storage or quotas prevent the routine. Keep
failure messages honest and anti-abuse fail-closed. Workers Free limits are
100,000 requests/day and 10 ms CPU/request; D1 Free: 5 million rows read/day,
100,000 written/day, 5 GB account storage. Exhaustion can make service unavailable;
no automatic upgrade, paid monitor, card or subscription. Target **0 CAD recurring**.

Normal rollback: disable the single form through owner administration, close
production workers.dev, verify closure and Preview false, then disable the
frontend or revert the **complete PR integration/activation change set** while
preserving unrelated commits and existing contact links. Reverting just the last
privacy-documentation commit does not remove the earlier integration. Never force
push main. On an incident close network first, then handle remaining cleanup.
Do not delete inquiries, D1, passkeys, secrets or ASSETS, restore a database or
open recovery as a frontend rollback. Preserve payload-free incident evidence.

Personal owner review assisted by ChatGPT/Codex only, no independent human review
or security/legal/accessibility certification. Previously accepted risks stay
open, including foreign processing, sole-operator availability, delayed purge,
unverified deploy hooks and incomplete account recovery. No guarantee of RPO/RTO.

References: [DPA v6.4](https://www.cloudflare.com/cloudflare-customer-dpa/),
[Self-Serve](https://www.cloudflare.com/terms/),
[Turnstile privacy](https://www.cloudflare.com/turnstile-privacy-policy/),
[D1 location](https://developers.cloudflare.com/d1/configuration/data-location/),
[D1 recovery](https://developers.cloudflare.com/d1/reference/time-travel/),
[D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/),
[Workers limits](https://developers.cloudflare.com/workers/platform/limits/).

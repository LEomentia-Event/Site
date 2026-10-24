# RCA — leomentia-event.fr (deployment `leomentia-preview`)

Active/live run: `94dadf7a-bc25-4c09-aedf-6002489ef9a4` (redeploy, success). Live URL: https://leomentia-preview.emergent.host · custom domains www.leomentia-event.fr + leomentia-event.fr (both verified). frontend_type=cloudflare, tier_0, arm64.

---

## Issue 1 — Contact form emails not delivered in production

### Verdict: Backend + infra are healthy. Brevo ACCEPTED both emails (HTTP 2xx) in production. Non-delivery is a Brevo-side deliverability problem, NOT our infra, NOT the API key, NOT an "Authorized IPs" block.

### Evidence
1. **Code semantics** (`/app/backend/server.py`, `send_brevo_email`, lines 192–232): the line `logger.info("Brevo email sent to {to_email} ...")` is emitted **only** inside `if resp.status_code in (200, 201):`. Every failure path logs instead:
   - `Brevo attempt N failed ({status}) to {to_email}: ...` (WARNING) for non-2xx (e.g. 401 bad key, 400 sender-not-validated),
   - `Brevo attempt N exception to {to_email}: ...` (WARNING) for timeouts/network,
   - `Brevo email failed after retries (last {status}) ...` (ERROR) after 3 attempts.
   Guard at top: if `BREVO_API_KEY`/`BREVO_SENDER_EMAIL` were empty it would log `... not configured; email skipped` and return — that did not happen.

2. **Production logs (active run, last 24h)** — 6 matching lines, no warnings/errors:
   ```
   INFO: ... "POST /api/contact HTTP/1.1" 200 OK          (13:23)
   server - INFO - Brevo email sent to contact@leomentia-event.fr (Nouvelle demande de Alexis - Léomentia Event)
   server - INFO - Brevo email sent to alexis59357@hotmail.fr (Léomentia Event ✨ Parlons de votre joli projet)
   INFO: ... "POST /api/contact HTTP/1.1" 200 OK          (13:26)
   server - INFO - Brevo email sent to contact@leomentia-event.fr (Nouvelle demande de Alexis - Léomentia Event)
   server - INFO - Brevo email sent to alexis141992+123encre@gmail.com (Léomentia Event ✨ ...)
   ```
   Both the admin (contact@leomentia-event.fr) and the prospect confirmation were logged as **sent**, meaning Brevo returned 200/201 for each. No `401`, no `400`, no "unrecognised IP"/authorized-IP rejection, no timeout, no `failed after retries`.

3. **Prod DB** (`leomentia-preview-test_database.contacts`, 9 docs): the two test submissions are persisted — `alexis59357@hotmail.fr` @ 2026-10-24T13:23:39 and `alexis141992+123encre@gmail.com` @ 2026-10-24T13:26:02. The schema stores no email-status/error field (the app only logs send outcomes, it does not record them on the document), so there is nothing in the DB indicating a send failure — consistent with the logs showing success.

4. **Secrets (active run):** `BREVO_API_KEY`, `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `RECIPIENT_EMAIL`(via ADMIN/RECIPIENT) are all present and non-empty. A non-empty key that yields a 2xx from Brevo is a *valid* key (a bad key returns 401, which we do not see). Values themselves are never exposed.

### Why "works in preview, fails in prod" even though both get 2xx
Brevo's transactional endpoint returns **201 = accepted/queued**, not "delivered". A message can be accepted via API and then dropped/bounced/blocked by Brevo before reaching the inbox. Since the prod egress IP is clearly NOT blocked (we got 2xx, not 401/403) and the key/sender are accepted, the failure is in delivery. The most likely causes, all on the Brevo account side:
- Sender domain/email (`BREVO_SENDER_EMAIL`) not fully authenticated (SPF/DKIM) on the Brevo account that **prod's** key belongs to → messages accepted then blocked/spam-filtered.
- Prod's `BREVO_API_KEY`/`BREVO_SENDER_EMAIL` may point at a **different Brevo account** than the preview environment (custom secrets can diverge between preview and the Secrets tab). A different/older account could accept via API but have sending suspended, under-review, or daily-quota-exhausted.
- Account-level restriction (new-account review / free-plan limit) → 201 accepted, not delivered.

### Fix (User — Brevo dashboard + Secrets tab; nothing to change in our infra or code)
- Open the Brevo dashboard → **Transactional → Email Activity/Logs** for the account prod's `BREVO_API_KEY` belongs to, and look up the two test sends (13:23 / 13:26 on 2026-10-24). The per-recipient status (delivered / soft-bounce / hard-bounce / blocked / spam) is the ground truth and will point at the exact cause.
- Verify the **sender** (`BREVO_SENDER_EMAIL`) is a validated sender with SPF + DKIM authenticated on that account.
- Confirm the account is not suspended / under review / over its daily quota.
- In Deployment Panel → **Secrets**, confirm prod `BREVO_API_KEY` and `BREVO_SENDER_EMAIL` reference the **same working Brevo account** used in preview; if they diverged, set them to the preview/working values and redeploy. (Values are not readable by me; I can only confirm they are present and that the key currently returns 2xx.)

---

## Issue 2 — Build failure (`yarn build` exit 1) — ALREADY RESOLVED; latest deploy is LIVE

### Verdict: The most recent build SUCCEEDED and the app is live. The failures referenced were earlier attempts; the fix (install Chromium via `apk`) is now present in the manifests and the build is green.

### Timeline (recent_runs)
- `3dd004fb` 12:50 — FAILED. `yarn build` postbuild → `node scripts/prerender.js`. Verbatim:
  ```
  [prerender] FATAL: no Chrome/Chromium binary found.
    SEO prerendering cannot run, which would ship a CSR-only build with empty <head> meta.
    Install Google Chrome / Chromium in the build environment, or set PUPPETEER_EXECUTABLE_PATH
    to its path. Checked: PUPPETEER_EXECUTABLE_PATH, /usr/bin/google-chrome(-stable), /usr/bin/chromium(-browser).
  error Command failed with exit code 1.
  ```
- `60f8cf36` 13:02 — FAILED. An interim fix hard-coded a Debian install; the frontend base image is Alpine:
  ```
  #11 [frontend-build  2/15] RUN echo "...Installing chromium..." && apt-get update && apt-get install -y chromium && rm -rf /var/lib/apt/lists/*
  #11 0.127 /bin/sh: apt-get: not found
  #11 ERROR: process "/bin/sh -c ... apt-get ..." did not complete successfully: exit code: 127
  /workspace/build-frontend-artifacts.sh: line 75: apt-get: not found
  [FRONTEND_BUILD] WARNING: chromium install failed; prerender may fail
  ... [prerender] FATAL: no Chrome/Chromium binary found. ... error Command failed with exit code 1.
  ```
- `cd5864b8` 13:08 — SUCCEEDED (initial). `94dadf7a` 13:16 — SUCCEEDED (redeploy, currently LIVE).

### Root cause
`frontend/scripts/prerender.js` uses **puppeteer-core**, which does NOT bundle a browser. The stock frontend build image (`customer-apps-node-base`, Alpine-based: `apk` present, **no `apt-get`**) contains **no Chromium** at any of the probed paths (`PUPPETEER_EXECUTABLE_PATH`, `/usr/bin/google-chrome(-stable)`, `/usr/bin/chromium(-browser)`). prerender.js intentionally `exit(1)` when no browser is found, failing the `build` script → `yarn build` exit 1. The first remediation assumed Debian (`apt-get`) and failed with exit 127 on Alpine.

### Does Chromium exist in the build image, and at what path?
- Stock image: **No** Chromium, and no `apt-get`.
- Current manifests now **install it at build time**: the Dockerfile `frontend-build` stage and `build-frontend-artifacts.sh` both detect the package manager and run `apk add --no-cache chromium nss freetype harfbuzz ca-certificates ttf-freefont` (falling back to `apt-get` only if present). On the Alpine base this lands the binary at `/usr/bin/chromium-browser` (symlinked `/usr/bin/chromium`), which prerender.js then finds. The subsequent builds (`cd5864b8`, `94dadf7a`) completed and pushed images successfully.

### Fix: none required — build is green and the app is live. 
If a future build regresses on this, it would mean the apk-based Chromium install was removed from the Dockerfile/build-frontend-artifacts.sh, or the frontend base image changed. (Optional Code consideration for E1: prerender.js hard-exits 1 by design; the build therefore depends on Chromium being installed at build time, which the current manifests handle.)

# Client Feedback & Private Escalation Engine

Demo project for **CreatPix Infotech LLP** ([creatpix.com](https://creatpix.com)), a Certified Shopify Partner and web agency in Satellite, Ahmedabad.

After a project is delivered and the invoice is paid, a client who has **opted in** gets one WhatsApp message with two equal buttons:

- **Write a Google review**: opens Google's own review form in a new tab. Every client gets the same Google page. The button goes through `/r/<projectId>`, which records "Review Link Opened" and redirects.
- **Tell us privately**: opens `/p/<projectId>`, a page that only holds the private form. The client picks topics and an optional note. Gemini summarises it, the founder gets a WhatsApp alert, and a row is added to Google Sheets.


Stack: Next.js (App Router) + TypeScript + Tailwind CSS + lucide-react. All demo data is fictional.

## Architecture

```
 Presenter (/demo)                     Client phone (/p/CPX-xxx)
 ┌──────────────────────┐              ┌──────────────────────────────┐
 │ Simulator / Tables   │  iframe      │ Private form only            │
 │ Integration Status   │─────────────▶│ (Google button: /r/CPX-xxx)  │
 └─────────┬────────────┘              └──────────────┬───────────────┘
           │ POST /api/trigger, GET /api/state        │ POST /api/event
           ▼                                          ▼
 ┌────────────────────────────────────────────────────────────────────┐
 │ Next.js route handlers (Node runtime, zod validation, rate limits) │
 └───┬───────────────┬───────────────────┬───────────────────┬────────┘
     ▼               ▼                   ▼                   ▼
 Upstash Redis   Google Sheets       Gemini REST        WhatsApp Cloud API
 (else memory)   (Apps Script)       (escalations only) (Meta)
```

Redis, Sheets, Gemini and WhatsApp are independent. If one is missing or fails, a warning is logged (never a secret), it shows amber in the **Integration Status** panel on `/demo`, and the flow continues.

### Opt-in

Nothing is sent to a client unless they are marked as opted in: the **WhatsApp_Opt_In** column of `1_Client_Deliveries` (type `Yes`), or the tick box in the demo's Add client form. The app only records the flag. It cannot prove consent: collect it yourself (contract, onboarding form) first. Setting it to `No` stops further sends. Clients without opt-in show a "No WhatsApp opt-in" tag, and **Mark paid** / the sheet's `Paid` edit will not send. If you set `Yes` on a row that is already `Paid`, the message goes out at that moment.

### Statuses

`Pending` → `Paid` → `WhatsApp Link Sent` → `Review Link Opened` | `Issue Escalated`

The lifecycle status is stored in the `Invoice_Status` column of `1_Client_Deliveries`. **"Review Link Opened" only means the client opened the Google link.** Google does not tell us whether a review was posted.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000/demo`. The nav at the top links the **Control center** (`/demo`), the **Explainer** (`/demo-explain`, a one-page walkthrough of the flow with an annotated screenshot, for people who have not seen the demo), and the client page, next to **Sync** and **Reset**. With **no env vars** the app runs in Demo Mode:

| Works in Demo Mode (no keys) | Needs credentials |
|---|---|
| Private form page, simulator, countdown, WhatsApp-style preview with both buttons | Real WhatsApp delivery (Meta token + phone number ID) |
| Private escalation with rule-based urgency, summary and reply | Gemini summaries (`GEMINI_API_KEY`) |
| Red escalation cards, status table, Reset Demo | Rows in Google Sheets (Apps Script URL + secret) |
| In-memory state (one server instance) | State shared across Vercel instances / surviving cold starts (Upstash) |
| Google button shows a "not configured" message | Real Google review link (`NEXT_PUBLIC_GOOGLE_PLACE_ID`) |

Copy `.env.example` to `.env.local` and fill in only what you want. Restart `npm run dev` after changes.

## PMS connection (pms.creatpix.com)

The PMS can start the same flow as **Mark Invoice Paid** by calling a webhook:

```
POST https://<your-app>/api/pms-webhook
x-webhook-secret: <WEBHOOK_SECRET>        (or Authorization: Bearer <secret>)
Content-Type: application/json

{ "event": "invoice.paid", "event_id": "INV-2043", "client_name": "Ananya Desai",
  "whatsapp_number": "919876543210", "project_name": "Custom Shopify Store",
  "timestamp": "2026-12-21T10:42:00Z" }
```

- The client is created as **Paid** and the two-button WhatsApp message is sent straight away (no countdown). There is no opt-in step for PMS events: consent is covered by the agreement with the PMS owner.
- **Field names are matched loosely** because the real payload is not known yet (see the alias lists at the top of [lib/pms.ts](lib/pms.ts); `data`/`payload` wrappers and a few other names are accepted). When the PMS team sends their sample JSON, adjust those lists.
- If the payload has an `event`/`type`/`status` field, it must contain *paid*, *deliver*, *complet*, *done*, *success*, *settled* or *closed*, otherwise the call is ignored. If there is no such field, every call counts.
- `event_id` (or `invoice_id`, `id`, ...) is used to ignore duplicates. Without one, the same phone + project inside 10 minutes counts as a duplicate.
- Responses: `200` accepted, duplicate or ignored (the PMS should not retry); `401` bad secret; `422` no usable name or India number (`91` + 10 digits); `400` invalid JSON.
- `/demo` has a **PMS connection** panel: the URL to copy, a **Send sample event** button (same code path, no secret needed), and the last events with their outcome. `GET /api/pms-webhook` is a health check.
- Set `WEBHOOK_SECRET` (shared with the PMS team) in the deployed environment; without it the webhook answers 401.

## Getting each credential

### Gemini
1. Go to [Google AI Studio](https://aistudio.google.com/apikey) and create an API key.
2. Set `GEMINI_API_KEY`. Optionally set `GEMINI_MODEL` (default `gemini-3.1-flash-lite`) and `GEMINI_FALLBACK_MODEL` (default `gemini-flash-lite-latest`). Model names change over time; check the current list in AI Studio if you get HTTP 404 in the panel.
3. The key is sent in the `x-goog-api-key` header, never in a URL. On 503/429 the app retries once after 1s, then tries the fallback model, then uses the rule-based fallback.

### Meta WhatsApp Cloud API
1. In [Meta for Developers](https://developers.facebook.com/) create an app, add the **WhatsApp** product, and open **API Setup**.
2. Copy the **Phone number ID** into `WHATSAPP_PHONE_NUMBER_ID`. Generate a token and put it in `WHATSAPP_ACCESS_TOKEN`. The temporary token expires in about 24 hours; use a System User token for anything longer.
3. Under **To**, add and verify every recipient number (yours, the founder's, each demo client). Numbers use the form `91XXXXXXXXXX`, no `+`.
4. Set `FOUNDER_WHATSAPP_NUMBER` to the founder's number in the same format.
5. **Templates (optional):** create the templates, then put their names in the env vars.
   - `WA_TEMPLATE_CLIENT_BUTTONS` (the two-button message, recommended). Category Utility > Default. Body: `Hi {{1}}, thank you for working with CreatPix on your {{2}}. We would value your feedback. Choose whichever you prefer.` Two **Visit website** buttons, both **Dynamic URL**. In the Website URL box type only the start of the address: `https://<your-app>/r/` for `Write a Google review` and `https://<your-app>/p/` for `Tell us privately`. Do **not** type `{{1}}` yourself: Meta shows a grey `{{1}}` badge after the box and adds the variable itself (typing it produces `%7B%7B1%7D%7D` in the URL). Sample URLs: `https://<your-app>/r/CPX-204` and `https://<your-app>/p/CPX-204`. The app fills each button's variable with the project ID.
   - `WA_TEMPLATE_FOUNDER_ALERT` body: `Private escalation from {{1}} ({{2}}). Urgency: {{3}}. Summary: {{4}} Suggested reply: {{5}}`
6. **If no client template is set**, the app sends free-form text with both links as equal plain links.
   **If a template variable is empty**, the app sends free-form text. That only delivers **inside the 24-hour window after the recipient has messaged your business number**. The Integration Status panel says so.

Error codes are translated to plain language: 100 (token and phone number ID mismatch), 190 (token expired), 131030 (recipient not in allowed list), 131047 (24-hour window closed), 132001 (template not found). If a template is rejected with 132001 the app automatically retries with the language codes `en` and `en_GB` before giving up, because a template created as plain "English" has code `en`, not `en_US`.

### Google Sheets (Apps Script)
1. Create a new Google Sheet.
2. For each CSV in [google-sheet-templates/](google-sheet-templates/): create a tab named exactly `1_Client_Deliveries` / `2_Private_Escalations`, then **File > Import > Upload**, choose the CSV, import location **Replace current sheet**.
3. **Extensions > Apps Script**. Replace the contents with [Code.gs](google-sheet-templates/apps-script/Code.gs).
4. Make up a long random string. Paste it into `SHARED_SECRET` at the top of `Code.gs`, and set the **same value** as `WEBHOOK_SECRET` in the app env. Set `APP_URL` in `Code.gs` to your **deployed** URL (Apps Script cannot reach localhost).
5. **Deploy > New deployment > Web app**. Execute as: **Me**. Who has access: **Anyone**. Click Deploy.
6. Google shows an "unverified app" prompt: **Authorize access** > choose your account > **Advanced** > **Go to (project) (unsafe)** > **Allow**. This is your own script.
7. Copy the **/exec** URL into `GOOGLE_SHEETS_WEBAPP_URL`.
8. In the Apps Script editor pick the function **installTrigger** in the dropdown and click **Run** (once). Approve the extra permissions (it needs "connect to an external service" to tell the app about edits). This is what makes typing `Paid` in the sheet work.
9. **After any edit to Code.gs:** Deploy > Manage deployments > pencil icon > Version: **New version** > Deploy. Saving alone does not update the live URL.

Apps Script cannot read custom headers, so the secret travels inside the JSON body in both directions. If the secret is missing or wrong, the script returns `Unauthorized` and the panel turns amber.

### Two-way sync with the sheet

The sheet and the app stay in step in three ways:

| Direction | When | What happens |
|---|---|---|
| App to sheet | Every status change, escalation, new client | Row upserted by `Project_ID` (escalations appended) |
| Sheet to app, live | You edit a row in `1_Client_Deliveries` | The `onSheetEdit` trigger posts the row to `/api/sheet-hook`. A new row becomes a client. Setting `Invoice_Status` to **Paid** sends the WhatsApp link, just like **Mark Invoice Paid**, and writes `WhatsApp Link Sent` back. |
| Both ways, bulk | **Sync from Sheet** button (also runs once when `/demo` opens) | All sheet rows are pulled in; app-only rows are pushed to the sheet. |

Details:
- **Newer wins.** For a client that exists on both sides, the copy with the later `Status_Updated_At` wins. The edit trigger stamps that column for you.
- **A new row can be added by hand.** Type a `Client_Name`; the script fills `Project_ID` (next `CPX-n`) and `Invoice_Status = Pending`. Put the number in as `91XXXXXXXXXX`.
- **Only edits trigger anything.** Rows pulled in by *Sync from Sheet* never send WhatsApp messages, even if they say Paid. Only a live edit of `Invoice_Status` does.
- **Status is only applied if that cell was edited**, so renaming a client never reverts a status the app already moved on.
- **Reset Demo resets the sheet too** (when Sheets is configured): both tabs are cleared down to their header row and the 3 seed clients are written back. This needs the latest `Code.gs` deployed (the `reset_sheets` action). Anyone who can open `/demo` can trigger it, so add auth before real use.
- **No loops.** Writes the app makes to the sheet do not fire the edit trigger.
- The live direction only works against the **deployed** app (set `APP_URL` in `Code.gs`). Locally, use the **Sync from Sheet** button.

### Upstash Redis
1. Create a free Redis database at [upstash.com](https://upstash.com/).
2. Copy the REST URL and REST token into `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`. If you add Upstash through the Vercel Marketplace, `KV_REST_API_URL` / `KV_REST_API_TOKEN` are accepted too.

### Google Place ID
1. Open the [Place ID Finder](https://developers.google.com/maps/documentation/places/web-service/place-id), search for your business, and copy the ID (starts with `ChIJ`).
2. Set `NEXT_PUBLIC_GOOGLE_PLACE_ID`. The button then opens `https://search.google.com/local/writereview?placeid=<ID>` in a new tab. There is no default ID.

## Deploy to Vercel

1. Push this folder to a GitHub repo (`.env*` files are git-ignored).
2. On [vercel.com](https://vercel.com), **Add New > Project** and import the repo.
3. Under **Environment Variables**, add the variables you want from `.env.example`.
4. Deploy once to get your URL, then set `APP_URL` to it (for example `https://your-app.vercel.app`, no trailing slash) and **redeploy**. WhatsApp links use `APP_URL`.
5. Add Upstash Redis for a deployed demo. Without it, state lives in each serverless instance and can look inconsistent between requests.

`NEXT_PUBLIC_*` values are inlined at build time. Redeploy after changing them.

## Day-before-demo checklist

- [ ] Refresh the WhatsApp access token (temporary tokens last about 24 hours).
- [ ] Verify every recipient number is in the allowed list (including the founder's).
- [ ] If templates are not approved: have **each phone send "Hi" to the business number** on the demo day so the 24-hour window is open.
- [ ] Test the full flow on the **deployed URL**, not just localhost.
- [ ] Check the Integration Status panel is green where you expect it.
- [ ] Put the real Place ID in and confirm the Google tab opens (do not post a test review).
- [ ] Click **Reset Demo** right before presenting.
- [ ] Record a backup video of a full run.
- [ ] Keep a phone hotspot ready in case venue Wi-Fi fails.

## Demo script

1. Open `/demo`. Point at the Integration Status panel (green = real, amber = simulated).
2. In the simulator, add a client with your own WhatsApp number, or pick a seeded row. Click **Mark Invoice Paid**.
3. Watch the countdown (default 5s). The status becomes **WhatsApp Link Sent** and the WhatsApp-style bubble appears. If WhatsApp is configured, the real message lands on the phone.
4. Show the WhatsApp message with its two equal buttons. Tap **Write a Google review**: Google's review form opens in a new tab (stop there: do not post reviews for fictional or test clients). The status becomes **Review Link Opened**.
5. Tap **Tell us privately** (the phone frame shows that page), pick one or two topics, add a short note, **Send**.
6. The founder's phone gets the WhatsApp alert with urgency, summary and suggested first reply. On `/demo` the red escalation card appears with the same details.
7. Show the new row in `2_Private_Escalations` in Google Sheets.
8. Mention that the public option is always available to every client, with the same link.

## Policy notes

Check **Google's current review policies** before using this with real clients. Policies change and this README is not legal advice. The design intentionally:

- gives the public Google option and the private option **equal prominence** (two identical buttons in the same WhatsApp message); every client gets the same Google link (no review gating). The `/r/<id>` redirect only records the tap, and sends everyone to the same Google page whatever their status;
- messages **only clients who have opted in**;
- offers **no incentives** and provides **no pre-written or AI-generated review text**, with neutral open-ended prompts;
- uses Gemini **only on the private escalation path**, never for public review text;
- labels "Review Link Opened" honestly, since Google does not confirm posted reviews.


## Production hardening

This is a demo. Before real use:

- Replace the project IDs in `/p/CPX-204` and `/r/CPX-204` with **opaque, signed project IDs** (guessable IDs let anyone open another client's page).
- Add **authentication** to `/demo`, `/api/state`, `/api/trigger` and `/api/reset`. They are open, only rate-limited per IP in memory (per instance).
- `/api/state` masks phone numbers, but it still exposes client names and escalation text to anyone with the URL.
- Use **approved WhatsApp templates** and get **client opt-in** before messaging.
- Redis state is one JSON blob with last-write-wins. Use a real database for concurrent use.
- Vercel **Hobby is for non-commercial use**; use Pro for a commercial deployment.
- Rotate keys regularly. Secrets are server-side only and redacted from logs, but review your logging setup.

## n8n reference workflows (optional, not used by the app)

[n8n-workflows/](n8n-workflows/) has two importable examples:

- `1_creatpix_sheet_to_whatsapp.json`: Sheets Trigger on `Invoice_Status = Paid`, Wait node (10s demo / 2h production), WhatsApp send, Sheets update.
- `2_creatpix_feedback_webhook.json`: Webhook, Sheets update, IF `private_escalation`, Gemini HTTP node, WhatsApp founder alert.

Caveats: the Sheets Trigger **polls (about 1 minute minimum)**; credentials, spreadsheet IDs, phone number IDs, template names and fields need adjusting after import; **these files are untested against live accounts**. The app has no n8n variables and does not call them.

## What was and wasn't tested

**Tested (locally, Demo Mode, production build):**
- `npm install && npm run build` completes with no type errors.
- `/api/state`, `/api/trigger` (create, mark paid, send link), `/api/event` (private escalation), `/api/reset` behave correctly via curl, including zod rejection of a bad phone number, chip whitelisting, empty-escalation rejection, and per-IP rate limiting (429).
- With nothing configured, WhatsApp, Gemini, Sheets and Redis all degrade to amber without breaking the flow; the rule-based fallback produced the summary, urgency and reply.
- `/demo` returns 200, and `/` redirects to the private form (`/p/<id>`).
- `/api/sheet-hook` (with all real credentials blanked): rejects a wrong secret (401) and a bad project id (400); creates a client; sends the link only on Pending/new to Paid; ignores a stale status when only another cell was edited; accepts a deliberate downgrade.
- The sheet merge logic (`lib/sync.ts`) in an isolated unit run: newer timestamp wins, invalid rows/phones/statuses are handled, escalations import with whitelisted chips, a second run changes nothing.
- The two-button flow (blanked credentials, dummy Place ID): `/r/<id>` returns 302 to the same Google URL for every id, records "Review Link Opened" only for a real browser GET (not HEAD or a bot user agent), still redirects for an unknown id, and sends a missing or malformed id to the same Google page without recording it; `/p/<id>` shows the private form only, "not open yet" for Pending/Paid, and "not valid" for an unknown id; sending is blocked (409) for a client without opt-in; the sheet hook honours `WhatsApp_Opt_In` (no send without it, send when it becomes Yes on a Paid row, a No stops sends).
- Both n8n JSON files parse as valid JSON.

**Not tested (needs your credentials or a real browser/device):**
- Real Upstash, Gemini, Meta WhatsApp and Google Sheets calls. The code follows their documented REST formats but has never hit a live account. Gemini model names (`gemini-3.1-flash-lite`, `gemini-flash-lite-latest`) come from your spec and were not verified.
- The Apps Script (`Code.gs`) as shipped in this repo, in particular the new `onSheetEdit` trigger, `installTrigger`, and the list/batch actions, has not been run in Google. The `/api/sync` route has not been exercised against a real sheet.
- The UI has not been checked in a real browser or on a physical phone (layout, iframe behaviour, popup handling on iOS Safari).
- Meta template approval, template parameter formatting against approved templates, and WhatsApp delivery. In particular the two-URL-button template payload (`button` components with `sub_type: url`) follows Meta's documented format but has not been sent to a live account yet.
- The n8n workflows.
- Behaviour across multiple Vercel instances.

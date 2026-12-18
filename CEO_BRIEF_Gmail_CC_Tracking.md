# Mailtix — why Google is required for CC tracking

**For:** CEO acknowledgment  
**Product:** Mailtix – Email Tracker for Gmail  
**Question this note answers:** What is the full flow, **why we use Google’s send permission**, why that permission is required for Cc / multiple recipients, is it free in production, **what the customer plans cost and which features each plan includes**, why we cannot do this any other way, and **how the code is structured and how a send actually runs**.

Please treat the last section as the decision to acknowledge.

---

## 1. What we are building

Mailtix tells the sender when an email they sent from Gmail was opened.

It does **not** read the recipient’s inbox. It does **not** read the sender’s inbox. An “open” means the recipient’s mail app loaded a tiny invisible image (a tracking pixel) that only our server can serve. That is the same method used by other email trackers. It is a strong signal, not legal proof that a human read every word.

There are two different products inside one send button:

| Kind of email | What the sender learns | Does it need Google’s permission to send? |
| --- | --- | --- |
| One recipient | Opened or not opened | No. Gmail’s own Send button sends the email. |
| Two or more recipients (To, Cc, or both) | **Which person** opened, and each person’s own count | **Yes.** We must send one copy per person, from their Gmail account. |

Cc tracking is the second row. That is the only reason we ask Google for permission to send mail as the user.

---

## 2. Why we use Google’s send permission

This is the decision. We use Google’s permission for **one job**: send a Cc or group email **as the user**, **once per person**, so each person has their own tracking image.

We use it because of these three facts:

1. **Gmail will not let us send as `user@gmail.com` unless that user presses Allow.** There is no password, no hidden switch, and no Mailtix server that Google will treat as the user’s mailbox. The permission screen is the only legitimate way to send from their address.
2. **That send is the only way to name who on Cc opened the email.** Gmail’s own Send button ships one body to every To and Cc address. One body can hold only one tracking image, so we can say “someone opened” and nothing more. Permission lets us send a separate copy to each address, each with its own image. When Priya’s image loads, we know it was Priya. Amit’s image is a different URL.
3. **The recipient must still see a normal Gmail email.** From stays the user’s Gmail address. In the default mode the To and Cc list stays visible, and the user still has one email in Sent. Doing that needs Google’s send permission plus, for the Sent-folder cleanup, permission to manage that mailbox. We do not use a lighter “send only” permission as the default, because then each person would see only their own name and the Cc list would disappear.

What the permission is **not** used for:

- It is not used to read the user’s inbox or old mail.
- It is not used to read the recipient’s mailbox.
- It is not used for a one-recipient email. That email is still sent by Gmail’s own Send button.
- If the user unticks it, Mailtix still signs them in and still tracks single emails. A Cc email then falls back to one shared image: opened or not opened, not which person.

So the permission exists only so Cc tracking can say **who** opened, from the user’s real Gmail address. Without it, that feature does not exist.

---

## 3. Full flow, step by step

### A. One-time setup (the user does this once)

1. Install the Chrome extension.
2. Open **Continue with Google**. One Google screen does two jobs:
   - signs them into Mailtix (we learn their Gmail address), and
   - asks permission to **send email as them**.
3. If they untick the send permission, they still get an account. Single emails still track. Group / Cc emails then track only as a whole (“someone opened”), not per person.
4. They pick the **Free** plan. Paid checkout is designed but not switched on yet (see section 7).
5. They land in Gmail. A tracking switch sits next to Send.

We store an encrypted refresh token so later group sends do not show the Google screen again. We do not store their Gmail password. They can disconnect at any time; we then revoke the token with Google.

### B. Sending to one person (no Google send)

1. User writes the email in Gmail and presses Send.
2. The extension inserts one tracking image and, on the paid feature set, rewrites web links.
3. **Gmail sends the email itself**, exactly as it always does.
4. When the image is loaded, our server records an open, Gmail shows a seen tick, and the user can get an alert.

Google is not in the sending path here. A normal Gmail send is one message with one body. One body can only contain one pixel. For one recipient, that is enough.

### C. Sending to several people, including Cc (this is the Google path)

1. User adds 2 to 20 addresses in To and/or Cc and presses Send.
2. The extension does **not** let Gmail send that draft. Gmail would send **one** body to everyone.
3. The extension hands the body to our server.
4. The server makes a **separate copy for each address**. Each copy has:
   - its own tracking image,
   - its own link tokens,
   - its own record in our database (To, Cc, or Bcc is stored so the dashboard can say who).
5. Each copy is delivered **from the user’s own Gmail account**, using the permission they already gave. The recipient sees the user’s address in From, not a Mailtix address.
6. In the default mode (“normal”), every copy **shows the real To and Cc list**, the way a normal Gmail group email looks. Delivery is still one person per copy, so only that person’s image is in their copy.
7. Our server then cleans the user’s Sent folder so they see **one** sent email, not one per recipient.
8. The original Gmail draft is discarded so the same email is not sent a second time.
9. When Priya opens her copy, only Priya’s image loads. The alert can say “Priya opened your email.” Amit’s copy is a different image, so Amit is not marked opened.

If Google permission is missing, the Gmail account does not match, the email is a reply or forward, it has attachments or pasted images, or there are more than 20 people, we **fall back**. Gmail sends one normal email with one shared image. The dashboard can then only say that the email was opened, not which Cc address opened it.

---

## 4. Why a normal Gmail send cannot name the Cc person

This is the whole technical constraint.

Gmail’s Send creates **one message**. To, Cc, and Bcc all receive that same HTML.

- The tracking image URL is inside that HTML. Everyone who can load images hits the **same** URL.
- The request that reaches our server does not include “this was Priya.” Gmail often fetches the image through its own image proxy, so we do not even see the recipient’s network address in a useful way.
- Putting two images in one email does not help. Both images are in the body everyone receives. Whoever opens the email loads both.
- Bcc hides names from other people. It does not give each person a different body.

So: **one Gmail send = one body = one pixel = “someone opened,” never “this Cc address opened.”**

To name the person, each person must receive a body that nobody else received. The only way to do that, while still sending **as the user’s Gmail address**, is to send the copies through Google, with the user’s permission.

---

## 5. Why it has to be Google, and what we actually call

Recipients must see `From: the user@gmail.com`. If we sent those copies from our own mail server:

- Gmail’s spam checks (SPF, DKIM, DMARC) would reject or junk the mail, because we are not allowed to impersonate `@gmail.com`.
- The user’s Sent folder would not show the email.
- We would be asking users to trust a strange From address. That is a different product.

Google is the mailbox they already use. Google is the only party that can legitimately send as that mailbox and pass Gmail’s own authentication.

What the code does, in the default **normal** mode:

1. Sign-in uses Google OAuth. Scopes: identity (`openid`, `email`) plus full Gmail access (`https://mail.google.com/`).
2. For each recipient we open an authenticated connection to **Gmail’s own SMTP server** (`smtp.gmail.com`) with that user’s token.
3. The SMTP envelope has **one** recipient. The visible headers still list the full To and Cc. That is what makes the email look normal while the pixel stays personal.
4. The Gmail API **cannot** do this split. If we used only `messages.send`, Gmail delivers to **every address written in the headers**. A unique pixel plus a full Cc list would either go to everyone (useless) or we would have to hide the other names.
5. After delivery, the Gmail API deletes the extra Sent copies and inserts **one** clean Sent message with the real To, Cc, and Bcc. That cleanup is why normal mode needs the broader Gmail permission, not only “send.”

There is a second mode, **split**, if we ever want a lighter permission:

- Scope is only `gmail.send` (send, not read or delete).
- Each person gets a copy that lists **only themselves** in To. They do not see the rest of the Cc list.
- The user sees one Sent item per person.
- We do **not** use this as the default, because a Cc email that hides the other recipients is not what the user composed.

---

## 6. What we cannot do instead, and why

| Approach | Why it does not solve Cc “who opened” |
| --- | --- |
| Keep using Gmail’s Send button and only inject a pixel | One body for every To/Cc/Bcc address. We learn that the email was opened. We cannot name the person. This remains our fallback, and it is the whole method for a single recipient. |
| Several pixels inside that one email | Every recipient downloads the same HTML, so every pixel fires together. |
| Gmail read receipts | Gmail does not give a reliable receipt. The recipient can ignore it. Most mail apps never send one. Not a product. |
| Watch the user’s Gmail for replies | A reply is not an open. Many people open and never reply. We also do not read the mailbox for this. |
| Read the recipient’s mailbox | We will never have the recipient’s password or permission. The open happens on their side. |
| Send the unique copies from Mailtix’s own server, with the user’s From address | Spam filters reject mail that pretends to be Gmail but was not sent by Google. Deliverability breaks. |
| Ask the user to put each Cc person in a separate Gmail compose | That is the same technical idea (one body per person) but it destroys the user’s workflow. They would send 10 emails by hand and none of them would show the real Cc list. |
| Unique links only, no pixel | A click can tell us someone followed a link. It still needs a **different link per person**, which again needs a different body per person. People who only read and do not click stay invisible. |
| Gmail API `messages.send` with the full Cc header on every copy | The API delivers that message to every address in the header. Each person would receive every copy, or we would have to strip the other names. We cannot set “show these names” and “deliver only to this one” with that API. That is why normal mode uses Gmail SMTP for delivery and the Gmail API only to tidy Sent. |

No extension-only trick fixes this. The extension can edit the draft the user is looking at. It cannot make Gmail emit a different HTML body to each Cc address from a single Send.

---

## 7. Is this free in production?

There are three different “free” questions. They should not be mixed.

### 7.1 Does Google charge us per email?

**No.** Gmail API and Gmail SMTP with the user’s OAuth token have no per-message fee from Google. We do not pay Google each time a Cc copy goes out.

The send **does** count against **that user’s Gmail sending limit**, not against a Mailtix Google bill. Google’s own mailbox limits apply (consumer Gmail is on the order of 500 recipients a day; Workspace is higher). A 10-person Cc email counts as about 10 sends, because we really do send 10 copies. Confirm the current number in Google’s help before promising a quota to customers.

### 7.2 Is “go live for the public” free?

**The API calls are free. The permission to ask the public for that access is not a free rubber stamp.**

Default mode uses the scope `https://mail.google.com/`. Google classifies that as **restricted**.

- While the Cloud project is in **Testing**, only listed test users can connect. That is enough for internal demos. It is not a public launch.
- For real customers, Google requires **app verification**.
- For this restricted scope, Google also requires a **yearly third-party security assessment (CASA)**. We pay the assessment lab, not a Gmail per-email rate. Budget this before a public launch of normal Cc tracking. Do not quote a fee in sales material until we have a current quote from a Google-approved lab.
- The lighter **split** mode (`gmail.send` only) still needs Google verification for the public, and the code path treats it as the scope that does **not** need the yearly CASA audit. The tradeoff is the worse Cc experience in section 5.

Also our own production costs, separate from Google: a server, MongoDB, a stable `https://` domain for pixels and links, and the Chrome Web Store developer account. Pixels must stay on a permanent HTTPS URL. A free dev tunnel changes address on restart and then old emails stop tracking.

### 7.3 Customer plans, prices, and what each plan includes

There are **two plans**. Prices are set in one place (`dashboard/src/planData.js`) and the same numbers are shown on the landing page, the plans page, onboarding, and Settings → Plan. Amounts are USD.

**How the Pro price is set**

The list price is **$4.99 per month**. Longer periods are a discount against paying that every month. They are not a different product.

| Billing | What the customer pays | Compared with paying monthly | Saving |
| --- | --- | --- | --- |
| Monthly | **$4.99** / month | $4.99 × 1 = $4.99 | — |
| 6 months | **$24.99** every 6 months | $4.99 × 6 = $29.94 | about 17% ($4.95 off) |
| Yearly | **$49** / year | $4.99 × 12 = $59.88 | about 18% ($10.88 off) |

Free does not have a monthly or yearly price. It is **$0 forever**, and no card is required.

**Features, plan by plan**

Free answers “was it opened or not.” Pro adds who, how many times, which links, and which person in a group.

| Feature | Free — $0 forever | Pro — $4.99/mo, $24.99/6 mo, or $49/yr |
| --- | --- | --- |
| Open detection (opened / not opened) | Yes | Yes |
| ✓ / ✓✓ marks in Gmail | Yes | Yes |
| Dashboard, activity feed, and contacts | Yes | Yes |
| First-open notifications | Yes | Yes |
| Per-email tracking switch | Yes | Yes |
| Group emails tracked as a whole | Yes | Yes |
| Who opened each email | No | Yes |
| Open counts and full timeline | No | Yes |
| Link click tracking and click insights | No | Yes |
| Per-recipient group / Cc opens | No | Yes, and only if they granted Gmail send |
| All notification types | No | Yes |
| CSV export | No | Yes |

**What is actually live today**

The prices and the feature lists above are what the product shows. **Pro checkout is not switched on.** Whop payment links are empty, so the API will only save the Free plan. The server still accepts a group send for any connected user, even though the plan copy says per-person Cc tracking is Pro. Before launch, either turn on the Pro check around the Google send path, or knowingly give per-person Cc tracking to free users. Those are different businesses. This note does not pick one.

---

## 8. Limits we should not hide

- 2 to 20 recipients for the per-person path.
- No attachments, no pasted inline images, no reply, no forward. Those stay on the single shared pixel.
- The Gmail account that granted permission must be the account in the From field.
- “Open” can be wrong in both directions: image blocking hides a real read; a scanner or proxy can load the image without a person reading. We ignore some known scanners and the first few seconds after send. We do not claim certainty.
- Normal mode briefly creates extra Sent copies and then deletes them. If that cleanup fails, the user can see more than one Sent item. Delivery to recipients has already happened.
- We store subject, recipient addresses, open times, and an encrypted Google refresh token. We do not store the email body on the tracking record. A privacy policy has to say this before production.

---

## 9. How the code is structured and how it runs

Mailtix is three programs that talk to one database. None of them reads a Gmail inbox. The extension only changes the compose window and the Gmail page the sender is looking at. The server records sends and opens. The dashboard reads those records.

### 9.1 The three parts

| Part | Folder | What it is | When it runs |
| --- | --- | --- | --- |
| Chrome extension | `extension/` | Manifest V3 extension. React popup, plus scripts that run inside Gmail. | On the sender’s browser, only on `mail.google.com` and on our dashboard. |
| API server | `server/` | Node.js + Express. MongoDB via Mongoose. | Always on. Recipients’ mail apps call it when an image or link loads. The extension and dashboard call it when the user is signed in. |
| Web dashboard | `dashboard/` | React app (Vite). | In the browser, after sign-in. Default local URLs: dashboard `http://localhost:5173`, API `http://localhost:5000`. |

Local start is one command from the repo root: `npm run dev` runs all three. Tests live in `server/tests` and run with `npm test` against an in-memory database.

### 9.2 Folder map

```
extension/
  manifest.config.js          name, permissions, which sites the scripts run on
  src/content/gmail.js        starts every Gmail script
  src/content/sendHandler.js  catches Send, chooses single vs Cc path
  src/content/composeObserver.js   reads To / Cc / subject / body from the compose box
  src/content/pixelInjector.js     puts the 1×1 image into a single email
  src/content/groupTemplate.js     builds one HTML template with a placeholder image for Cc
  src/content/linkRewriter.js     swaps web links for tracked links
  src/content/sentMarks.js     draws the seen ticks in the Gmail list
  src/content/senderView.js    tells the server "the sender is looking at their own Sent mail"
  src/content/overviewClient.js    asks the background script for fresh open data
  src/content/widget/          floating button inside Gmail
  src/content/dashboardBridge.js   copies the login token from the dashboard into the extension
  src/background/serviceWorker.js  the only piece that calls our API for Gmail actions
  src/shared/api.js            HTTP client (Bearer token in chrome.storage.local)
  src/popup/                   the toolbar popup

server/
  src/app.js                   wires public pixel/link routes and the private /api
  src/routes/                  URL map
  src/controllers/             one action per request (create tracking, send group, pixel hit)
  src/services/                Gmail OAuth, Gmail SMTP, token hashing, open classification
  src/models/                  MongoDB collections
  src/middleware/              login check, rate limit, errors

dashboard/
  src/App.jsx                  public pages (landing, login, getting started, pricing)
  src/pages/Dashboard.jsx      signed-in pages
  src/services/api.js          same API, token in the browser
```

Rule inside the extension: a script running on the Gmail page does not call the API itself. It sends a message to the background service worker (`CREATE_TRACKING`, `SEND_GROUP`, `GET_OVERVIEW`, and so on). The service worker holds the login token and makes the HTTP call. That keeps the token off the Gmail page.

### 9.3 What is stored

| Collection | Keeps | Does not keep |
| --- | --- | --- |
| `User` | Email, plan, encrypted Gmail refresh token, which Gmail address granted send permission | Gmail password, inbox, email body |
| `Tracking` | One row per tracked email, or one row per person on a Cc send. Recipient, subject, sent time, open count, first and last open, Cc/To/Bcc label, link to the Gmail message | The email body. The raw tracking token (only a hash is stored) |
| `EmailGroup` | The parent of a Cc send: subject, time, how many people | The body |
| `Link` | Original URL plus a hashed token, tied to one Tracking row | |
| `PixelHitEvent` / `OpenEvent` | Each image load, and whether it counted as an open | |
| `ClickEvent` | A tracked link click: time and which link | IP address and device |

Rows expire after `RETENTION_DAYS` (default 365). The image URL is `https://<our-api>/track/<token>.gif`. The token in that URL is the only secret. Anyone with the URL can load the image. They cannot turn it into someone else’s email, because the server never looks up a recipient from the request. It looks up the hash of that token.

### 9.4 Who may call what

**No login. Called by mail apps, not by our users.**

- `GET /track/:token.gif` — the tracking image. This is an open.
- `GET /l/:token` — a tracked link. We record the click, then redirect to the real URL.
- `GET /api/gmail/callback` — Google sends the browser here after Allow.
- `GET /health` — is the API up.

**Login required (Bearer token).**

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/google/start`, `GET /api/auth/me`, `POST /api/auth/plan`
- `POST /api/tracking` — create one pixel for a normal Gmail send
- `POST /api/tracking/group/send` — the Cc path. Body limit is 3 MB because the HTML comes with it
- `GET /api/tracking/overview` — what the Gmail ticks, widget, and alerts poll
- `GET /api/tracking`, `GET /api/tracking/:id`, activity, feed, insights, contacts, group detail
- `POST /api/gmail/connect`, `GET /api/gmail/status`, `DELETE /api/gmail/connect`

### 9.5 Sign-in flow in code

1. Dashboard calls `POST /api/auth/google/start`.
2. Server (`gmail.service.js`) builds Google’s consent URL: identity plus send permission, offline access so we get a refresh token.
3. Google redirects to `GET /api/gmail/callback`.
4. `auth.controller.js` reads the Google email, creates the user if needed, and if send permission was granted, `gmailGrant.service.js` encrypts the refresh token onto `User.gmailSend`.
5. The browser lands on `/auth/google` with the Mailtix token in the URL fragment (not sent to our server again).
6. `dashboardBridge.js` is injected on the dashboard origin and saves that token into `chrome.storage.local`, so the extension is signed in without a second login.
7. If the user skipped send permission, `gmailSend` stays empty. Later Cc sends get `GMAIL_NOT_CONNECTED` and fall back.

### 9.6 Flow A — one recipient (Gmail sends)

This path does not use Google’s send permission.

1. `gmail.js` starts `sendHandler.js` on Gmail.
2. User presses Send. The handler runs **before** Gmail’s own click handler and stops it.
3. `sendAsGroup` in `sendHandler.js` reads recipients. One person, a reply, an attachment, or more than 20 people is not a group send. It returns “not sent”.
4. `sendTracked` runs:
   - `linkRewriter.js` collects web links.
   - Message `CREATE_TRACKING` goes to `serviceWorker.js`.
   - Service worker calls `POST /api/tracking`.
   - `tracking.controller.js` creates a `Tracking` row and returns `pixelUrl` (`/track/<token>.gif`) and rewritten link URLs.
5. `pixelInjector.js` puts that image at the bottom of the compose body. Links are rewritten in the same body.
6. The handler presses Gmail’s Send button. The pixel is already there, so this second press is allowed through. **Gmail delivers the email.**
7. Our server never saw the body of this email. It only stored subject, recipient text, and the token hash.

### 9.7 Flow B — Cc or several recipients (we send, with Google permission)

1. Same Send intercept. `groupBlocker` in `groupTemplate.js` allows it only when there are 2–20 people, a new email (not a reply or forward), no attachments, and no pasted images.
2. `buildGroupTemplate` clones the body. It does not change the compose box the user sees. The clone has a placeholder image URL and placeholder links.
3. Message `SEND_GROUP` goes to the service worker, which calls `POST /api/tracking/group/send` with subject, from-address, recipient list (each marked To, Cc, or Bcc), HTML, and links.
4. `group.controller.js`:
   - Rejects the call if Google is not configured, permission was not granted, or the From address is a different Gmail account than the one that clicked Allow.
   - Turns the refresh token into a short-lived access token (`gmail.service.js`).
   - Creates one `EmailGroup` and one `Tracking` per address. The same person listed in both To and Cc gets one copy.
   - Replaces the placeholder with that person’s real image URL and link tokens.
5. Delivery, chosen by `GMAIL_SEND_MODE`:
   - **normal (default):** `smtp.service.js` talks to `smtp.gmail.com` with the user’s token. Each copy is delivered to one person. Headers still show the full To and Cc. Then `gmail.service.js` deletes the extra Sent copies and inserts one Sent message.
   - **split:** `gmail.service.js` `messages.send` only. Each copy lists only that one recipient.
6. The API answers with who was sent and who failed. `sendHandler.js` discards the Gmail draft so Gmail does not send the same email again.
7. If step 4 refuses (`GMAIL_NOT_CONNECTED` or account mismatch), nothing has been sent. The extension falls through to Flow A: one shared image, and the row is marked `groupFallback` so the dashboard can show a warning.

### 9.8 Flow C — an open becomes a tick and an alert

1. The recipient’s mail app requests `GET /track/<token>.gif`. No login.
2. `pixel.controller.js` always returns the tiny image, then classifies the hit in `openClassification.service.js`.
3. A hit counts as an open only after filters: the sender currently viewing their own Sent mail, known scanners, and a short quiet window (default 5 seconds after send). Raw hits are stored either way. Only a counted open updates `openCount`, `firstOpenedAt`, and `status`.
4. The service worker polls `GET /api/tracking/overview` on a timer.
5. From that poll:
   - `sentMarks.js` draws a single tick for “tracked” and a green double tick for “opened”.
   - The floating widget updates.
   - `serviceWorker.js` raises a Chrome notification. For a group row the text can name the person, because that row has one recipient. For a shared-pixel fallback it says someone among the list may have opened it.
6. The dashboard polls the same API and shows Latest activity, Email tracking, the per-person list on a group, Contacts, and My performance.

A link click is the same idea on `GET /l/:token`: `click.controller.js` records it and redirects. A click can mark the email as read even when images were blocked. It is not added to the open count.

### 9.9 What the signed-in dashboard shows

| URL | Screen |
| --- | --- |
| `/getting-started`, `/pricing` | Connect Google, then pick Free |
| `/latest-activity` | Opens and clicks as they happen |
| `/email-tracking` | Every tracked email. A group opens into one row per recipient |
| `/link-tracking` | Clicked links |
| `/my-performance` | Rates over time |
| `/contacts` | Per address: sent, opens, last open |
| `/settings/gmail` | Whether send permission is connected, and disconnect |

### 9.10 One picture of a Cc send

```
Gmail compose (Send clicked)
        |
        v
sendHandler.js  --message-->  serviceWorker.js  --HTTPS + login-->  POST /api/tracking/group/send
        |                                                              |
        |                                                              v
        |                                                    group.controller.js
        |                                                    one Tracking per person
        |                                                              |
        |                                                              v
        |                                                    smtp.gmail.com  (user's Gmail)
        |                                                    one copy each, own pixel
        |                                                              |
        v                                                              v
discard the Gmail draft                                    recipient opens their copy
                                                           GET /track/<their-token>.gif
                                                                    |
                                                                    v
                                                           openCount on that person only
                                                                    |
                                                                    v
                                                           overview poll -> tick + alert
```

Single-recipient mail skips the right-hand send. The image is inserted, Gmail’s Send delivers it, and the same pixel URL is what later marks the open.

---

## 10. What we are asking you to acknowledge

1. **We use Google’s send permission for one reason only:** so a Cc or group email can be sent as the user, once per person, each with their own tracking image. That is how we know which address opened it. We do not use it to read anyone’s inbox, and we do not use it for a one-recipient email.
2. **Single-recipient tracking does not need permission to send.** Gmail sends the email. One pixel is enough.
3. **Cc / group “who opened” is impossible on one Gmail send.** One body cannot identify which address opened it.
4. **The Google path is the way we send one private copy per person from the user’s real Gmail address**, with the real To/Cc list visible, and one item left in Sent.
5. **Our own mail server cannot replace Google** without breaking From-address trust and spam checks.
6. **Google does not bill us per Cc copy.** Public launch of the default (full Gmail) permission needs Google verification and a yearly paid security assessment. Test users can be used before that.
7. **Customer plans are Free and Pro.** Free is $0 forever (opened / not opened, ticks, first-open alert, group as a whole). Pro is $4.99/month, $24.99 every 6 months (about 17% off), or $49/year (about 18% off), and adds who opened, counts, timeline, link clicks, and per-person Cc opens. The running server does not charge for Pro yet, and Pro checkout is not turned on. Full lists are in section 7.3.

Acknowledgment means we accept this design for Cc tracking, including the Google send permission in point 1, and the production cost in point 6 before we offer it to the public.

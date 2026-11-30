# Dhillon LIC Insurance

A lightweight, responsive website for an independent LIC insurance agent. Public pages use plain HTML, CSS and JavaScript; Vercel serverless functions fetch current LIC catalogue pages and selected plan brochures on demand.

## Before publishing

Edit the `CONFIG` block near the bottom of `index.html`:

- `name`: agent's full name.
- `phone`: WhatsApp and phone number, digits only with country code (for India, e.g. `919876543210`).
- `phoneShow`: human-readable phone number (only needed for any visible phone display).
- `email`: contact email, if used.
- `city`: service location.
- `agentCode`: actual LIC agent code.
- `about`: short, factual introduction.
- Add a genuine, permission-approved square portrait as `photo.jpg`.
- Add only authentic customer reviews, with permission.

Contact links and the About section remain hidden where the required real details are blank. Do not publish placeholder details or an invented registration/licence number.

## Hosting

The configured site address is `https://1313advisor.vercel.app/`. Connect this repository to Vercel and deploy the `main` branch. Update the canonical URL, `robots.txt` and `sitemap.xml` together if the domain changes.

## Website features

- Large readable text, clear navigation and A-/A+ text-size controls.
- English, Hindi and Punjabi selector for key navigation and headings.
- Quick links to LIC's official premium-payment and policy-status services.
- In-site LIC plan explorer that reads live product categories and fetches the selected plan's latest official documents.
- General LIC plan-category information and a broad category comparison (not policy quotes).
- Cover, child-cost and retirement planning calculators. Estimates are educational only.
- Call/WhatsApp contact actions and an appointment-preference enquiry.
- Privacy and safety notes. The enquiry form opens WhatsApp; the visitor must press Send in WhatsApp.

## LIC plan explorer

- `/api/lic-catalog` reads LIC's current product-category pages for term, endowment, whole life, money back, pension, unit-linked, micro insurance, health insurance and GIFT City plans.
- `/api/lic-plan?path=...` accepts only an LIC product-page path, fetches that page on demand and reads the latest linked sales brochure PDF with `pdf-parse` where available.
- Age limits, policy term, premium-paying term, sum assured and benefit notes are shown only when extracted from the current LIC document. Unavailable fields are not guessed.
- The catalogue has a short server-side cache; selected plan details are fetched without caching. This feature does not need a database because it reads LIC's published sources at request time.

## Important content and compliance checks

- This is an independent agent website, not the official LIC website.
- Keep the independent-agent and insurance-solicitation disclosures in the footer.
- Verify product names, eligibility, features, premiums, benefit illustrations and brochure links against current official LIC documents before publishing product-specific content.
- Clearly distinguish guaranteed and non-guaranteed benefits. Never promise returns or claim an illustrative calculator is a policy quotation.
- Do not request policy numbers, passwords, OTPs, Aadhaar/PAN details, bank information, medical records or identity documents through this website or ordinary WhatsApp enquiries.
- Use genuine advisor credentials only. An LIC agent code is shown as the credential field; no personal IRDAI licence number is asserted.
- Obtain appropriate consent before contacting an enquiry and use customer information only for the stated purpose.


## Premium due reminders

- Customers can request one WhatsApp reminder 3 or 7 days before a due date at `/reminders.html`.
- The API creates the Neon table and indexes on first use. It uses `DATABASE_URL`, with common Neon/Vercel URL variable fallbacks.
- Only name, Indian mobile number, due date, reminder choice, consent text, a one-way hashed network address and a random cancellation token are stored. No raw IP address, policy number, KYC, bank details, password or OTP is requested.
- A daily Vercel Cron runs at 09:00 India time. Unsent reminders are retried up to three times. Old rows are deleted 30 days after the due date.
- Cancellation deletes the reminder immediately through the private cancellation link at `/reminder-cancel.html`.
- Automatic sending stays disabled until the required WhatsApp Business Platform settings are added and the approved template matches the five body parameters in `api/cron-reminders.js`.

### Required Vercel environment variables

- `DATABASE_URL` (or `POSTGRES_URL`, `NEON_DATABASE_URL` or `POSTGRES_URL_NON_POOLING`) — Neon connection string.
- `CRON_SECRET` — a long random secret used to authorize the scheduled endpoint.
- `WHATSAPP_ACCESS_TOKEN` — Meta WhatsApp Cloud API token.
- `WHATSAPP_PHONE_NUMBER_ID` — the sending WhatsApp Business phone-number ID.
- `WHATSAPP_TEMPLATE_NAME` — approved template name.
- `WHATSAPP_LANGUAGE_CODE` — template language, for example `en_US`.
- `WHATSAPP_GRAPH_API_VERSION` — optional; defaults to `v27.0`.
- `AGENT_DISPLAY_NAME` — optional; defaults to `Mr. Dhillon`.
- `SITE_URL` — optional; defaults to `https://1313advisor.vercel.app`.

The approved WhatsApp template must be a body template with five text placeholders, in this order: customer name, agent display name, premium due date, official LIC Pay Direct URL, cancellation URL. Meta template approval and credentials are required before any messages can be sent. Do not use the ordinary WhatsApp app number as an API token or phone-number ID.

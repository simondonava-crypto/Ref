# Monetra

Refund claims software. Customers file claims about their payments, a claims team reviews them with two-person approval, and administrators manage accounts and data. Each client company runs its own copy.

Monetra holds no money and sends no refunds. The company pays the refund through its own payment system, then the claims team marks the claim as refunded.

## Requirements

Node.js 20 or newer, and `npm install` once. The data is kept in **PostgreSQL**:

- **Online**: a hosted PostgreSQL such as **Supabase** (free plan available), given in `DATABASE_URL`.
- **On a PC without `DATABASE_URL`**: a built-in PostgreSQL (PGlite) keeps the data in `data/pg`. Nothing to install; the very first start takes 1 to 2 minutes while it creates its files, then about 30 seconds.

## First start

```
npm install
npm run create-admin -- admin@company.com "Full Name"
npm start
```

1. `create-admin` prints a temporary password.
2. Open http://localhost:3000/admin (the team's sign-in page) and sign in. You will be asked to choose your own password.
3. In **Settings**, enter the company name and the customer service contact.
4. In **Users**, create the claims team (at least 2 people, because the person who verifies a claim cannot approve it) and the customer accounts. Each new account gets a temporary password, shown only once. Give it to the person privately.
5. In **Transactions**, import the customers' payments as CSV:

```
reference,customer_email,description,date,amount,currency
TX-1001,client@example.com,Supermarket purchase,2026-11-03,45000,XAF
TX-1002,client@example.com,Airline ticket,2026-11-12,320.50,EUR
```

If one line is wrong, nothing is imported and the faulty lines are listed. The `currency` column is optional: an empty value uses the default currency. Single transactions can also be added with the form on the same page.

If an admin forgets their password, run `npm run create-admin` again with the same email. It issues a new temporary password.

## Currencies

In **Settings**, the administrator ticks the currencies the company uses (CFA franc XAF, euro EUR, or both) and picks the default one. Transactions can only be added in the ticked currencies. On the **Add a transaction** form the admin first picks XAF or EUR; the amount field then works in that currency only and shows the amount as it will be saved. XAF amounts are whole numbers; EUR amounts can have cents. The transactions list can be filtered to show only XAF or only EUR payments, with a total per currency. A claim and its refund always stay in the currency of the original payment.

## Payments received (cash, MoMo, bank)

**Transactions** is the record of the money the company has received from its customers. When a customer pays at the counter, the admin adds the payment with the **Add a transaction** form:

- **Type**: **Paiement** (the customer paid for something) or **Dépôt** (the customer left money with the company). The list shows the type under each reference, and a deposit gets a *Reçu de dépôt*. Both are real money the customer handed over; the type can be fixed with **Corriger**.
- **Payment method**: cash (default), MTN MoMo, Orange Money, bank transfer or bank card.
- **Reference**: optional. Left empty, Monetra gives the next receipt number (`REC-000001`, `REC-000002`…). For MoMo or bank payments, enter the operator's transaction ID instead.
- After saving, the **Reçu** button opens a printable receipt (company name and contact, receipt number, customer, amount, date, method, signature line). **Imprimer** prints only the receipt.

The CSV import accepts an optional `method` column (`cash`, `mtn_momo`, `orange_money`, `bank`, `card`) and an optional `type` column (`payment` or `deposit`).

**Correcting a mistake**: **Corriger** changes the amount, date, description or method of a payment. A reason is required. The old values, the new values, the reason and who did it are written to the activity log, and the payment shows a *corrigé* tag. The currency cannot change (delete and add again instead), and a payment that already has a claim can no longer be corrected or deleted, because the claim's amounts are based on it.

These are records of money received, not account balances: there is no deposit, withdrawal or wallet in Monetra.

## Customer accounts

**Only the administrator creates customer accounts**, in **Users**. There is no public sign-up page: customers cannot create an account themselves. The admin fills in name, email, phone and role *Client*. Each customer gets a **customer number** (`CLI-000001`, `CLI-000002`…). After creating the account, a card shows the customer number, the email and a temporary password, with a **Tout copier** button to paste them into a private message for the customer. The customer signs in with the email and temporary password, then chooses their own password. The customer number appears on their home page, in the Users list and on payment receipts.

Customers sign in on their own page (`#/login`, reached from the **Se connecter** button at the top of every page). The team signs in at `/admin`. A visitor without an account is told to contact the company's customer service.

In **Users**, the administrator sees every account and can **delete** one with the **Supprimer** button. Deletion is permanent and only works for an account that has **no transactions and no claim history**, so payment and decision records are never destroyed; an account with history should be **disabled** instead. Administrator accounts cannot be deleted from this screen.

## Claim stages

Every claim goes through 4 stages, and **Remboursée / Refunded** is always the last one:

1. **En attente / Pending**: the claim has been filed.
2. **En cours / In progress**: a team member is working on it.
3. **Vérification / Verification**: the refund amount is fixed (never above the claim).
4. **Remboursée / Refunded**: confirmed by a *different* person than the one who verified. That person sends the refund through the company's payment system first, then picks the **refund method** (MTN MoMo, Orange Money, bank transfer, bank card or cash) and enters the **payment reference** from that system. Both are shown on the claim and on the tracking page.

A claim can be rejected (with a comment) at any stage before Refunded.

## Tracking codes

Each claim gets a random tracking code (for example `K7M4-Q9XT`), shown on the claim page with a Copy button. The team gives it to the customer. On the home page, the **Suivre ma demande** tab lets the customer enter the code and the last 4 digits of their phone number, without signing in. They see the stage, the amounts and the dates, but not staff names or internal comments. After 5 wrong attempts, tracking is blocked for 15 minutes from that address.

Customers must have a phone number from Cameroon (+237) or France (+33). It can be typed in local format (`6 71 23 45 67`, `06 12 34 56 78`) and is saved in international format.

## Roles

| Role | Can do |
|---|---|
| Customer | File a claim on their own transactions and follow it |
| Claims team | Create claims for customers, move claims through the stages, set the refund amount, reject |
| Administrator | Everything the claims team can do, plus users (with phone numbers), transactions, settings and the full activity log |

## Rules enforced by the server

- A claim can never be above the original payment, and the agreed amount can never be above the claim.
- One claim per transaction. Customers only see their own data.
- The person who verifies a claim cannot mark it as refunded.
- Every claim decision and admin action is logged with its date and author.
- Passwords are hashed with scrypt. Sessions last 12 hours. 5 wrong passwords lock the account for 15 minutes from that address.
- Temporary passwords must be changed at first sign-in.

## Settings (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port to listen on |
| `HOST` | `127.0.0.1` (`0.0.0.0` on a host) | Only this computer can connect. Use `0.0.0.0` to accept other machines |
| `DATABASE_URL` | none | PostgreSQL connection string (Supabase: the *Transaction pooler* string). Without it, the built-in database in `DATA_DIR` is used |
| `DATABASE_CA` | none | Optional: the database's CA certificate (PEM), to check its certificate. Without it the connection is encrypted but the certificate is not checked |
| `DATA_DIR` | `./data` | Where the built-in database is kept (when there is no `DATABASE_URL`) |
| `COOKIE_SECURE` | off (on on a host) | Set to `1` when the site is served over HTTPS (required online) |
| `TRUST_PROXY` | off (on on a host) | Set to `1` when behind a reverse proxy (nginx, Caddy, a host's load balancer) |
| `HOSTED` | auto | `1` forces hosted mode on a platform Monetra does not recognise (Vercel, Render, Railway, Fly.io, Heroku, Koyeb and Cloud Run are recognised) |
| `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` | none | Create the first admin at start-up if there is none. `ADMIN_PASSWORD` (10+ characters) is its temporary password; without it one is generated and printed in the logs. It must be changed at first sign-in |

## Online from your own PC (free)

Double-click **`Monetra en ligne.cmd`**. It starts Monetra on port 3001 (HTTPS settings on) and opens a free Cloudflare quick tunnel. In the window, look for the address ending in **`.trycloudflare.com`**: that is the public HTTPS address of the site; add `/admin` for the team sign-in. Requires Cloudflare's `cloudflared` (`winget install Cloudflare.cloudflared`).

- The site is online only while the PC is on, awake and connected, and the window is open. Set Windows to never sleep while plugged in.
- The quick-tunnel address **changes every time** the window is reopened. For a fixed address (for example `monetra.yourcompany.com`), use a free Cloudflare account, a domain name, and a named tunnel.
- Without `DATABASE_URL`, the data stays in `data/` on the PC: back it up.

## Online with Vercel and Supabase (always on)

The pages are served by Vercel, the server code runs as a Vercel function (`api/index.js`), and the data is in a Supabase PostgreSQL database. Both have free plans; check their current limits and terms (Vercel's free *Hobby* plan is for non-commercial use, and a free Supabase project is paused after a week without visits).

**1. Supabase (the database)**

1. On supabase.com, create a project. Pick the region **Central EU (Frankfurt)** and keep the database password somewhere safe.
2. Click **Connect**, choose **Transaction pooler**, and copy the connection string (`postgresql://postgres.xxxx:[YOUR-PASSWORD]@aws-0-eu-central-1.pooler.supabase.com:6543/postgres`). Replace `[YOUR-PASSWORD]` with the database password.

Monetra creates its tables itself at the first visit, with row level security turned on so Supabase's public data API cannot read them.

**2. Vercel (the site)**

1. Import the GitHub repository in Vercel (or open the existing project). Framework preset: **Other**. No build command. `vercel.json` already sets everything else (pages from `public/`, the API function, the Frankfurt region, security headers).
2. In **Settings → Environment Variables**, add:
   - `DATABASE_URL`: the Supabase connection string.
   - `ADMIN_EMAIL`: the first administrator's email.
   - `ADMIN_PASSWORD`: a temporary password for that admin (10+ characters).
3. **Redeploy**. Open `https://your-project.vercel.app/admin`, sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`, and choose your own password.
4. Remove `ADMIN_PASSWORD` from the environment variables (the admin already exists; it is never used again).

Never put the connection string or passwords in the code or on GitHub: only in Vercel's environment variables.

## Putting it online on another host

Any host that **runs a Node.js server** works (Render, Railway, Fly.io, a VPS…), with `DATABASE_URL` pointing to PostgreSQL. **Start command**: `npm start`. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the first admin, as above. Static hosts such as GitHub Pages or Netlify cannot run it.

The repository also contains `render.yaml` for Render (**New → Blueprint**); with `DATABASE_URL` set it does not need the disk.

## Backups

- **Supabase**: paid plans have daily backups. On the free plan, export regularly (Supabase dashboard → **Database → Backups**, or `pg_dump` with the connection string).
- **Built-in database on a PC**: copy the whole `data` folder regularly, with the server stopped.

## Before real customers use it

- Serve it only over **HTTPS** (Vercel does this automatically; elsewhere for example behind Caddy or nginx, with `COOKIE_SECURE=1` and `TRUST_PROXY=1`).
- Set up regular backups of the database.
- Replace the privacy policy template (`public/js/pages.js`) with the company's own, reviewed by a lawyer.
- Have the deployment reviewed by someone qualified in security.
- Not included yet: email notifications, password reset by email, document upload, and a direct link to the payment system. Transactions come in through CSV import.

The original browser-only demo is kept in `_demo-original/`.

## Photo credits

The front page photos in `public/img/` come from Unsplash and are free to use under the Unsplash License (commercial use allowed, credit not required but given on the page): Ahmed Nasiru (`hero-phone.jpg`), Vitaly Gariev (`claim-laptop.jpg`, `team-review.jpg`, `refund-card.jpg`, `team-desk.jpg`). A client company can replace them with its own photos using the same file names.

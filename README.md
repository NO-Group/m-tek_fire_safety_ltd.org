# M-Tek Fire & Safety Ltd — Website and Office App

This repository is the shared source tree for the public M-Tek website and the company stock-management app. The public website stays at the repository root. The Flutter app, its Supabase backend, and the app's build/deployment tooling live in their own top-level directories; the old duplicate website formerly bundled with the app has been removed.

## Project layout

| Path | Purpose |
| --- | --- |
| Root HTML, `styles.css`, `script.js`, `assets/` | Current public website |
| `shop.html`, `shop.js`, `catalog-api.js` | Public Shop and live catalogue client |
| `functions/api/catalog.js` | Read-only public catalogue endpoint for Cloudflare Pages |
| `app/` | Flutter stock-management app (Android and Windows builds) |
| `supabase/` | Supabase Edge Function and database migration used by the app |
| `backend/` | Supabase health-check and operational tooling; not the production API server |
| `ci/` | Android and Windows build scripts |
| `.github/workflows/` | App build and Supabase deployment workflows |
| `tools/` | App API contract/tests and the website's legacy image audit helper |
| `seed/` | Editable product-import template for app setup |
| `docs/` | App operations, security, architecture, migration, and document-generation notes |

## Shared product catalogue

The app's Supabase-backed `products` collection is the source of truth for public product details and selling prices. The Shop reads `/api/catalog` through a Cloudflare Pages Function. The function returns only public product fields (ID, name, brand, category, selling price, HTTPS image URL, and featured status); it does not return cost prices, on-hand quantity, reorder levels, customer data, receipts, or staff records.

The Shop refreshes its catalogue on opening, when the page regains focus, and periodically while open. It shows **Price on request** for products without a positive selling price. It does not display stock quantities or stock/availability status. Website checkout opens a WhatsApp or email order request; it does not reserve stock or record a sale in the app.

CEO/Admin can manage the public website from the app's **Website** module: shared contact/social details, page headings and copy, the promotion banner, services, FAQs, and gallery images. Product descriptions, selling prices, up to 10 product/service photos, featured order, and publish/hide state are managed in Stock; product and stock records remain in Supabase. Published listings require a selling price greater than zero. A product hidden from the Shop remains in the private app inventory. Stock changes synchronize to the backend, but **quantity and availability are never returned to the public site**. Public pages render text as text (not injected HTML), and uploaded gallery images use public image URLs only.

The public site reads the last published CMS snapshot from the protected `website_content` collection through `/api/site-content`. If no snapshot has been published yet, the checked-in `website-content.defaults.json` supplies the existing baseline; the app bundles an identical copy for first-time editing. Publishing is an authenticated, role-checked app action. The Shop and website content endpoints expose allowlisted public fields only.

`products.js` remains only as a legacy reference for the existing image-audit helper. The public Shop no longer loads it for product data or prices. Make catalogue, price, inventory, gallery, service, and public-copy changes in the company app.

### Website-to-Supabase connection

The app writes product records to the Supabase-backed `products` collection through the authenticated `data-api`. The public Shop reads that **same collection through the same data-api**, using `GET /api/public/catalog`. That endpoint is read-only and returns an allowlisted storefront projection; the app remains the only product editor. Published records with a positive selling price appear publicly. Cost, quantity, reorder levels, and internal records are never returned.

Cloudflare Pages keeps the Shop's same-origin `/api/catalog` URL as a thin proxy to the Supabase public catalogue route. Product reads do not require a Supabase service-role key in Cloudflare, and Pages no longer maintains a second query against the database table. The separate website-content endpoint may still use the existing server-side Supabase variables; those must remain secrets and must never be exposed to browser code. If the data-api catalogue route is unavailable, the Shop reports an error rather than showing stale website prices.

## The Office app

`app/` contains the Flutter client and platform projects. It talks to Supabase Auth and the `data-api` Edge Function in `supabase/functions/data-api/index.ts`; business records are stored in the Supabase Postgres-backed data API, not in public website files. The app supports product, stock, customer, sales, document, and staff workflows. Keep customer, receipt, staff, and other operational records in the protected backend, not in this repository or public website responses.

Build and deployment instructions are in [`app/README.md`](app/README.md), [`supabase/README.md`](supabase/README.md), and [`backend/README.md`](backend/README.md). The workflows in `.github/workflows/` run on the actual repository root, with scripts under `ci/` and Supabase code under `supabase/`.

Common local app checks (requires Flutter SDK):

```sh
cd app
flutter pub get
flutter test
```

The CI build scripts in `ci/` build Android and Windows releases. Supabase deployment requires the GitHub Actions secrets documented in `supabase/README.md`; do not put access tokens, service-role keys, signing keys, or local build credentials in Git.

## Local website preview

A plain static preview can be served from the repository root:

```sh
python3 -m http.server 8000
```

This serves the website files but does not execute Cloudflare Pages Functions. Testing the live catalogue endpoint locally requires a Pages Functions development environment with the server-side Supabase variables configured.

## Deployment

The public site is `https://mtekfiresafetyltd.com/`. Cloudflare Pages should continue deploying the website at the repository root and its `functions/` directory. `sitemap.xml` and `robots.txt` describe the public M-Tek pages. The app build/release and Supabase Edge Function deployment workflows are separately defined under `.github/workflows/`.

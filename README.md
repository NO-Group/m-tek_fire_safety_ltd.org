# M-Tek Fire & Safety Ltd Website

The public website for M-Tek Fire & Safety Ltd, a fire-safety, security, and solar-equipment supplier based in Kaduna, Nigeria (RC 1082534). It is a multi-page static site built with HTML, CSS, and vanilla JavaScript.

## Website pages

| Page | File | Purpose |
| --- | --- | --- |
| Home | `index.html` | Company overview, services, product categories, company photos, and Google reviews |
| About | `about.html` | Company history, values, milestones, and current catalogue statistics |
| Products | `products.html` | Product categories and enquiry links |
| Services | `services.html` | Service descriptions and industries served |
| Gallery | `gallery.html` | Product and M-Tek company-photo gallery |
| Contact | `contact.html` | Contact details, enquiry form, offices, and FAQ |
| Terms | `terms.html` | Website and sales terms |
| Privacy | `privacy.html` | Privacy and data-handling information |
| Shop | `shop.html` | Product catalogue, cart, and checkout implementation |

## Current catalogue

`products.js` is the website's active product-data source. It contains **358 products** across five categories:

| Category | Products |
| --- | ---: |
| Fire | 145 |
| Safety | 64 |
| Security | 11 |
| Solar | 26 |
| Home Automation, Alarm & Surveillance | 112 |
| **Total** | **358** |

The four CSV files in `assets/` are retained as source/reference material; the site does not load them at runtime. Update the live catalogue in `products.js`.

## Shop status

The shop implementation remains in `shop.html` and `shop.js`, but all shop links and calls to action are hidden in the site interface until launch. The shop page itself is still reachable by its direct URL (`/shop.html`). To restore a particular link later, remove its `hidden`, `aria-hidden`, and `tabindex` attributes in the relevant HTML file. Product and category pages currently direct visitors to contact M-Tek for availability and quotes.

## Customer reviews

The home page shows two excerpts from the public Google Business Profile and links back to the source. The displayed summary was **4.9/5 from 186 reviews when checked on 13 December 2026**. The review excerpts and count are maintained in `index.html`; this is a static snapshot and does not update automatically. Check the [Google Business Profile](https://www.google.com/maps?cid=12588846525794064894) before refreshing the figures or excerpts.

## Project files

- `styles.css` — shared visual system, responsive layout, and components
- `script.js` — shared navigation and page interactions
- `products.js` — catalogue data
- `shop.js` — product filtering, cart, and checkout behaviour
- `assets/img/` — logos, favicons, and site photography
- `assets/img/company/` — eight M-Tek-provided company, event, training, and branded-equipment photos
- `assets/products/` — product photography; image workflow is documented in [`assets/products/README.md`](assets/products/README.md)
- `manifest.json` and `sitemap.xml` — site metadata and search-engine sitemap
- `google87314f37a79f4269.html` — site verification file
- `tools/update-image-paths.js` — optional product-photo audit and exact-name matching helper

## Local preview and checks

No package installation or build step is required. From the repository root, run:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000`. For a product-photo audit, run:

```sh
node tools/update-image-paths.js
```

## Deployment

The public site is now intended to use `https://mtekfiresafetyltd.com/`. Publish the repository root to the static host connected to that domain, keeping the relative paths to HTML pages, scripts, stylesheets, and assets intact. `sitemap.xml` lists the public M-Tek pages on the custom domain, and `robots.txt` points crawlers to that sitemap. Submit `https://mtekfiresafetyltd.com/sitemap.xml` in Google Search Console after the latest site version is deployed. There is no active build pipeline in this repository.

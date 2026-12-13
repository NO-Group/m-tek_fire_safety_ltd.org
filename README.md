# M-Tek Fire & Safety Ltd — Website

Multi-page static website for M-Tek Fire & Safety Ltd, a fire safety, security, and solar equipment supplier based in Kaduna, Nigeria.

## Pages

- `index.html` — home
- `about.html` — company story and values
- `products.html` — product categories
- `services.html` — services and industries
- `gallery.html` — filterable photo gallery
- `shop.html` — searchable catalogue, cart, and checkout
- `contact.html` — contact form, offices, and FAQ
- `terms.html` and `privacy.html` — legal information

## Stack

Plain HTML, CSS, and vanilla JavaScript; no build step or runtime dependencies.

- `styles.css` — shared design system and responsive layout
- `script.js` — shared navigation and page interactions
- `products.js` — shop product catalogue
- `shop.js` — catalogue, filtering, cart, and checkout behaviour
- `assets/img/` — site photography, logo variants, and favicons
- `assets/img/company/` — M-Tek-provided company, staff, training, and branded-equipment photos
- `assets/products/` — shop product photography

Product category CSV files in `assets/` are retained as catalogue source material. Update the live shop catalogue in `products.js`.

## Shop availability

The shop implementation (`shop.html` and `shop.js`) is preserved but currently hidden from site visitors. Shop links remain in the HTML with the `hidden` attribute; when the business is ready to launch the shop, remove that attribute from the desired navigation and call-to-action links.

## Local preview

Serve the repository root with any static HTTP server, then open `index.html` at that server's URL. For example:

```sh
python3 -m http.server 8000
```

## Deployment

The site is static and can be deployed by publishing the repository root with GitHub Pages or another static host. Preserve the root paths used by the page links and assets when deploying.

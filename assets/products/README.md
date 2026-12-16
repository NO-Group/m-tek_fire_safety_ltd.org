# Product Photography Guide

This guide covers the local product images used as storefront fallbacks and reference material. The live product list and selling prices are managed in the M-Tek company app, not in this directory.

## Live catalogue source

The app stores products in its Supabase-backed product collection. The public Shop reads a restricted feed from `/api/catalog`; public product data includes the selling price and does not expose cost prices, quantities on hand, or reorder levels. The website uses a product image URL saved by the app when available, then falls back to a suitable local image in `assets/products/`.

`products.js` and the CSV files in `assets/` are legacy/reference files. The live website does not load `products.js` for prices or catalogue updates. Make product, price, and inventory changes in the app so the app and website share one source of truth.

## Product image workflow

- Upload product images through the app when supported; the app stores its public image URL with that product.
- Use clear, descriptive names for local fallback images in `assets/products/`. JPG and WebP are preferred. For web performance, aim for a longest dimension of about 800–1200 pixels and a file size below 300 KB where practical.
- Photos that represent M-Tek staff, events, training, installations, or branded equipment belong in `assets/img/company/` and must be company-supplied. Do not label generic stock imagery as M-Tek activity.
- If a live product has no uploaded image, `shop.js` applies a category- or keyword-based local fallback. The app's uploaded image takes precedence.

The M-Tek-branded extinguisher image used on the Products and Gallery pages is stored separately in `assets/img/company/` because it documents M-Tek's own equipment.

## Legacy image audit

Run the existing image helper from the repository root:

```sh
node tools/update-image-paths.js
```

This helper audits the legacy `products.js` snapshot and local image assignments; it does **not** audit the live Supabase product feed. Its `--apply` option edits only that legacy snapshot and will not update the app or live website catalogue. Review any such edits before keeping them.

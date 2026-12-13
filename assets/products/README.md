# Product Photography Guide

This guide explains how product images are stored, assigned, and checked for the M-Tek Fire & Safety Ltd website.

## Catalogue snapshot

The active product data lives in the repository-root `products.js` file. It currently contains **358 products**:

| Category | Products |
| --- | ---: |
| Fire | 145 |
| Safety | 64 |
| Security | 11 |
| Solar | 26 |
| Home Automation, Alarm & Surveillance | 112 |

This folder contains **43 product-photo files**. The M-Tek-branded extinguisher photo used by the Products and Gallery pages is stored separately in `assets/img/company/` because it documents M-Tek's own equipment.

## Add or replace a product photo

1. Add the image to `assets/products/` using a clear, descriptive filename. JPG and WebP are preferred. For web performance, aim for a longest dimension of about 800–1200 pixels and a file size below 300 KB where practical.
2. In the product's object in `products.js`, set its `image` value to the relative path:

   ```js
   image: "assets/products/DCP 6kg Bajik I.jpg"
   ```

   Paths with spaces and parentheses are supported. Use forward slashes and preserve the filename's spelling and capitalization.
3. If a product has no explicit image, `shop.js` selects a category- or keyword-based fallback. An explicit `image` path takes precedence. The aliases `img`, `photo`, and `imageUrl` are also accepted, but `image` is the preferred field.
4. Preview the product page directly at `/shop.html` while the shop remains hidden from site navigation.

Product-category CSV files are stored in `assets/` as source/reference material. They are not loaded by the website; `products.js` is the live catalogue.

## Check image assignments

Run the audit helper from the repository root:

```sh
node tools/update-image-paths.js
```

The helper reports catalogue counts, image files, missing paths, and products that use generic fallback images. It can also assign images when a filename exactly matches a product name:

```sh
node tools/update-image-paths.js --apply
```

Review the resulting changes to `products.js` before keeping any automatic matches. Fuzzy or approximate filenames should be assigned manually.

## Keep product photos distinct from company photos

Product-only images belong in `assets/products/`. Photos of M-Tek staff, training, events, installations, or M-Tek-branded equipment belong in `assets/img/company/`. Use only company-supplied photos to represent M-Tek's people or work; do not label generic stock imagery as company activity.

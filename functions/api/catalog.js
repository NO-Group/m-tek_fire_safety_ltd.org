const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: JSON_HEADERS,
  });
}

// The Supabase data-api owns the product-table read and the public-field
// projection. Pages is only a same-origin proxy for the Shop; it does not need
// a database credential or a second, independently maintained table query.
const PUBLIC_CATALOG_URL =
  "https://kshuadjcflwlidupnqly.supabase.co/functions/v1/data-api/api/public/catalog";

export async function onRequestGet() {
  let upstream;
  try {
    upstream = await fetch(PUBLIC_CATALOG_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    return json({ error: "catalog_unavailable" }, 503);
  }

  if (!upstream.ok) {
    console.error(`Supabase public catalogue returned status ${upstream.status}`);
    return json({ error: "catalog_unavailable" }, 503);
  }

  let payload;
  try {
    payload = await upstream.json();
  } catch {
    return json({ error: "catalog_unavailable" }, 503);
  }
  if (!payload || !Array.isArray(payload.products)) {
    return json({ error: "catalog_unavailable" }, 503);
  }

  return json({ products: payload.products });
}

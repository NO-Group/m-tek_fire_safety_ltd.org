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

function text(value, limit = 160) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function publicImages(value) {
  const candidates = Array.isArray(value) ? value : typeof value === "string" ? [value] : [];
  const safe = [];
  for (const candidate of candidates.slice(0, 10)) {
    if (typeof candidate !== "string" || !candidate.trim()) continue;
    try {
      const url = new URL(candidate.trim());
      if (url.protocol === "https:" && !safe.includes(url.href)) safe.push(url.href);
    } catch { /* Drop non-public or malformed image URLs. */ }
  }
  return safe;
}

function publicCategory(value) {
  const normalized = text(String(value ?? ""), 100).toLowerCase();
  if (normalized === "fire") return "Fire";
  if (normalized === "safety") return "Safety";
  if (normalized === "security") return "Security";
  if (normalized === "solar") return "Solar";
  if (["automation", "home automation", "home automation, alarm & surveillance"].includes(normalized)) {
    return "Home Automation, Alarm & Surveillance";
  }
  return "Other";
}

function toPublicProduct(row) {
  const doc = row?.doc && typeof row.doc === "object" ? row.doc : {};
  if (doc.is_published === false) return null;
  const id = text(String(doc.id ?? doc._id ?? row?.id ?? ""), 100);
  const name = text(doc.name, 200);
  if (!id || !name) return null;

  const rawPrice = Number(doc.selling_price);
  // A public listing must have an actual selling price; never expose an
  // inventory-only record as a zero-priced storefront item.
  if (!Number.isFinite(rawPrice) || rawPrice <= 0) return null;
  const images = publicImages(doc.image_urls);

  // Deliberately expose only storefront fields. Never include cost, stock
  // quantity, reorder level, customers, receipts, audit data, or staff fields.
  return {
    id,
    name,
    brand: text(doc.brand, 100),
    category: publicCategory(doc.category),
    description: text(doc.description, 1200),
    price: Math.round(rawPrice),
    images,
    image: images[0] ?? "",
    featured: doc.featured === true,
  };
}

export async function onRequestGet({ env }) {
  const supabaseUrl = text(env.SUPABASE_URL, 500).replace(/\/+$/, "");
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || typeof serviceRoleKey !== "string" || !serviceRoleKey) {
    return json({ error: "catalog_unavailable" }, 503);
  }

  let baseUrl;
  try {
    baseUrl = new URL(supabaseUrl);
    if (baseUrl.protocol !== "https:") throw new Error("HTTPS required");
  } catch {
    return json({ error: "catalog_unavailable" }, 503);
  }

  const endpoint = new URL("/rest/v1/mtek_docs", baseUrl);
  endpoint.searchParams.set("select", "id,doc");
  endpoint.searchParams.set("collection", "eq.products");
  endpoint.searchParams.set("order", "id.asc");
  endpoint.searchParams.set("limit", "5000");

  let upstream;
  try {
    upstream = await fetch(endpoint, {
      method: "GET",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
  } catch {
    return json({ error: "catalog_unavailable" }, 503);
  }

  if (!upstream.ok) {
    console.error(`Catalogue read failed with status ${upstream.status}`);
    return json({ error: "catalog_unavailable" }, 503);
  }

  let rows;
  try {
    rows = await upstream.json();
  } catch {
    return json({ error: "catalog_unavailable" }, 503);
  }
  if (!Array.isArray(rows)) return json({ error: "catalog_unavailable" }, 503);

  const products = rows.map(toPublicProduct).filter(Boolean);
  return json({ products });
}

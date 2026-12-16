const SETTINGS_KEYS = new Set([
  "businessName", "tagline", "mainPhone", "branchPhone", "whatsappNumber", "email",
  "mainAddress", "branchAddress", "openingHours", "facebook", "instagram", "tiktok",
  "mainPhoneDisplay", "branchPhoneDisplay", "announcement", "siteTitle", "seoDescription",
]);
const PAGE_KEYS = new Set([
  "homeHeroEyebrow", "homeHeroTitle", "homeHeroDescription", "homeHeroImage", "homeHeroImageAlt",
  "homeAboutTitle", "homeAboutDescription", "aboutHeroTitle", "aboutHeroDescription",
  "productsHeroTitle", "productsHeroDescription", "servicesHeroTitle", "servicesHeroDescription",
  "servicesSectionTitle", "galleryHeroTitle", "galleryHeroDescription",
  "contactHeroTitle", "contactHeroDescription", "contactMainOfficeTitle", "contactBranchOfficeTitle",
]);

const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

function safeText(value, limit = 2400) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function safeMap(value, allowedKeys, limit, maxEntries) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([key]) => allowedKeys.has(key)).slice(0, maxEntries).map(([key, text]) => [
    key, safeText(text, limit),
  ]));
}

function safeImage(value) {
  const candidate = safeText(value, 1200);
  if (candidate.startsWith("assets/")) return candidate;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function safeItems(value, maxItems) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, maxItems).filter((item) => item && typeof item === "object" && !Array.isArray(item))
    .map((item, index) => ({
      id: safeText(item.id, 80),
      title: safeText(item.title, 180),
      description: safeText(item.description, 1200),
      category: safeText(item.category, 80),
      image: safeImage(item.image),
      imageAlt: safeText(item.imageAlt, 240),
      tags: safeText(item.tags, 160).replace(/[^a-z0-9 _-]/gi, ""),
      active: item.active !== false,
      sort: Number.isFinite(Number(item.sort)) ? Math.max(0, Math.trunc(Number(item.sort))) : index,
    }))
    .filter((item) => item.id && item.title);
}

function publicContent(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return {
    settings: safeMap(value.settings, SETTINGS_KEYS, 500, 80),
    pages: safeMap(value.pages, PAGE_KEYS, 2400, 160),
    services: safeItems(value.services, 40),
    gallery: safeItems(value.gallery, 250),
    faqs: safeItems(value.faqs, 40),
  };
}

export async function onRequestGet({ env }) {
  const supabaseUrl = safeText(env.SUPABASE_URL, 500).replace(/\/+$/, "");
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || typeof serviceRoleKey !== "string" || !serviceRoleKey) {
    return json({ error: "site_content_unavailable" }, 503);
  }

  let baseUrl;
  try {
    baseUrl = new URL(supabaseUrl);
    if (baseUrl.protocol !== "https:") throw new Error("HTTPS required");
  } catch {
    return json({ error: "site_content_unavailable" }, 503);
  }

  const endpoint = new URL("/rest/v1/mtek_docs", baseUrl);
  endpoint.searchParams.set("select", "id,doc");
  endpoint.searchParams.set("collection", "eq.website_content");
  endpoint.searchParams.set("id", "eq.published");
  endpoint.searchParams.set("limit", "1");

  try {
    const response = await fetch(endpoint, {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error(`Website content read failed with status ${response.status}`);
      return json({ error: "site_content_unavailable" }, 503);
    }
    const rows = await response.json();
    if (!Array.isArray(rows)) return json({ error: "site_content_unavailable" }, 503);
    const row = rows[0];
    const doc = row?.doc && typeof row.doc === "object" ? row.doc : {};
    return json({ content: publicContent(doc.content), updated_at: safeText(doc.updated_at, 64) });
  } catch {
    return json({ error: "site_content_unavailable" }, 503);
  }
}

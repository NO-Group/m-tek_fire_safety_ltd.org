/* Live storefront catalogue client. The server-side Cloudflare Function at
   /api/catalog reads only public product fields from the app's Supabase store. */
(() => {
  let inFlight = null;

  const CATEGORY_LABELS = {
    fire: "Fire",
    safety: "Safety",
    security: "Security",
    solar: "Solar",
    automation: "Home Automation, Alarm & Surveillance",
    "home automation": "Home Automation, Alarm & Surveillance",
    "home automation, alarm & surveillance": "Home Automation, Alarm & Surveillance",
  };

  function normalizeProduct(product) {
    const categoryKey = String(product?.category || "").trim().toLowerCase();
    const rawPrice = Number(product?.price);
    return {
      id: String(product?.id || ""),
      name: String(product?.name || ""),
      brand: String(product?.brand || ""),
      category: CATEGORY_LABELS[categoryKey] || "Other",
      price: Number.isFinite(rawPrice) && rawPrice > 0 ? Math.round(rawPrice) : 0,
      image: typeof product?.image === "string" ? product.image : "",
      images: Array.isArray(product?.images) ? product.images.filter((image) =>
        typeof image === "string" && /^https:\/\//i.test(image)).slice(0, 10) : [],
      description: String(product?.description || product?.brand || ""),
      featured: product?.featured === true,
    };
  }

  async function load() {
    if (inFlight) return inFlight;

    inFlight = fetch("/api/catalog", {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      credentials: "same-origin",
    }).then(async (response) => {
      if (!response.ok) throw new Error("The live catalogue is temporarily unavailable.");
      const payload = await response.json();
      if (!payload || !Array.isArray(payload.products)) {
        throw new Error("The live catalogue response was invalid.");
      }
      return payload.products.map(normalizeProduct).filter((product) => product.id && product.name);
    }).finally(() => {
      inFlight = null;
    });

    return inFlight;
  }

  function updateSummaries(products) {
    const counts = new Map();
    for (const product of products) {
      counts.set(product.category, (counts.get(product.category) || 0) + 1);
    }

    document.querySelectorAll("[data-catalog-total]").forEach((element) => {
      element.textContent = products.length.toLocaleString("en-NG");
    });
    document.querySelectorAll("[data-catalog-category]").forEach((element) => {
      element.textContent = String(counts.get(element.getAttribute("data-catalog-category")) || 0);
    });
  }

  window.MTEK_CATALOG_API = { load, updateSummaries };

  document.addEventListener("DOMContentLoaded", () => {
    if (!document.querySelector("[data-catalog-total], [data-catalog-category]")) return;
    load().then(updateSummaries).catch(() => {
      document.querySelectorAll("[data-catalog-total], [data-catalog-category]").forEach((element) => {
        element.textContent = "—";
      });
    });
  });
})();

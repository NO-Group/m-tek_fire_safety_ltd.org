/* Keep the public Gallery in sync with approved product photos from the same
   read-only catalogue feed as the Shop. This deliberately never reads the
   app's private Staff, MILS, customer, stock-count, or availability records. */
(() => {
  const host = document.querySelector("[data-site-gallery]");
  const api = window.MTEK_CATALOG_API;
  if (!host || !api || typeof api.load !== "function") return;

  const categoryInfo = (value) => {
    const category = String(value || "").trim();
    const key = category.toLowerCase();
    if (key === "fire") return { label: "Fire Equipment", filter: "fire" };
    if (key === "safety") return { label: "Safety & PPE", filter: "safety" };
    if (key === "security") return { label: "Security", filter: "security" };
    if (key === "solar") return { label: "Solar", filter: "solar" };
    if (key.includes("automation") || key.includes("alarm") || key.includes("surveillance")) {
      return { label: "Security & Surveillance", filter: "security" };
    }
    return { label: category || "Equipment", filter: "" };
  };
  const activeFilter = () => document.querySelector("[data-gallery-filters] .chip-active")
    ?.getAttribute("data-filter") || "all";
  const normalizedUrl = (value) => {
    try {
      const url = new URL(value, window.location.href);
      return url.protocol === "https:" || url.origin === window.location.origin ? url.href : "";
    } catch {
      return "";
    }
  };

  let refreshing = false;
  async function syncPublishedProducts() {
    if (refreshing) return;
    refreshing = true;
    try {
      const products = await api.load();
      if (!Array.isArray(products) || !host.isConnected) return;

      // A content refresh replaces the CMS-managed cards. Rebuild only the
      // catalogue cards, keeping approved editorial gallery photos intact.
      host.querySelectorAll("[data-catalog-product]").forEach((item) => item.remove());
      const seen = new Set(Array.from(host.querySelectorAll("[data-gallery-item] img"))
        .map((image) => normalizedUrl(image.getAttribute("src"))).filter(Boolean));
      const filter = activeFilter();
      let added = 0;
      for (const product of products) {
        if (!product || typeof product.name !== "string" || !product.name.trim()) continue;
        const category = categoryInfo(product.category);
        const images = [product.image, ...(Array.isArray(product.images) ? product.images : [])];
        for (const source of images) {
          const imageUrl = normalizedUrl(source);
          if (!imageUrl || seen.has(imageUrl) || added >= 250) continue;
          seen.add(imageUrl);

          const card = document.createElement("div");
          card.className = "gallery-item";
          card.setAttribute("data-gallery-item", "");
          card.setAttribute("data-catalog-product", "true");
          card.setAttribute("data-category", category.label);
          card.setAttribute("data-categories", category.filter);
          card.setAttribute("data-caption", `${product.name} — published equipment supplied by M-Tek Fire & Safety Ltd`);
          if (filter !== "all" && category.filter !== filter) card.classList.add("hidden");

          const image = document.createElement("img");
          image.src = imageUrl;
          image.alt = `${product.name} — ${category.label} from M-Tek Fire & Safety Ltd`;
          image.loading = "lazy";

          const zoom = document.createElement("span");
          zoom.className = "gallery-zoom";
          zoom.setAttribute("aria-hidden", "true");
          zoom.textContent = "+";

          const overlay = document.createElement("div");
          overlay.className = "gallery-overlay";
          const categoryLabel = document.createElement("span");
          categoryLabel.textContent = category.label;
          const title = document.createElement("h3");
          title.textContent = product.name;
          overlay.append(categoryLabel, title);
          card.append(image, zoom, overlay);
          host.append(card);
          added += 1;
        }
      }
    } catch (error) {
      // Keep the last CMS snapshot visible if the read-only catalogue is down.
      console.warn("Published catalogue photos could not be synchronized to the Gallery.", error);
    } finally {
      refreshing = false;
    }
  }

  window.addEventListener("mtek:site-content-updated", syncPublishedProducts);
  window.addEventListener("focus", syncPublishedProducts);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") syncPublishedProducts();
  });
  window.setInterval(syncPublishedProducts, 60_000);
  syncPublishedProducts();
})();

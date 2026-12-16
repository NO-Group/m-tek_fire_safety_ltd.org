/* Published website content is fetched from the same Supabase store as the app.
   Text is inserted as textContent (never as HTML); only HTTPS image/social URLs
   and local /assets/ paths are accepted. */
(() => {
  const FALLBACK_URL = "/website-content.defaults.json";
  const text = (value) => typeof value === "string" ? value : "";
  const fullCompanyName = (value) => text(value)
    .replace(/M-Tek Fire & Safety(?! Ltd)/g, "M-Tek Fire & Safety Ltd")
    .replace(/M-Tek(?! Fire & Safety Ltd)/g, "M-Tek Fire & Safety Ltd");
  const digits = (value) => text(value).replace(/[^0-9+]/g, "");
  const get = (object, path) => path.split(".").reduce((value, key) => value && value[key], object);
  const replaceLiteral = (source, before, after) => before ? source.split(before).join(after) : source;
  const safeUrl = (value, allowLocal = true) => {
    let candidate = text(value).trim();
    // Migrate previously published CMS snapshots that still reference the
    // retired WebP asset. The website now ships the equivalent JPG instead.
    if (candidate === "assets/img/company/mtek-branded-extinguisher.webp") {
      candidate = "assets/img/company/mtek-branded-extinguisher.jpg";
    }
    if (allowLocal && candidate.startsWith("assets/")) return candidate;
    try {
      const url = new URL(candidate);
      return url.protocol === "https:" ? url.href : "";
    } catch {
      return "";
    }
  };

  async function loadPublished() {
    try {
      const response = await fetch("/api/site-content", { headers: { Accept: "application/json" }, cache: "no-store" });
      if (!response.ok) return null;
      const payload = await response.json();
      return payload?.content && typeof payload.content === "object" ? payload.content : null;
    } catch (_) {
      return null;
    }
  }

  async function loadDefaults() {
    try {
      const response = await fetch(FALLBACK_URL, { headers: { Accept: "application/json" }, cache: "no-store" });
      return response.ok ? await response.json() : null;
    } catch (_) {
      return null;
    }
  }

  function applyScalarFields(content, previous = null) {
    document.querySelectorAll("[data-site-text]").forEach((element) => {
      const value = get(content, element.getAttribute("data-site-text"));
      if (typeof value === "string") element.textContent = value;
    });
    document.querySelectorAll("[data-site-image]").forEach((element) => {
      const key = element.getAttribute("data-site-image");
      const src = safeUrl(get(content, key));
      if (src) element.setAttribute("src", src);
      const alt = get(content, element.getAttribute("data-site-alt") || "");
      if (typeof alt === "string" && alt) element.setAttribute("alt", alt);
    });

    const settings = content.settings || {};
    const previousSettings = previous?.settings || {};
    if (settings.businessName) document.querySelectorAll('.brand-name').forEach((element) => {
      element.textContent = text(settings.businessName);
    });
    const legalPage = /(?:privacy|terms)\.html$/i.test(window.location.pathname);
    if (settings.siteTitle && !legalPage) document.title = text(settings.siteTitle).slice(0, 180);
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription && settings.seoDescription && !legalPage) metaDescription.content = text(settings.seoDescription).slice(0, 320);
    const mainPhone = digits(settings.mainPhone);
    const branchPhone = digits(settings.branchPhone);
    const mainDisplay = text(settings.mainPhoneDisplay || settings.mainPhone);
    const branchDisplay = text(settings.branchPhoneDisplay || settings.branchPhone);
    const wa = digits(settings.whatsappNumber || mainPhone).replace(/^\+/, "");
    const email = text(settings.email).trim();
    if (mainPhone) document.querySelectorAll('a[href^="tel:"]').forEach((anchor) => {
      const old = (anchor.getAttribute("href") || "").replace(/^tel:/, "").replace(/[^0-9+]/g, "");
      const isBranch = anchor.getAttribute("data-site-phone-type") === "branch" ||
        (branchPhone && old.includes(branchPhone.slice(-7)));
      const targetPhone = isBranch ? branchPhone : mainPhone;
      anchor.setAttribute("href", `tel:${targetPhone}`);
      const currentLabel = (anchor.textContent || "").trim();
      if (/^[+()0-9 .-]{7,}$/.test(currentLabel)) anchor.textContent = isBranch ? branchDisplay : mainDisplay;
    });
    if (wa) document.querySelectorAll('a[href*="wa.me/"]').forEach((anchor) => {
      const old = anchor.getAttribute("href") || "";
      const suffix = old.includes("?") ? old.slice(old.indexOf("?")) : "";
      anchor.setAttribute("href", `https://wa.me/${wa}${suffix}`);
    });
    if (email) document.querySelectorAll('a[href^="mailto:"]').forEach((anchor) => {
      anchor.setAttribute("href", `mailto:${email}`);
      if (anchor.hasAttribute("data-site-email-label")) anchor.textContent = email;
    });
    for (const [name, url] of [["facebook", settings.facebook], ["instagram", settings.instagram], ["tiktok", settings.tiktok]]) {
      const safe = safeUrl(url, false);
      if (!safe) continue;
      document.querySelectorAll(`[data-site-social="${name}"]`).forEach((anchor) => anchor.setAttribute("href", safe));
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      let value = node.nodeValue || "";
      if (settings.mainAddress) {
        value = replaceLiteral(value, text(previousSettings.mainAddress), text(settings.mainAddress));
        value = value.replace(/YY 12, Kazaure Road(?:, By Lagos Street Roundabout)?/g, text(settings.mainAddress));
      }
      if (settings.branchAddress) {
        value = replaceLiteral(value, text(previousSettings.branchAddress), text(settings.branchAddress));
        value = value.replace(/Plot 45, Sir Patrick Ibrahim Yakowa Way, By Milton School, Kamazou/g, text(settings.branchAddress));
      }
      if (settings.mainPhone) {
        value = replaceLiteral(value, text(previousSettings.mainPhoneDisplay || previousSettings.mainPhone), mainDisplay);
        value = value.replace(/(?:\+?234\s*803\s*349\s*8452|0?803\s*349\s*8452)/g, mainDisplay);
      }
      if (settings.branchPhone) {
        value = replaceLiteral(value, text(previousSettings.branchPhoneDisplay || previousSettings.branchPhone), branchDisplay);
        value = value.replace(/(?:\+?234\s*817\s*057\s*7595|0?817\s*057\s*7595)/g, branchDisplay);
      }
      if (settings.openingHours) {
        value = replaceLiteral(value, text(previousSettings.openingHours), text(settings.openingHours));
        value = value.replace(/Monday to Saturday, 8:00am – 6:00pm|Mon – Sat: 8:00am – 6:00pm/g, text(settings.openingHours));
      }
      if (settings.email) {
        value = replaceLiteral(value, text(previousSettings.email), email);
        value = value.replace(/mtekfiresafetyltd@gmail\.com/gi, email);
      }
      node.nodeValue = value;
    }
  }

  function renderAnnouncement(content) {
    const message = text(content.settings?.announcement).trim();
    const existing = document.getElementById("site-announcement");
    if (!message) {
      existing?.remove();
      return;
    }
    const banner = existing || document.createElement("div");
    banner.id = "site-announcement";
    banner.setAttribute("role", "status");
    banner.style.cssText = "padding:10px 16px;text-align:center;background:#102a43;color:#fff;font-weight:600";
    banner.textContent = message;
    if (!existing) document.body.prepend(banner);
  }

  function renderServices(content) {
    const host = document.querySelector("[data-site-services]");
    if (!host || !Array.isArray(content.services)) return;
    const entries = content.services.filter((item) => item && item.active !== false && item.title);
    host.replaceChildren(...entries.map((item, index) => {
      const article = document.createElement("article");
      article.className = `feature-card reveal${index % 3 ? ` reveal-delay-${index % 3}` : ""}`;
      const header = document.createElement("div");
      header.className = "feature-card-header";
      const icon = document.createElement("span");
      icon.className = "icon-circle";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "✓";
      const title = document.createElement("h3");
      title.textContent = text(item.title);
      header.append(icon, title);
      const description = document.createElement("p");
      description.textContent = text(item.description);
      article.append(header);
      const imageUrl = safeUrl(item.image);
      if (imageUrl) {
        const image = document.createElement("img");
        image.src = imageUrl;
        image.alt = text(item.imageAlt || item.title);
        image.loading = "lazy";
        image.style.cssText = "width:100%;max-height:220px;object-fit:cover;border-radius:12px;margin:8px 0 14px";
        article.append(image);
      }
      article.append(description);
      return article;
    }));
  }

  function renderFaqs(content) {
    const host = document.querySelector("[data-site-faqs]");
    if (!host || !Array.isArray(content.faqs)) return;
    const entries = content.faqs.filter((item) => item && item.active !== false && item.title);
    host.replaceChildren(...entries.map((item) => {
      const wrapper = document.createElement("div");
      wrapper.className = "faq-item reveal";
      const question = document.createElement("button");
      question.className = "faq-q";
      question.type = "button";
      question.append(document.createTextNode(text(item.title)));
      const icon = document.createElement("span");
      icon.className = "faq-icon";
      icon.textContent = "+";
      question.append(icon);
      const answer = document.createElement("div");
      answer.className = "faq-a";
      const inner = document.createElement("div");
      inner.className = "faq-a-inner";
      inner.textContent = text(item.description);
      answer.append(inner);
      wrapper.append(question, answer);
      return wrapper;
    }));
  }

  function renderGallery(content) {
    const host = document.querySelector("[data-site-gallery]");
    if (!host || !Array.isArray(content.gallery)) return;
    const entries = content.gallery.filter((item) => item && item.active !== false && item.title && safeUrl(item.image));
    host.replaceChildren(...entries.map((item) => {
      const article = document.createElement("div");
      article.className = "gallery-item reveal";
      article.setAttribute("data-gallery-item", "");
      article.setAttribute("data-category", fullCompanyName(item.category));
      article.setAttribute("data-caption", fullCompanyName(item.description));
      article.setAttribute("data-categories", text(item.tags));
      const image = document.createElement("img");
      image.src = safeUrl(item.image);
      image.alt = fullCompanyName(item.imageAlt || item.title);
      image.loading = "lazy";
      const zoom = document.createElement("span");
      zoom.className = "gallery-zoom";
      zoom.setAttribute("aria-hidden", "true");
      zoom.textContent = "+";
      const overlay = document.createElement("div");
      overlay.className = "gallery-overlay";
      const category = document.createElement("span");
      category.textContent = fullCompanyName(item.category);
      const title = document.createElement("h3");
      title.textContent = fullCompanyName(item.title);
      overlay.append(category, title);
      article.append(image, zoom, overlay);
      return article;
    }));
  }

  let lastContent = null;
  let refreshInFlight = false;
  async function refreshContent() {
    if (refreshInFlight) return;
    refreshInFlight = true;
    try {
      let content = await loadPublished();
      if (!content && !lastContent) content = await loadDefaults();
      if (!content) return; // keep the last successful snapshot during an outage
      const fingerprint = JSON.stringify(content);
      if (fingerprint === lastContent) return;
      const previous = lastContent ? JSON.parse(lastContent) : null;
      window.MTEK_SITE_CONTENT = content;
      applyScalarFields(content, previous);
      renderAnnouncement(content);
      renderServices(content);
      renderFaqs(content);
      renderGallery(content);
      lastContent = fingerprint;
      document.documentElement.dataset.siteContentLoaded = "true";
      window.dispatchEvent?.(new CustomEvent("mtek:site-content-updated"));
    } catch (error) {
      console.warn('Website content refresh failed; keeping the last successful snapshot.', error);
    } finally {
      refreshInFlight = false;
    }
  }

  refreshContent();
  window.setInterval(refreshContent, 60_000);
  window.addEventListener("focus", refreshContent);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshContent();
  });
})();

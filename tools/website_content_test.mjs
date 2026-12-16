import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

async function loadFunction(path) {
  const source = await readFile(new URL(`../${path}`, import.meta.url), 'utf8');
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}

const site = await loadFunction('functions/api/site-content.js');
const catalogue = await loadFunction('functions/api/catalog.js');
const siteContentClient = await readFile(new URL('../site-content.js', import.meta.url), 'utf8');
const websiteDefaults = JSON.parse(await readFile(new URL('../website-content.defaults.json', import.meta.url), 'utf8'));
const appWebsiteDefaults = JSON.parse(await readFile(new URL('../app/assets/website/website-content.defaults.json', import.meta.url), 'utf8'));
assert.equal(JSON.stringify(websiteDefaults), JSON.stringify(appWebsiteDefaults));
assert.equal(websiteDefaults.pages.homeHeroImage, 'assets/img/company/mtek-branded-extinguisher.jpg');
assert.equal(JSON.stringify(websiteDefaults).includes('mtek-branded-extinguisher.webp'), false);
assert.match(siteContentClient, /candidate === "assets\/img\/company\/mtek-branded-extinguisher\.webp"/);
assert.match(siteContentClient, /candidate = "assets\/img\/company\/mtek-branded-extinguisher\.jpg"/);
const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;
const originalDocument = globalThis.document;
const originalNodeFilter = globalThis.NodeFilter;

try {
  const privateWebsiteDoc = {
    content: {
      settings: { tagline: '<img src=x onerror=alert(1)>', email: 'hello@example.test', qty_on_hand: '999' },
      pages: { homeHeroTitle: 'Live website copy' },
      services: [{ id: 's1', title: 'Inspection', description: 'Service details', active: true }],
      gallery: [{ id: 'g1', title: 'Project', image: 'https://images.example.test/a.jpg', tags: 'company install', qty_on_hand: 99 }],
      faqs: [{ id: 'f1', title: 'Question?', description: 'Answer' }],
      updated_by: 'private-user-id', staff: [{ name: 'Private staff' }],
    },
    updated_at: '2026-12-14T00:00:00.000Z',
  };
  globalThis.fetch = async (url, options) => {
    assert.equal(new URL(url).searchParams.get('collection'), 'eq.website_content');
    assert.equal(new URL(url).searchParams.get('id'), 'eq.published');
    assert.equal(options.cache, 'no-store');
    return new Response(JSON.stringify([{ id: 'published', doc: privateWebsiteDoc }]), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    });
  };
  const websiteResponse = await site.onRequestGet({ env: {
    SUPABASE_URL: 'https://project.example.test', SUPABASE_SERVICE_ROLE_KEY: 'test-only',
  } });
  assert.equal(websiteResponse.status, 200);
  const website = await websiteResponse.json();
  assert.equal(website.content.pages.homeHeroTitle, 'Live website copy');
  assert.equal(website.content.gallery[0].image, 'https://images.example.test/a.jpg');
  assert.deepEqual(Object.keys(website.content).sort(), ['faqs', 'gallery', 'pages', 'services', 'settings']);
  assert.equal(JSON.stringify(website).includes('private-user-id'), false);
  assert.equal(JSON.stringify(website).includes('Private staff'), false);
  assert.equal(JSON.stringify(website).includes('qty_on_hand'), false);

  const storefrontProduct = {
    id: 'p-1', name: 'Extinguisher', brand: 'M-Tek', category: 'Fire',
    price: 125000, images: ['https://images.example.test/extinguisher.jpg', 'https://images.example.test/extinguisher-side.jpg'],
    image: 'https://images.example.test/extinguisher.jpg', description: 'ABC extinguisher', featured: true,
  };
  const productPayload = { products: [storefrontProduct] };
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://kshuadjcflwlidupnqly.supabase.co/functions/v1/data-api/api/public/catalog');
    assert.equal(options.method, 'GET');
    assert.equal(options.cache, 'no-store');
    assert.deepEqual(options.headers, { Accept: 'application/json' });
    assert.equal('Authorization' in options.headers, false);
    assert.equal('apikey' in options.headers, false);
    return new Response(JSON.stringify(productPayload), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    });
  };
  const catalogueResponse = await catalogue.onRequestGet();
  assert.equal(catalogueResponse.status, 200);
  assert.equal(catalogueResponse.headers.get('cache-control'), 'no-store, max-age=0');
  assert.deepEqual(await catalogueResponse.json(), productPayload);

  globalThis.window = {};
  globalThis.document = { addEventListener() {}, querySelectorAll() { return []; } };
  await loadFunction('catalog-api.js');
  globalThis.fetch = async () => new Response(JSON.stringify(productPayload), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  });
  const normalizedProducts = await globalThis.window.MTEK_CATALOG_API.load();
  assert.deepEqual(normalizedProducts[0].images, storefrontProduct.images);
  assert.equal(normalizedProducts[0].image, storefrontProduct.image);

  globalThis.fetch = async () => new Response('backend failure', { status: 502 });
  const upstreamFailure = await catalogue.onRequestGet();
  assert.equal(upstreamFailure.status, 503);
  assert.equal((await upstreamFailure.json()).error, 'catalog_unavailable');

  globalThis.fetch = async () => new Response(JSON.stringify({ products: 'invalid' }), { status: 200 });
  const invalidPayload = await catalogue.onRequestGet();
  assert.equal(invalidPayload.status, 503);
  assert.equal((await invalidPayload.json()).error, 'catalog_unavailable');

  globalThis.fetch = async () => { throw new Error('network unreachable'); };
  const networkFailure = await catalogue.onRequestGet();
  assert.equal(networkFailure.status, 503);
  assert.equal((await networkFailure.json()).error, 'catalog_unavailable');

  globalThis.fetch = async () => new Response('backend failure', { status: 502 });
  const websiteUpstreamFailure = await site.onRequestGet({ env: {
    SUPABASE_URL: 'https://project.example.test', SUPABASE_SERVICE_ROLE_KEY: 'test-only',
  } });
  assert.equal(websiteUpstreamFailure.status, 503);
  assert.equal((await websiteUpstreamFailure.json()).error, 'site_content_unavailable');

  const heroImage = {
    src: '', alt: '',
    getAttribute(name) {
      return ({ 'data-site-image': 'pages.homeHeroImage', 'data-site-alt': 'pages.homeHeroImageAlt' })[name] ?? null;
    },
    setAttribute(name, value) { this[name] = value; },
  };
  globalThis.NodeFilter = { SHOW_TEXT: 4 };
  globalThis.window = {
    location: { pathname: '/' },
    setInterval() {},
    addEventListener() {},
  };
  globalThis.document = {
    body: {},
    documentElement: { dataset: {} },
    visibilityState: 'visible',
    addEventListener() {},
    querySelectorAll(selector) { return selector === '[data-site-image]' ? [heroImage] : []; },
    querySelector() { return null; },
    getElementById() { return null; },
    createTreeWalker() { return { nextNode() { return null; } }; },
  };
  globalThis.fetch = async (url) => {
    assert.equal(url, '/api/site-content');
    return new Response(JSON.stringify({ content: {
      settings: {}, pages: {
        homeHeroImage: 'assets/img/company/mtek-branded-extinguisher.webp',
        homeHeroImageAlt: 'M-Tek extinguisher',
      }, services: [], faqs: [], gallery: [],
    } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  await loadFunction('site-content.js');
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(heroImage.src, 'assets/img/company/mtek-branded-extinguisher.jpg');
  assert.equal(heroImage.alt, 'M-Tek extinguisher');

  console.log('Website content feed, legacy hero-image migration, and shared Supabase catalogue proxy tests passed');
} finally {
  globalThis.fetch = originalFetch;
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
  if (originalDocument === undefined) delete globalThis.document;
  else globalThis.document = originalDocument;
  if (originalNodeFilter === undefined) delete globalThis.NodeFilter;
  else globalThis.NodeFilter = originalNodeFilter;
}

// The public Gallery consumes only approved product photos from the same
// read-only catalogue contract; private app Gallery records stay out of scope.
class GalleryTestElement {
  constructor(tagName = 'div') {
    this.tagName = tagName;
    this.attributes = new Map();
    this.children = [];
    this.parentNode = null;
    this.className = '';
    this.classList = {
      add: (name) => { this.className = `${this.className} ${name}`.trim(); },
      contains: (name) => this.className.split(/\s+/).includes(name),
    };
    this.isConnected = true;
    this.textContent = '';
    this.src = '';
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) {
    if (name === 'src' && this.src) return this.src;
    return this.attributes.get(name) ?? null;
  }
  append(...items) {
    for (const item of items) { item.parentNode = this; this.children.push(item); }
  }
  remove() {
    if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((item) => item !== this);
    this.isConnected = false;
  }
  querySelectorAll(selector) {
    const all = [];
    const visit = (node) => {
      for (const child of node.children) {
        all.push(child);
        visit(child);
      }
    };
    visit(this);
    if (selector === '[data-catalog-product]') return all.filter((item) => item.getAttribute('data-catalog-product'));
    if (selector === '[data-gallery-item] img') return all.filter((item) =>
      item.tagName === 'img' && ancestorsHave(item, 'data-gallery-item'));
    if (selector === '[data-gallery-item]') return all.filter((item) => item.getAttribute('data-gallery-item') !== null);
    return [];
  }
}
function ancestorsHave(node, attribute) {
  for (let parent = node.parentNode; parent; parent = parent.parentNode) {
    if (parent.getAttribute(attribute) !== null) return true;
  }
  return false;
}

const originalGalleryWindow = globalThis.window;
const originalGalleryDocument = globalThis.document;
try {
  const galleryHost = new GalleryTestElement();
  const basePhoto = new GalleryTestElement('img');
  basePhoto.src = '/assets/editorial.jpg';
  const baseItem = new GalleryTestElement();
  baseItem.setAttribute('data-gallery-item', '');
  baseItem.append(basePhoto);
  galleryHost.append(baseItem);
  const listeners = new Map();
  const productPayloadForGallery = [{
    id: 'public-product-1', name: 'ABC Extinguisher', category: 'Fire',
    image: 'https://images.example.test/main.jpg',
    images: ['https://images.example.test/main.jpg', 'https://images.example.test/side.jpg'],
    price: 123456, qty_on_hand: 999, internal_note: 'private marker',
  }];
  globalThis.window = {
    location: { href: 'https://mtekfiresafetyltd.com/gallery.html', origin: 'https://mtekfiresafetyltd.com' },
    MTEK_CATALOG_API: { async load() { return productPayloadForGallery; } },
    addEventListener(name, callback) { listeners.set(name, callback); },
    setInterval() {},
  };
  globalThis.document = {
    visibilityState: 'visible',
    querySelector(selector) { return selector === '[data-site-gallery]' ? galleryHost : null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    createElement(tagName) { return new GalleryTestElement(tagName); },
  };
  await loadFunction('gallery-catalog-sync.js');
  await new Promise((resolve) => setImmediate(resolve));
  const synchronized = galleryHost.querySelectorAll('[data-catalog-product]');
  assert.equal(synchronized.length, 2, 'published product images should appear once each');
  assert.deepEqual(synchronized.map((card) => card.children[0].src), [
    'https://images.example.test/main.jpg', 'https://images.example.test/side.jpg',
  ]);
  assert.ok(synchronized.every((card) => card.getAttribute('data-categories') === 'fire'));
  assert.ok(synchronized.every((card) => card.children[0].alt.includes('M-Tek Fire & Safety Ltd')));
  const publicGalleryMarkup = JSON.stringify(synchronized.map((card) => ({
    attributes: Array.from(card.attributes.entries()),
    image: { src: card.children[0].src, alt: card.children[0].alt },
    labels: card.children[2].children.map((label) => label.textContent),
  })));
  assert.equal(publicGalleryMarkup.includes('123456'), false);
  assert.equal(publicGalleryMarkup.includes('999'), false);
  assert.equal(publicGalleryMarkup.includes('private marker'), false);
  assert.equal(listeners.has('mtek:site-content-updated'), true);
  console.log('Public Gallery product-photo synchronization excludes private catalogue fields');
} finally {
  if (originalGalleryWindow === undefined) delete globalThis.window;
  else globalThis.window = originalGalleryWindow;
  if (originalGalleryDocument === undefined) delete globalThis.document;
  else globalThis.document = originalGalleryDocument;
}

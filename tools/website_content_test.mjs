import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

async function loadFunction(path) {
  const source = await readFile(new URL(`../${path}`, import.meta.url), 'utf8');
  return import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
}

const site = await loadFunction('functions/api/site-content.js');
const catalogue = await loadFunction('functions/api/catalog.js');
const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;
const originalDocument = globalThis.document;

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

  const privateProduct = {
    _id: 'p-1', name: 'Extinguisher', brand: 'M-Tek', category: 'fire',
    selling_price: 125000, cost_price: 80000, qty_on_hand: 9, reorder_level: 2,
    image_urls: ['https://images.example.test/extinguisher.jpg', 'https://images.example.test/extinguisher-side.jpg', 'http://unsafe.example.test/private.jpg'], description: 'ABC extinguisher',
    featured: true, is_published: true,
  };
  globalThis.fetch = async (url, options) => {
    assert.equal(new URL(url).searchParams.get('collection'), 'eq.products');
    assert.equal(options.cache, 'no-store');
    return new Response(JSON.stringify([
      { id: 'p-1', doc: privateProduct },
      { id: 'p-2', doc: { ...privateProduct, _id: 'p-2', name: 'Hidden', is_published: false } },
      { id: 'p-3', doc: { ...privateProduct, _id: 'p-3', name: 'Unpriced', selling_price: 0 } },
      { id: 'p-4', doc: { ...privateProduct, _id: 'p-4', name: 'Many photos', image_urls: Array.from({ length: 12 }, (_, i) => `https://images.example.test/photo-${i}.jpg`) } },
    ]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  const catalogueResponse = await catalogue.onRequestGet({ env: {
    SUPABASE_URL: 'https://project.example.test', SUPABASE_SERVICE_ROLE_KEY: 'test-only',
  } });
  assert.equal(catalogueResponse.status, 200);
  const productPayload = await catalogueResponse.json();
  assert.equal(productPayload.products.length, 2);
  assert.equal(productPayload.products[0].price, 125000);
  assert.equal(productPayload.products[0].description, 'ABC extinguisher');
  assert.equal(productPayload.products[0].featured, true);
  assert.deepEqual(productPayload.products[0].images, [
    'https://images.example.test/extinguisher.jpg',
    'https://images.example.test/extinguisher-side.jpg',
  ]);
  assert.equal(productPayload.products[0].image, productPayload.products[0].images[0]);
  assert.equal(productPayload.products[1].images.length, 10);
  assert.equal(productPayload.products.some((product) => product.name === 'Unpriced'), false);
  assert.deepEqual(Object.keys(productPayload.products[0]).sort(),
    ['brand', 'category', 'description', 'featured', 'id', 'image', 'images', 'name', 'price']);
  assert.equal(JSON.stringify(productPayload).includes('qty_on_hand'), false);
  assert.equal(JSON.stringify(productPayload).includes('cost_price'), false);
  assert.equal(JSON.stringify(productPayload).includes('reorder_level'), false);

  globalThis.window = {};
  globalThis.document = { addEventListener() {}, querySelectorAll() { return []; } };
  await loadFunction('catalog-api.js');
  globalThis.fetch = async () => new Response(JSON.stringify(productPayload), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  });
  const normalizedProducts = await globalThis.window.MTEK_CATALOG_API.load();
  assert.deepEqual(normalizedProducts[0].images, productPayload.products[0].images);
  assert.equal(normalizedProducts[0].image, productPayload.products[0].image);
  assert.equal(normalizedProducts[1].images.length, 10);

  const unsafe = await site.onRequestGet({ env: { SUPABASE_URL: 'http://insecure.test', SUPABASE_SERVICE_ROLE_KEY: 'test-only' } });
  assert.equal(unsafe.status, 503);
  assert.equal((await unsafe.json()).error, 'site_content_unavailable');

  globalThis.fetch = async () => new Response('backend failure', { status: 502 });
  const upstreamFailure = await site.onRequestGet({ env: {
    SUPABASE_URL: 'https://project.example.test', SUPABASE_SERVICE_ROLE_KEY: 'test-only',
  } });
  assert.equal(upstreamFailure.status, 503);
  assert.equal((await upstreamFailure.json()).error, 'site_content_unavailable');

  const missingConfig = await site.onRequestGet({ env: { SUPABASE_URL: 'https://project.example.test' } });
  assert.equal(missingConfig.status, 503);
  console.log('Website feed privacy, multi-photo catalogue, and backend failure tests passed');
} finally {
  globalThis.fetch = originalFetch;
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
  if (originalDocument === undefined) delete globalThis.document;
  else globalThis.document = originalDocument;
}

import type { Env } from '../../../types/env.js';
import { GARMENT_GUIDE_PREFIX, garmentGuideKey, isGarment, type CatalogGarmentGuide } from '../../../types/size-guides.js';
import { getAllSettings, setSetting } from '../../../server/settings/repository.js';
import { getAllProductsForAdmin } from '../../../server/products/repository.js';
import { storeAssetData } from '../../../server/assets/storage.js';
import { parseCatalogSettings } from '../../../src/lib/catalog.js';

const json = (value: unknown, status = 200) => Response.json(value, {
  status,
  headers: { 'Cache-Control': 'no-store' },
});

function safeChartLink(value: string): boolean {
  return /^https:\/\//i.test(value) || /^\/api\/images\//.test(value);
}

async function readCatalog(env: Env) {
  const [settings, products] = await Promise.all([getAllSettings(env.DB), getAllProductsForAdmin(env.DB)]);
  const rows = new Map<string, CatalogGarmentGuide>();
  const accessories = new Set(products.filter((product) => !isGarment(product))
    .map((product) => garmentGuideKey(product.garment)));
  function add(name: string) {
    const key = garmentGuideKey(name);
    if (!key) return undefined;
    const row = rows.get(key) ?? {
      key, name: name.trim(), image: settings[GARMENT_GUIDE_PREFIX + key] || null,
      listingsWithoutGuide: 0, existing: [],
    };
    rows.set(key, row);
    return row;
  }
  for (const name of parseCatalogSettings(settings).garments) {
    if (!accessories.has(garmentGuideKey(name)) && isGarment({ garment: name, audience: '', productType: '' })) add(name);
  }
  let unassigned = 0;
  for (const product of products.filter(isGarment)) {
    const row = add(product.garment);
    if (!row) {
      if (!product.sizeGuideImage) unassigned++;
      continue;
    }
    if (product.sizeGuideImage && safeChartLink(product.sizeGuideImage)) {
      row.existing.push({ id: product.id, title: product.title, image: product.sizeGuideImage });
    } else if (!row.image) {
      row.listingsWithoutGuide++;
    }
  }
  return { garments: Array.from(rows.values()).sort((a, b) => a.name.localeCompare(b.name)), unassigned };
}

export const onRequestGet: PagesFunction<Env> = async ({ env }) => json(await readCatalog(env));

const acceptTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
function matchesType(bytes: Uint8Array, mime: string) {
  const ascii = (offset: number, length: number) => String.fromCharCode(...bytes.slice(offset, offset + length));
  if (mime === 'image/png') return [137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n);
  if (mime === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  return mime === 'image/webp' && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP';
}

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  const form = await request.formData().catch(() => null);
  if (!form) return json({ error: 'Expected a chart upload or an existing listing' }, 400);
  const garment = form.get('garment');
  const { garments } = await readCatalog(env);
  const row = typeof garment === 'string' && garments.find(({ key }) => key === garmentGuideKey(garment));
  if (!row) return json({ error: 'Choose an existing catalogue garment' }, 404);
  const file: unknown = form.get('file');
  const listingId = form.get('listingId');
  if ((file instanceof File) === (typeof listingId === 'string')) {
    return json({ error: 'Choose either an image or an existing listing chart' }, 400);
  }

  let image: string;
  if (file instanceof File) {
    if (!acceptTypes.has(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
      return json({ error: 'Use a PNG, JPEG or WebP image up to 10 MB' }, 400);
    }
    const data = new Uint8Array(await file.arrayBuffer());
    if (!matchesType(data, file.type)) return json({ error: 'The file does not match its image type' }, 400);
    const asset = await storeAssetData(env.IMAGES, data, file.type, {
      kind: 'size-guide',
      keyPrefix: 'size-guides/catalog',
      keySeed: row.key + ':' + crypto.randomUUID(),
      sourceHint: file.name,
      metadata: { garment: row.name },
    });
    image = asset.url;
  } else {
    const existing = row.existing.find(({ id }) => id === listingId);
    if (!existing) return json({ error: 'The listing does not have a chart for this garment' }, 400);
    image = existing.image;
  }

  await setSetting(env.DB, GARMENT_GUIDE_PREFIX + row.key, image);
  return json({ sizeGuideImage: image });
};

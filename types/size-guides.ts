import type { Product } from './index.js';

export const GARMENT_GUIDE_PREFIX = 'catalog_size_guide:';

export function garmentGuideKey(garment: string): string {
  return garment.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function isGarment(product: Pick<Product, 'audience' | 'productType' | 'garment'>): boolean {
  return !/\b(accessor(?:y|ies)|hook)\b/i.test(
    [product.audience, product.productType, product.garment].join(' '),
  );
}

export function withGarmentSizeGuide(product: Product, settings: Record<string, string>): Product {
  if (!isGarment(product)) return product;
  const garment = garmentGuideKey(product.garment);
  const guide = garment ? settings[GARMENT_GUIDE_PREFIX + garment] : undefined;
  return guide ? { ...product, sizeGuideImage: guide } : product;
}

export interface CatalogGarmentGuide {
  key: string;
  name: string;
  image: string | null;
  listingsWithoutGuide: number;
  existing: Array<{ id: string; title: string; image: string }>;
}

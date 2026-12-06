import assert from 'node:assert/strict';
import test from 'node:test';
import { garmentGuideKey, isGarment, withGarmentSizeGuide } from '../types/size-guides.ts';

const polo = { title: 'Club polo', garment: 'Performance Polo', audience: 'Men', productType: 'Polo', sizeGuideImage: '/legacy.png' };
const shared = { ['catalog_size_guide:' + garmentGuideKey(polo.garment)]: '/performance.png' };

test('an exact base garment shares the same chart across designs', () => {
  assert.equal(withGarmentSizeGuide(polo, shared).sizeGuideImage, '/performance.png');
  assert.equal(withGarmentSizeGuide({ ...polo, title: 'Away polo', garment: ' Performance   POLO ', sizeGuideImage: null }, shared).sizeGuideImage, '/performance.png');
});

test('another blank does not inherit a chart just because it is also a polo', () => {
  assert.equal(withGarmentSizeGuide({ ...polo, garment: 'Polo', sizeGuideImage: null }, shared).sizeGuideImage, null);
});

test('legacy listing charts are retained until their base garment gets a shared chart', () => {
  assert.equal(withGarmentSizeGuide(polo, {}).sizeGuideImage, '/legacy.png');
  assert.equal(withGarmentSizeGuide({ ...polo, garment: '' }, shared).sizeGuideImage, '/legacy.png');
});

test('accessories do not get a garment size guide', () => {
  const accessory = { ...polo, garment: 'Hook', productType: 'Personalised Hook', audience: 'Accessories', sizeGuideImage: null };
  assert.equal(isGarment(accessory), false);
  assert.equal(withGarmentSizeGuide(accessory, { 'catalog_size_guide:hook': '/wrong.png' }).sizeGuideImage, null);
  assert.equal(isGarment(polo), true);
});

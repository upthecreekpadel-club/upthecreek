import { useCallback, useEffect, useState } from 'react';
import type { CatalogGarmentGuide } from '../../../types/size-guides.js';
import { adminFetchGarmentGuides, adminSaveGarmentGuide } from '../../lib/api.js';

const actionClass = 'rounded-lg bg-navy-800 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50';

export function CatalogSizeGuides({ token, revision }: { token: string; revision: number }) {
  const [rows, setRows] = useState<CatalogGarmentGuide[] | null>(null);
  const [unassigned, setUnassigned] = useState(0);
  const [selected, setSelected] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const result = await adminFetchGarmentGuides(token);
      setRows(result.garments);
      setUnassigned(result.unassigned);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load size guides');
    }
  }, [token]);
  useEffect(() => { void load(); }, [load, revision]);
  const row = rows?.find(({ key }) => key === selected);
  const [listingId, setListingId] = useState('');
  const existing = row?.existing.find(({ id }) => id === listingId);

  async function save(source: File | string) {
    if (!row || saving) return false;
    setStatus('');
    setError('');
    setSaving(true);
    try {
      const result = await adminSaveGarmentGuide(token, row.key, source);
      setRows((current) => current?.map((item) => item.key === row.key
        ? { ...item, image: result.sizeGuideImage, listingsWithoutGuide: 0 } : item) ?? null);
      setStatus(`Size guide saved for ${row.name}.`);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save size guide');
      return false;
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="size-guides" aria-labelledby="catalog-size-guides-title" className="scroll-mt-6 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900 sm:p-5">
      <h2 id="catalog-size-guides-title" className="text-sm font-bold">Garment size guides</h2>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Set one chart for each base garment. All listings using that blank will show it. Existing listing charts stay in place until you set a shared chart.</p>
      {unassigned > 0 && <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">{unassigned} clothing listings need a base garment selected in Products.</p>}
      {!rows && !error && <p className="mt-3 text-sm">Loading size guides…</p>}
      {rows && <label className="mt-4 flex flex-col gap-1 text-sm font-semibold">
        Base garment
        <select value={selected} disabled={saving} onChange={(event) => {
          setSelected(event.target.value); setListingId(''); setError(''); setStatus('');
        }} className="max-w-xl rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-950">
          <option value="">Select a garment</option>
          {rows.map(({ key, name, image, listingsWithoutGuide, existing: listings }) => (
            <option key={key} value={key}>{name} · {image ? 'Chart saved' : listingsWithoutGuide || !listings.length ? 'Missing size guide' : 'Listing charts only'}</option>
          ))}
        </select>
      </label>}
      {row && <div key={row.key} className="mt-3 space-y-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
        {row.image ? <a href={row.image} target="_blank" rel="noreferrer" className="inline-flex flex-col gap-1 text-sm font-semibold underline">
          <img src={row.image} alt={`Saved size chart for ${row.name}`} className="max-h-44 max-w-full rounded-lg object-contain" />
          Open saved chart
        </a> : <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
          {row.listingsWithoutGuide ? `${row.listingsWithoutGuide} listings missing a size guide` : 'No shared chart saved'}
        </p>}
        <form className="flex flex-wrap items-end gap-2" onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const file = new FormData(form).get('chart');
          if (file instanceof File && file.size && await save(file)) form.reset();
        }}>
          <label className="flex flex-col gap-1 text-sm">Chart image
            <input name="chart" type="file" accept="image/png,image/jpeg,image/webp" required disabled={saving} className="max-w-full text-sm" />
          </label>
          <button type="submit" className={actionClass} disabled={saving}>{saving ? 'Saving…' : 'Upload chart'}</button>
        </form>
        {row.existing.length > 0 && <div className="space-y-2 border-t border-gray-200 pt-3 dark:border-gray-700">
          <label className="flex flex-col gap-1 text-sm">Or use an existing chart from a listing for this blank
            <select value={listingId} onChange={(event) => setListingId(event.target.value)} disabled={saving} className="max-w-xl rounded-lg border border-gray-300 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-950">
              <option value="">Choose a listing</option>
              {row.existing.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
            </select>
          </label>
          {existing && <div className="flex flex-wrap items-center gap-3">
            <a href={existing.image} target="_blank" rel="noreferrer" className="text-sm underline">Check this chart matches the blank</a>
            <button type="button" className={actionClass} disabled={saving} onClick={() => { void save(existing.id); }}>Use as shared chart</button>
          </div>}
        </div>}
      </div>}
      {status && <p role="status" className="mt-3 text-sm font-semibold text-green-700 dark:text-green-400">{status}</p>}
      {error && <p role="alert" className="mt-3 text-sm font-semibold text-red-700 dark:text-red-400">{error}</p>}
    </section>
  );
}

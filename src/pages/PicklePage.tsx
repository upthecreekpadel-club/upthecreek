import { Link } from 'react-router-dom';
import { useProducts } from '../hooks/useProducts.js';
import { useRanges } from '../hooks/useRanges.js';
import { ProductGrid } from '../components/product/ProductGrid.js';
import { PageLoader } from '../components/ui/LoadingSpinner.js';
import { ErrorMessage } from '../components/ui/ErrorMessage.js';

export default function PicklePage() {
  const { products, loading: productsLoading, error: productsError } = useProducts('storefront');
  const { ranges, loading: rangesLoading, error: rangesError } = useRanges('storefront');
  const pickleRanges = ranges
    .filter((item) => item.storefrontPages.includes('pickle'))
    .slice()
    .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name));
  const rangeIds = new Set(pickleRanges.map((item) => item.id));
  const pickleballProducts = products.filter((product) => product.rangeId && rangeIds.has(product.rangeId));

  return (
    <div className="min-h-screen bg-cream text-navy-900">
      <header className="relative overflow-hidden border-b border-navy-900/10 bg-navy-900 text-white">
        <div className="absolute inset-0 opacity-35" aria-hidden>
          <div className="absolute -left-20 top-0 h-72 w-72 rounded-full bg-brand-400 blur-3xl" />
          <div className="absolute right-0 top-10 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-18">
          <div className="max-w-3xl space-y-5">
            <div className="flex items-center justify-between gap-5">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-white/50">Up the Creek</p>
                <h1 className="mt-2 text-4xl font-black tracking-tight text-white sm:text-5xl">
                  Pickleball shirts
                </h1>
              </div>
              <img
                src="/PCKL-black.png"
                alt="PCKL"
                className="w-20 flex-shrink-0 object-contain brightness-0 invert sm:w-28"
              />
            </div>
            <p className="max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
              Explore our pickleball ranges.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/#collection"
                className="inline-flex items-center justify-center rounded-full bg-white px-5 py-3 text-xs font-bold uppercase tracking-[0.24em] text-navy-900 transition-transform hover:scale-[1.02]"
              >
                Shop padel ranges
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        {productsLoading || rangesLoading ? (
          <PageLoader />
        ) : productsError ? (
          <ErrorMessage message={productsError} />
        ) : rangesError ? (
          <ErrorMessage message={rangesError} />
        ) : pickleRanges.length === 0 ? (
          <div className="rounded-2xl border border-navy-900/10 bg-white p-8 text-center">
            <h2 className="text-xl font-black text-navy-900">Pickleball range coming soon</h2>
            <p className="mt-2 text-sm text-navy-900/60">
              Assign one or more storefront ranges to the “pickle” page in Admin → Ranges to display them here.
            </p>
          </div>
        ) : (
          <div className="space-y-16">
            {pickleRanges.map((range) => {
              const rangeProducts = products.filter((product) => product.rangeId === range.id);
              return (
                <section key={range.id} aria-labelledby={`pickle-range-${range.id}`}>
                  <h2 id={`pickle-range-${range.id}`} className="mb-8 border-b border-navy-800/10 pb-4 text-2xl font-black tracking-tight text-navy-900 sm:text-3xl">
                    {range.name}
                  </h2>
                  <ProductGrid products={rangeProducts} />
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

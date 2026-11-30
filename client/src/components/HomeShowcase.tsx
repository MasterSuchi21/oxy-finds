import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { ProductsResponse } from '../lib/api';
import { CATALOG_LIST_URL, FACETS_URL, HOME_PICKS_URL } from '../lib/api';
import { prefetchApi, useApi } from '../lib/useApi';
import { useMeta } from '../context/MetaContext';
import { ShowcaseProductCard } from './ShowcaseProductCard';

export function HomeShowcase() {
  const { meta } = useMeta();
  const { data, loading } = useApi<ProductsResponse>(HOME_PICKS_URL, []);

  const promo = meta?.promoCode ?? 'OXYFINDS';
  const signupUrl = meta?.signupUrl ?? 'https://www.kakobuy.com/register';
  const items = data?.items ?? [];

  useEffect(() => {
    const id = window.setTimeout(() => {
      prefetchApi(CATALOG_LIST_URL);
      prefetchApi(FACETS_URL);
    }, 800);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <section className="showcase-shell animate-fade-up text-center">
      <div className="showcase-section-heading">
        <p className="eyebrow">The Oxy Finds edit</p>
        <h2 className="mt-2 font-display text-2xl font-bold uppercase tracking-wide text-frost sm:text-3xl">
          Level up your <span className="text-brand-gradient">rep game</span>
        </h2>
        <p className="mt-2 text-sm text-mist">A few standout finds from the catalog.</p>
      </div>

      <div className="showcase-frame relative mx-auto mt-6 max-w-5xl px-2 sm:px-4">
        <div className="showcase-inner flex gap-3 overflow-x-auto pb-2 pt-4 sm:gap-4 sm:justify-center sm:overflow-visible">
          {loading &&
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="showcase-card min-h-[320px] min-w-[200px] animate-pulse bg-raised/40" />
            ))}
          {!loading && items.length === 0 && (
            <p className="w-full py-12 text-sm text-mist">Picks are on the way — browse the full catalog.</p>
          )}
          {items.map((p, index) => (
            <ShowcaseProductCard key={p._id} product={p} priority={index < 2} />
          ))}
        </div>

        <div className="showcase-footer">
          <Link
            to="/spreadsheet"
            className="showcase-view-all no-underline"
            onMouseEnter={() => prefetchApi(CATALOG_LIST_URL)}
          >
            Explore all products <span aria-hidden>→</span>
          </Link>
        </div>
      </div>

      <div className="showcase-hero-wrap mx-auto max-w-6xl">
        <div className="showcase-hero">
          <div className="showcase-hero-content">
            <p className="showcase-kicker">
              <span className="showcase-kicker-dot" aria-hidden />
              Curated finds for your next rotation
            </p>
            <h1 className="showcase-title">
              Find your next <span className="text-brand-gradient">pick.</span>
            </h1>
            <p className="showcase-description">
              Discover standout pieces and shop them through Kakobuy.
            </p>
            <div className="showcase-promo">
              <span className="showcase-promo-label">Your Kakobuy code</span>
              <span className="showcase-promo-code">{promo}</span>
              <span className="showcase-promo-off">25$ OFF</span>
            </div>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link to="/spreadsheet" className="btn-primary btn-shine no-underline">
                Browse all products <span aria-hidden>→</span>
              </Link>
              <Link to="/how-to" className="btn-secondary no-underline">
                How to order
              </Link>
              <Link to="/how-to-use-kakobuy" className="btn-secondary no-underline">
                Video tutorial
              </Link>
            </div>
            <a
              href={signupUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="showcase-coupon mt-5 inline-flex no-underline"
            >
              Sign up for 525$ coupons <span aria-hidden>↗</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

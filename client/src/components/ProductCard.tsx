import { Link } from 'react-router-dom';
import type { Product } from '../lib/api';
import { formatPrice } from '../lib/api';
import { goHref, productHref } from '../lib/links';
import { ProductImage } from './ProductImage';

export function ProductCard({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  return (
    <article className="showcase-card group flex h-full flex-col">
      <Link to={productHref(product.slug)} className="block p-3">
        <div className="product-image-frame relative aspect-[4/5] overflow-hidden rounded-lg">
          <ProductImage src={product.image} alt={product.title} priority={priority} />
          {product.featured && (
            <span className="absolute right-2 top-2 rounded-md bg-brand-gradient px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-void">
              Featured
            </span>
          )}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-2 px-3 pb-3">
        <Link to={productHref(product.slug)} className="no-underline">
          <h3 className="line-clamp-2 text-sm font-medium leading-snug text-frost transition group-hover:text-brand">
            {product.title}
          </h3>
        </Link>
        <p className="text-base font-semibold tabular-nums text-brand">{formatPrice(product.price)}</p>
        <div className="mt-auto flex flex-col gap-1.5">
          <a
            href={goHref(product.slug)}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary w-full py-2 text-xs no-underline"
          >
            Buy on Kakobuy
          </a>
          <Link
            to={productHref(product.slug)}
            className="btn-secondary w-full py-2 text-center text-xs no-underline"
          >
            View details
          </Link>
        </div>
      </div>
    </article>
  );
}

export function ProductGridSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="showcase-card min-h-[320px] animate-pulse" aria-hidden>
          <div className="m-3 aspect-[4/5] rounded-lg bg-white/5" />
          <div className="mx-3 h-3 w-3/4 rounded bg-white/10" />
          <div className="mx-3 mt-3 h-8 rounded-md bg-white/10" />
          <div className="mx-3 mb-3 mt-2 h-8 rounded-md bg-white/5" />
        </div>
      ))}
    </div>
  );
}

import { Link } from 'react-router-dom';
import type { Product } from '../lib/api';
import { formatPrice } from '../lib/api';
import { goHref, productHref } from '../lib/links';
import { ProductImage } from './ProductImage';

export function ShowcaseProductCard({
  product,
  priority = false,
}: {
  product: Product;
  priority?: boolean;
}) {
  return (
    <article className="showcase-card group flex min-w-[200px] max-w-[220px] flex-1 flex-col sm:min-w-[220px]">
      <Link to={productHref(product.slug)} className="block p-3">
        <div className="product-image-frame relative aspect-[4/5] overflow-hidden rounded-lg">
          <ProductImage src={product.image} alt={product.title} priority={priority} />
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-2 px-3 pb-3">
        {product.brand && (
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand">{product.brand}</p>
        )}
        <p className="line-clamp-2 text-xs font-medium leading-snug text-frost">{product.title}</p>
        <p className="text-sm font-semibold tabular-nums text-brand">{formatPrice(product.price)}</p>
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

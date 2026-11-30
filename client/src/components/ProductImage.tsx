import { useEffect, useState } from 'react';
import { cardImageSrc } from '../lib/images';

export function ProductImage({
  src,
  alt,
  priority = false,
}: {
  src: string | null;
  alt: string;
  priority?: boolean;
}) {
  const thumb = cardImageSrc(src);
  const [current, setCurrent] = useState(thumb);
  const [hidden, setHidden] = useState(!thumb);

  useEffect(() => {
    setCurrent(thumb);
    setHidden(!thumb);
  }, [thumb]);

  if (!current || hidden) {
    return <div className="grid h-full place-items-center text-xs text-subtle">No image</div>;
  }

  return (
    <img
      src={current}
      alt={alt}
      referrerPolicy="no-referrer"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'low'}
      decoding="async"
      width={480}
      height={640}
      className="h-full w-full object-contain p-2 transition duration-300 group-hover:scale-[1.05]"
      onError={() => {
        if (src && current !== src) setCurrent(src);
        else setHidden(true);
      }}
    />
  );
}

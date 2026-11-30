import { useEffect, useRef, useState } from 'react';

async function responseError(res: Response): Promise<Error> {
  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    try {
      const body: unknown = await res.json();
      if (
        body !== null &&
        typeof body === 'object' &&
        'error' in body &&
        typeof body.error === 'string'
      ) {
        return new Error(body.error);
      }
    } catch {
      // Fall through to a concise status message for malformed error responses.
    }
  }

  if (res.status >= 500) {
    return new Error(
      `API service is temporarily unavailable (HTTP ${res.status}). Please try again shortly.`,
    );
  }

  return new Error(`Request failed (HTTP ${res.status} ${res.statusText}).`);
}

const memory = new Map<string, unknown>();
const inflight = new Map<string, Promise<void>>();

/** Warm a GET so the next screen can paint from memory instead of waiting on the network. */
export function prefetchApi(url: string): void {
  if (memory.has(url) || inflight.has(url)) return;
  const job = fetch(url)
    .then(async (res) => {
      if (!res.ok) return;
      memory.set(url, await res.json());
    })
    .catch(() => {})
    .finally(() => {
      inflight.delete(url);
    });
  inflight.set(url, job);
}

/**
 * Fetch hook that ties its lifetime to the requesting component.
 *
 * Cancels the in-flight request on unmount or when its deps change, so
 * outdated responses never win the race over the latest navigation.
 * A cached response paints immediately and is refreshed in the background.
 * Pass null to skip the request (used on the home page, which does not render the grid).
 */
export function useApi<T>(url: string | null, deps: unknown[] = []): {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
} {
  const cached = url ? (memory.get(url) as T | undefined) : undefined;
  const [data, setData] = useState<T | null>(cached ?? null);
  const [loading, setLoading] = useState(url !== null && cached === undefined);
  const [error, setError] = useState<string | null>(null);
  const generationRef = useRef(0);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!url) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    const generation = ++generationRef.current;
    const ctrl = new AbortController();
    let live = true;
    const hit = memory.get(url) as T | undefined;

    if (hit) {
      setData(hit);
      setLoading(false);
    } else {
      setData(null);
      setLoading(true);
    }
    setError(null);

    void (async () => {
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) {
          if (!live || generation !== generationRef.current) return;
          throw await responseError(res);
        }
        let json: T;
        try {
          json = (await res.json()) as T;
        } catch {
          throw new Error('API service returned an invalid response. Please try again.');
        }
        if (!live || generation !== generationRef.current) return;
        memory.set(url, json);
        setData(json);
        setError(null);
      } catch (err) {
        if (!live || generation !== generationRef.current) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (memory.has(url)) return;
        setError(
          err instanceof TypeError
            ? 'Unable to reach the API service. Check your connection and try again.'
            : err instanceof Error
              ? err.message
              : String(err),
        );
      } finally {
        if (live && generation === generationRef.current) setLoading(false);
      }
    })();

    return () => {
      live = false;
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, nonce, ...deps]);

  return { data, loading, error, reload: () => setNonce((n) => n + 1) };
}

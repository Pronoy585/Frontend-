import { useCallback, useEffect, useRef, useState } from 'react';
import api, { parseError } from '../api/client';

/** Fetches a single resource. `deps` re-triggers the request. */
export default function useFetch(url, params, { enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const seq = useRef(0);
  const key = JSON.stringify(params || {});

  const load = useCallback(async () => {
    if (!enabled || !url) return;
    const mine = ++seq.current;
    setLoading(true);
    try {
      const res = await api.get(url, { params: JSON.parse(key) });
      if (mine !== seq.current) return;
      setData(res.data.data);
      setMeta(res.data.meta || null);
      setError(null);
    } catch (e) {
      if (mine !== seq.current) return;
      setError(parseError(e).message);
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [url, key, enabled]);

  useEffect(() => { load(); }, [load]);
  return { data, meta, loading, error, reload: load, setData };
}

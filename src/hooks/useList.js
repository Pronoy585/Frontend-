import { useCallback, useEffect, useRef, useState } from 'react';
import api, { parseError } from '../api/client';
import { useToast } from '../context/ToastContext';

/**
 * Server-side paginated list with search/filter/sort state.
 * `filters` is a plain object; changing any value resets to page 1 and refetches.
 */
export default function useList(url, initial = {}, { limit = 10, enabled = true } = {}) {
  const toast = useToast();
  const [filters, setFilters] = useState(initial);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(limit);
  const [data, setData] = useState([]);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const seq = useRef(0);

  const params = useCallback(() => {
    const p = { page, limit: pageSize };
    Object.entries(filters).forEach(([k, v]) => { if (v !== '' && v !== undefined && v !== null && v !== 'all') p[k] = v; });
    return p;
  }, [filters, page, pageSize]);

  const load = useCallback(async () => {
    if (!enabled) return;
    const mine = ++seq.current;
    setLoading(true);
    try {
      const res = await api.get(url, { params: params() });
      if (mine !== seq.current) return; // a newer request superseded this one
      setData(res.data.data);
      setMeta(res.data.meta || { total: res.data.data.length, totalPages: 1 });
      setError(null);
    } catch (e) {
      if (mine !== seq.current) return;
      const err = parseError(e);
      setError(err.message);
      toast.error(err.message);
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [url, params, enabled, toast]);

  useEffect(() => { load(); }, [load]);

  const setFilter = useCallback((key, value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(1); }, []);
  const patchFilters = useCallback((patch) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); }, []);

  return { data, meta, loading, error, page, setPage, pageSize, setPageSize: (n) => { setPageSize(n); setPage(1); }, filters, setFilter, patchFilters, reload: load };
}

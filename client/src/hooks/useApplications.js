import { useCallback, useEffect, useRef, useState } from 'react';
import * as appsApi from '../api/applications';

/**
 * Fetch and cache the user's applications across pages (up to 2000).
 */
export function useApplications() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const cacheRef = useRef(null);

  const loadAll = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }
    setError('');
    try {
      const first = await appsApi.listApplications('limit=100&page=1&sort=updated&order=desc');
      let all = [...(first.items || [])];
      const totalPages = first.totalPages || 1;

      if (totalPages > 1) {
        const pagePromises = [];
        for (let p = 2; p <= totalPages; p += 1) {
          pagePromises.push(
            appsApi.listApplications(`limit=100&page=${p}&sort=updated&order=desc`)
          );
        }
        const rest = await Promise.all(pagePromises);
        for (const pageData of rest) {
          all = all.concat(pageData.items || []);
        }
      }

      cacheRef.current = all;
      setApplications(all);
    } catch (err) {
      setError(err?.message || 'Failed to load applications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const upsertLocal = useCallback((app) => {
    setApplications((prev) => {
      const idx = prev.findIndex((a) => a._id === app._id);
      if (idx === -1) return [app, ...prev];
      const copy = [...prev];
      copy[idx] = app;
      return copy;
    });
  }, []);

  const removeLocal = useCallback((id) => {
    setApplications((prev) => prev.filter((a) => a._id !== id));
  }, []);

  return {
    applications,
    setApplications,
    loading,
    error,
    refresh: loadAll,
    upsertLocal,
    removeLocal,
  };
}

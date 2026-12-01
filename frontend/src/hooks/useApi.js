import { useCallback, useEffect, useRef, useState } from "react";
import api, { errMsg } from "../api/client.js";

/**
 * GET helper for pages: { data, error, loading, reload }.
 * Re-fetches when `path` or `params` change; `refreshMs` adds silent polling.
 * Responses that arrive out of order are dropped.
 */
export default function useApi(path, params = {}, { refreshMs = 0 } = {}) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const latest = useRef(0);
  const key = `${path}?${JSON.stringify(params)}`;

  const load = useCallback(
    async (silent = false) => {
      const id = ++latest.current;
      if (!silent) setState((s) => ({ ...s, loading: true }));
      try {
        const { data } = await api.get(path, { params });
        if (id === latest.current)
          setState({ data, error: "", loading: false });
      } catch (e) {
        if (id === latest.current)
          setState((s) => ({ ...s, error: errMsg(e), loading: false }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  useEffect(() => {
    load();
    if (!refreshMs) return;
    const timer = setInterval(() => load(true), refreshMs);
    return () => clearInterval(timer);
  }, [load, refreshMs]);

  return { ...state, reload: () => load(true) };
}

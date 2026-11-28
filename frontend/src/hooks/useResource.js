import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";

export function useResource(url) {
  const [state, setState] = useState({
    url,
    version: 0,
    data: null,
    loading: Boolean(url),
    error: null,
  });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((value) => value + 1), []);
  useEffect(() => {
    if (!url) {
      setState({ url, version, data: null, loading: false, error: null });
      return;
    }
    const controller = new AbortController();
    setState({ url, version, data: null, loading: true, error: null });
    api(url, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted)
          setState({ url, version, data, loading: false, error: null });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setState({ url, version, data: null, loading: false, error });
      });
    return () => controller.abort();
  }, [url, version]);
  // Never expose a previous URL's data while the next effect is pending.
  const current = state.url === url && state.version === version;
  return {
    data: current ? state.data : null,
    loading: current ? state.loading : Boolean(url),
    error: current ? state.error : null,
    reload,
  };
}

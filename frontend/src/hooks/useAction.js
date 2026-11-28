import { useCallback, useRef, useState } from "react";

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const lock = useRef(false);
  const run = useCallback(async (action, success) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const result = await action();
      if (success) setMessage({ type: "success", text: success });
      return result;
    } catch (error) {
      setMessage({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "This action could not be completed.",
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }, []);
  return { busy, message, setMessage, run };
}

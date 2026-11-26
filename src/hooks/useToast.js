import { useCallback, useEffect, useRef, useState } from "react";

export function useToast() {
  const [message, setMessage] = useState("");
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const toast = useCallback((t) => {
    clearTimeout(timer.current);
    setMessage(t);
    timer.current = setTimeout(() => setMessage(""), 2200);
  }, []);
  return { message, toast };
}

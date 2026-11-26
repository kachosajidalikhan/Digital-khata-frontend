import { useEffect, useState } from "react";
import { today } from "../utils/formatting";

// Today's date that updates itself at midnight (so a dashboard left open overnight stays correct)
export function useToday() {
  const [day, setDay] = useState(today);
  useEffect(() => {
    const now = new Date();
    const ms = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1) - now;
    const id = setTimeout(() => setDay(today()), ms);
    return () => clearTimeout(id);
  }, [day]);
  return day;
}

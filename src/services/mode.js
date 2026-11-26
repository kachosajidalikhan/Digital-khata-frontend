// Controlled by .env: VITE_LOCAL_MODE=false switches to server sync (backend phase).
export const LOCAL_MODE = import.meta.env.VITE_LOCAL_MODE === "true";

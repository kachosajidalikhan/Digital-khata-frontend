import { useState } from "react";
import { Login } from "./pages/auth/Login";
import { LOCAL_MODE } from "./services/mode";
import { getSession } from "./services/sync/api";
import { Workspace } from "./Workspace";

const LOCAL_SESSION = { shopName: "", username: "local" };

export default function App() {
  console.log(import.meta.env.VITE_LOCAL_MODE, import.meta.env);
  
  const [session, setSession] = useState(() => (LOCAL_MODE ? LOCAL_SESSION : getSession()));
  // With a server the first screen is the login. After that the app opens and works offline too (session is remembered).
  if (!session) return <Login onDone={setSession} />;
  return <Workspace key={session.username} session={session} onSession={setSession} />;
}

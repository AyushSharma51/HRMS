import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "../../components/auth/AuthContext";
import "../../styles/module-pages.css";
import "./Logout.css";

export default function Logout() {
  const { signOut } = useAuth();
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    signOut().then(() => { if (active) setComplete(true); }).catch((requestError) => {
      if (active) { setError(requestError?.response?.data?.detail || "Could not contact the server to end the session. Your local session has been cleared."); setComplete(true); }
    });
    return () => { active = false; };
  }, [signOut]);
  if (complete) return <Navigate to="/login" replace state={{ message: error || "You have been signed out." }} />;
  return <section className="module-page"><section className="module-panel logout-panel"><LogOut size={22} /><h2>Signing you out…</h2><p>Please wait while we securely end your session.</p></section></section>;
}

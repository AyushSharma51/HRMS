import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../components/auth/AuthContext";

export default function Logout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;

    const performLogout = async () => {
      try {
        await logout();
      } finally {
        if (!cancelled) {
          navigate("/login", { replace: true });
        }
      }
    };

    performLogout();

    return () => {
      cancelled = true;
    };
  }, [logout, navigate]);

  return (
    <main className="auth-page">
      <p className="auth-loading">Signing you out...</p>
    </main>
  );
}

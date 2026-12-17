import { useState } from "react";

import Dashboard from "./pages/Dashboard/Dashboard";
import Login from "./pages/Login/Login";
import { clearToken, getToken } from "./api/auth";

export default function App() {
  // No token means the login screen; a token renders the dashboard.
  const [token, setToken] = useState(() => getToken());

  function handleLogout() {
    clearToken();
    setToken(null);
  }

  if (!token) {
    return <Login onLogin={setToken} />;
  }

  return <Dashboard onLogout={handleLogout} />;
}

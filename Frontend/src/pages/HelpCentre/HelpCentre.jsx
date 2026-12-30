
import { useAuth } from "../../components/auth/AuthContext";

import EmployeeHelpCentre from "./EmployeeHelpCentre";
import AdminHelpCentre from "./AdminHelpCentre";

export default function HelpCentre() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="page help-centre-page">
        <p>Loading Help Centre...</p>
      </main>
    );
  }

  const role = String(user?.role || "").toLowerCase();

  if (role === "admin" || role === "hr") {
    return <AdminHelpCentre />;
  }

  return <EmployeeHelpCentre />;
}

import { lazy, Suspense } from "react";
import { useAuth } from "../../components/auth/AuthContext";

const EmployeeHelpCentre = lazy(() => import("./EmployeeHelpCentre"));
const AdminHelpCentre = lazy(() => import("./AdminHelpCentre"));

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
  const Page = role === "admin" || role === "hr"
    ? AdminHelpCentre
    : EmployeeHelpCentre;

  return (
    <Suspense
      fallback={
        <main className="page help-centre-page">
          <p>Loading Help Centre...</p>
        </main>
      }
    >
      <Page />
    </Suspense>
  );
}

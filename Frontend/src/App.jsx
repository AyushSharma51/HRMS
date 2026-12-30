
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AuthProvider, useAuth } from "./components/auth/AuthContext";
import RootLayout from "./layouts/RootLayout";

import Login from "./pages/Login/Login";
import AuthenticatorSetup from "./pages/Auth/AuthenticatorSetup";

import Home from "./pages/Home/Home";
import Employees from "./pages/Employees/Employees";
import OrgChart from "./pages/Employees/OrgChart";
import EmployeeDocuments from "./pages/Employees/EmployeeDocuments";

import Users from "./pages/Users/Users";
import CreateUser from "./pages/Users/CreateUser";
import EditUser from "./pages/Users/EditUser";

import MyAttendance from "./pages/Attendance/MyAttendance";
import Attendance from "./pages/Attendance/Attendance";
import LeaveRequests from "./pages/Attendance/LeaveRequests";
import MyLeave from "./pages/Attendance/MyLeave";
import AttendanceCorrections from "./pages/Attendance/AttendanceCorrections";

import Calendar from "./pages/Calendar/Calendar";
import Payroll from "./pages/Payroll/Payroll";
import PayslipsPage from "./pages/Payslips/PayslipsPage";
import ProfilePage from "./pages/Profile/ProfilePage";
import Notices from "./pages/Notices/Notices";
import Settings from "./pages/Settings/Settings";
import HelpCentre from "./pages/HelpCentre/HelpCentre";
import Logout from "./pages/Logout/Logout";

function RequireAuth({ children }) {
  const { isAuthenticated, isLoading, requiresTotpSetup } = useAuth();

  if (isLoading) {
    return (
      <main className="sf-ui app-loading" role="status">
        Loading your workspace…
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requiresTotpSetup) {
    return <Navigate to="/setup-authenticator" replace />;
  }

  return children;
}

function RequireTotpSetup({ children }) {
  const { isAuthenticated, isLoading, requiresTotpSetup } = useAuth();

  if (isLoading) {
    return (
      <main className="sf-ui app-loading" role="status">
        Loading...
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!requiresTotpSetup) {
    return <Navigate to="/" replace />;
  }

  return children;
}

// Restrict User Management to Admin and HR.
function RequireRole({ allowedRoles, children }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="sf-ui app-loading" role="status">
        Loading...
      </main>
    );
  }

  const role = String(user?.role || "").toLowerCase();

  if (!allowedRoles.includes(role)) {
    return <Navigate to="/" replace />;
  }

  return children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Public authentication routes */}
      <Route path="/login" element={<Login />} />

      <Route
        path="/setup-authenticator"
        element={
          <RequireTotpSetup>
            <AuthenticatorSetup />
          </RequireTotpSetup>
        }
      />

      {/* Authenticated application */}
      <Route
        element={
          <RequireAuth>
            <RootLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Home />} />

        {/* Employees */}
        <Route path="employees" element={<Employees />} />
        <Route path="employees/org-chart" element={<OrgChart />} />
        <Route
          path="employees/documents"
          element={<EmployeeDocuments />}
        />

        {/* User Management */}
        <Route
          path="users"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <Users />
            </RequireRole>
          }
        />

        <Route
          path="users/create"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <CreateUser />
            </RequireRole>
          }
        />
        <Route
          path="users/:userId/edit"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <EditUser />
            </RequireRole>
          }
        />

        {/* Attendance */}
        <Route
          path="attendance/my-attendance"
          element={<MyAttendance />}
        />

        <Route
          path="attendance/my-leave"
          element={<MyLeave />}
        />

        <Route
          path="attendance"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <Attendance />
            </RequireRole>
          }
        />

        <Route
          path="attendance/leave-requests"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <LeaveRequests />
            </RequireRole>
          }
        />
        <Route
          path="attendance/corrections"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <AttendanceCorrections />
            </RequireRole>
          }
        />

        {/* Payroll */}
        <Route path="payroll" element={<Payroll />} />
        <Route path="payslips" element={<PayslipsPage />} />

        {/* Other pages */}
        <Route path="calendar" element={<Calendar />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="notices" element={<Notices />} />
        <Route path="help-centre" element={<HelpCentre />} />
        <Route path="settings" element={<Settings />} />
        <Route path="logout" element={<Logout />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

// The main App component that wraps the application with authentication and routing context.

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

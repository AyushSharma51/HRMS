
import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AuthProvider, useAuth } from "./components/auth/AuthContext";

const RootLayout = lazy(() => import("./layouts/RootLayout"));
const Login = lazy(() => import("./pages/Login/Login"));
const AuthenticatorSetup = lazy(() => import("./pages/Auth/AuthenticatorSetup"));
const Home = lazy(() => import("./pages/Home/Home"));
const Employees = lazy(() => import("./pages/Employees/Employees"));
const OrgChart = lazy(() => import("./pages/Employees/OrgChart"));
const EmployeeDocuments = lazy(() => import("./pages/Employees/EmployeeDocuments"));
const Users = lazy(() => import("./pages/Users/Users"));
const CreateUser = lazy(() => import("./pages/Users/CreateUser"));
const EditUser = lazy(() => import("./pages/Users/EditUser"));
const MyAttendance = lazy(() => import("./pages/Attendance/MyAttendance"));
const Attendance = lazy(() => import("./pages/Attendance/Attendance"));
const LeaveRequests = lazy(() => import("./pages/Attendance/LeaveRequests"));
const MyLeave = lazy(() => import("./pages/Attendance/MyLeave"));
const AttendanceCorrections = lazy(() => import("./pages/Attendance/AttendanceCorrections"));
const Calendar = lazy(() => import("./pages/Calendar/Calendar"));
const Payroll = lazy(() => import("./pages/Payroll/Payroll"));
const PayslipsPage = lazy(() => import("./pages/Payslips/PayslipsPage"));
const ProfilePage = lazy(() => import("./pages/Profile/ProfilePage"));
const Notices = lazy(() => import("./pages/Notices/Notices"));
const Settings = lazy(() => import("./pages/Settings/Settings"));
const HelpCentre = lazy(() => import("./pages/HelpCentre/HelpCentre"));
const Logout = lazy(() => import("./pages/Logout/Logout"));

function LazyPage({ component: Component, fullScreen = false }) {
  return (
    <Suspense
      fallback={
        <main
          className="sf-ui app-loading"
          role="status"
          style={fullScreen ? undefined : { minHeight: 220 }}
        >
          Loading your workspace…
        </main>
      }
    >
      <Component />
    </Suspense>
  );
}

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
      <Route path="/login" element={<LazyPage component={Login} fullScreen />} />

      <Route
        path="/setup-authenticator"
        element={
          <RequireTotpSetup>
            <LazyPage component={AuthenticatorSetup} fullScreen />
          </RequireTotpSetup>
        }
      />

      {/* Authenticated application */}
      <Route
        element={
          <RequireAuth>
            <LazyPage component={RootLayout} fullScreen />
          </RequireAuth>
        }
      >
        <Route index element={<LazyPage component={Home} />} />

        {/* Employees */}
        <Route path="employees" element={<LazyPage component={Employees} />} />
        <Route path="employees/org-chart" element={<LazyPage component={OrgChart} />} />
        <Route
          path="employees/documents"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <EmployeeDocuments />
            </RequireRole>
          }
        />

        {/* User Management */}
        <Route
          path="users"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <LazyPage component={Users} />
            </RequireRole>
          }
        />

        <Route
          path="users/create"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <LazyPage component={CreateUser} />
            </RequireRole>
          }
        />
        <Route
          path="users/:userId/edit"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <LazyPage component={EditUser} />
            </RequireRole>
          }
        />

        {/* Attendance */}
        <Route
          path="attendance/my-attendance"
          element={<LazyPage component={MyAttendance} />}
        />
        <Route
          path="attendance/my-leave"
          element={<LazyPage component={MyLeave} />}
        />
        <Route
          path="attendance"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <LazyPage component={Attendance} />
            </RequireRole>
          }
        />
        <Route
          path="attendance/leave-requests"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <LazyPage component={LeaveRequests} />
            </RequireRole>
          }
        />
        <Route
          path="attendance/corrections"
          element={
            <RequireRole allowedRoles={["admin", "hr"]}>
              <LazyPage component={AttendanceCorrections} />
            </RequireRole>
          }
        />

        {/* Payroll */}
        <Route path="payroll" element={<LazyPage component={Payroll} />} />
        <Route path="payslips" element={<LazyPage component={PayslipsPage} />} />

        {/* Other pages */}
        <Route path="calendar" element={<LazyPage component={Calendar} />} />
        <Route path="profile" element={<LazyPage component={ProfilePage} />} />
        <Route path="notices" element={<LazyPage component={Notices} />} />
        <Route path="help-centre" element={<LazyPage component={HelpCentre} />} />
        <Route path="settings" element={<LazyPage component={Settings} />} />
        <Route path="logout" element={<LazyPage component={Logout} />} />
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

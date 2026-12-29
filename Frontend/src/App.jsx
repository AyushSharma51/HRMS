
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AuthProvider, useAuth } from "./components/auth/AuthContext";
import RootLayout from "./layouts/RootLayout";

import Login from "./pages/Login/Login";
import Home from "./pages/Home/Home";

import Employees from "./pages/Employees/Employees";
import OrgChart from "./pages/Employees/OrgChart";
import EmployeeDocuments from "./pages/Employees/EmployeeDocuments";

import MyAttendance from "./pages/Attendance/MyAttendance";
import Attendance from "./pages/Attendance/Attendance";
import LeaveRequests from "./pages/Attendance/LeaveRequests";
import MyLeave from "./pages/Attendance/MyLeave";

import Calendar from "./pages/Calendar/Calendar";
import Payroll from "./pages/Payroll/Payroll";
import PayslipsPage from "./pages/Payslips/PayslipsPage";
import ProfilePage from "./pages/Profile/ProfilePage";
import Notices from "./pages/Notices/Notices";
import Settings from "./pages/Settings/Settings";
import HelpCentre from "./pages/HelpCentre/HelpCentre";
import Logout from "./pages/Logout/Logout";


function RequireAuth({ children }) {
  const { isAuthenticated, isLoading } = useAuth();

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

  return children;
}


// Protect pages according to the logged-in user's role.
function RequireRole({ allowedRoles, children }) {
  const { user } = useAuth();

  const currentRole = String(user?.role || "").toLowerCase();

  if (!allowedRoles.includes(currentRole)) {
    return <Navigate to="/" replace />;
  }

  return children;
}


const HR_ADMIN_ROLES = ["admin", "hr"];


function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <RequireAuth>
            <RootLayout />
          </RequireAuth>
        }
      >
        {/* Shared dashboard */}
        <Route index element={<Home />} />

        {/* Employee management: Admin and HR only */}
        <Route
          path="employees"
          element={
            <RequireRole allowedRoles={HR_ADMIN_ROLES}>
              <Employees />
            </RequireRole>
          }
        />

        <Route
          path="employees/org-chart"
          element={
            <RequireRole allowedRoles={HR_ADMIN_ROLES}>
              <OrgChart />
            </RequireRole>
          }
        />

        <Route
          path="employees/documents"
          element={
            <RequireRole allowedRoles={HR_ADMIN_ROLES}>
              <EmployeeDocuments />
            </RequireRole>
          }
        />

        {/* Attendance */}
        <Route
          path="attendance/my-attendance"
          element={<MyAttendance />}
        />

        {/* Employee leave application and history */}
        <Route
          path="attendance/my-leave"
          element={
            <RequireRole allowedRoles={["employee"]}>
              <MyLeave />
            </RequireRole>
          }
        />

        {/* HR/Admin attendance management */}
        <Route
          path="attendance"
          element={
            <RequireRole allowedRoles={HR_ADMIN_ROLES}>
              <Attendance />
            </RequireRole>
          }
        />

        {/* HR/Admin leave request management */}
        <Route
          path="attendance/leave-requests"
          element={
            <RequireRole allowedRoles={HR_ADMIN_ROLES}>
              <LeaveRequests />
            </RequireRole>
          }
        />

        {/* Shared pages */}
        <Route path="calendar" element={<Calendar />} />
        <Route path="notices" element={<Notices />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="help-centre" element={<HelpCentre />} />

        {/* Payroll management: Admin and HR only */}
        <Route
          path="payroll"
          element={
            <RequireRole allowedRoles={HR_ADMIN_ROLES}>
              <Payroll />
            </RequireRole>
          }
        />

        {/* Payslips: shared route */}
        <Route path="payslips" element={<PayslipsPage />} />

        <Route path="settings" element={<Settings />} />
        <Route path="logout" element={<Logout />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}


export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

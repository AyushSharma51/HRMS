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
  const hasToken = Boolean(window.localStorage.getItem("sofsure_hrms_token"));

  if (isLoading && !hasToken) {
    return (
      <main className="sf-ui app-loading" role="status">
        Loading your workspace…
      </main>
    );
  }
  if (!isLoading && !isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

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
        <Route index element={<Home />} />
        <Route path="employees" element={<Employees />} />
        <Route path="employees/org-chart" element={<OrgChart />} />
        <Route path="employees/documents" element={<EmployeeDocuments />} />
        <Route path="attendance/my-attendance" element={<MyAttendance />} />
        <Route path="attendance" element={<Attendance />} />
        <Route path="attendance/leave-requests" element={<LeaveRequests />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="payroll" element={<Payroll />} />
        <Route path="payslips" element={<PayslipsPage />} />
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

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
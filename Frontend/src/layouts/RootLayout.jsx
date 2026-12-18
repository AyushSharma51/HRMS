import { useEffect, useMemo, useState } from "react";
import { Outlet } from "react-router-dom";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import { useAuth } from "../components/auth/AuthContext";
import { INITIAL_EMPLOYEES } from "../data/employeesData";
import "./RootLayout.css";

export default function RootLayout() {
  const { user } = useAuth();
  const [theme, setTheme] = useState("light");
  const [employees, setEmployees] = useState(INITIAL_EMPLOYEES);
  const [currentRole, setCurrentRole] = useState("HR");
  const [holidays, setHolidays] = useState([]);
  const [loadingHolidays, setLoadingHolidays] = useState(true);
  const [holidayError, setHolidayError] = useState("");
  const activeUser = useMemo(() => {
    const demoUser = employees.find((employee) => employee.role === currentRole) || employees[0];
    const fullName = user?.full_name || user?.fullName || user?.name || demoUser.fullName;
    return { ...demoUser, fullName, id: user?.employee_id || user?.id || demoUser.id };
  }, [employees, currentRole, user]);

  useEffect(() => { document.documentElement.setAttribute("data-theme", theme); }, [theme]);
  useEffect(() => {
    let mounted = true;
    async function loadHolidays() {
      try {
        setLoadingHolidays(true); setHolidayError("");
        const states = ["Punjab", "Haryana", "Chandigarh"];
        const responses = await Promise.all([
          fetch("https://indian-festival-api.vercel.app/api/festivals"),
          ...states.map((state) => fetch(`https://indian-festival-api.vercel.app/api/festivals?state=${encodeURIComponent(state)}`)),
        ]);
        const failed = responses.find((response) => !response.ok);
        if (failed) throw new Error(`API error: ${failed.status}`);
        const results = await Promise.all(responses.map((response) => response.json()));
        const records = results.flatMap((result) => Array.isArray(result.data) ? result.data : []);
        const year = new Date().getFullYear();
        const unique = new Map();
        const verifiedPunjab2027 = [
          ["Birthday of Sri Guru Gobind Singh Ji", "2027-01-15"], ["Republic Day", "2027-01-26"], ["Birthday of Sri Guru Ravidas Ji", "2027-02-20"], ["Maha Shivaratri", "2027-03-06"], ["Idul Fitr", "2027-03-10"], ["Holi", "2027-03-23"], ["Shaheedi Diwas of Bhagat Singh, Sukhdev and Rajguru Ji", "2027-03-23"], ["Good Friday", "2027-03-26"], ["Birthday of Sri Guru Nabha Dass Ji", "2027-04-08"], ["Vaisakhi", "2027-04-14"], ["Birthday of Dr. B.R. Ambedkar", "2027-04-14"], ["Ram Navami", "2027-04-15"], ["Mahavir Jayanti", "2027-04-19"], ["May Day", "2027-05-01"], ["Birthday of Lord Parshuram Ji", "2027-05-08"], ["Id-ul-Zuha (Bakrid)", "2027-05-17"], ["Martyrdom Day of Sri Guru Arjun Dev Ji", "2027-06-08"], ["Kabir Jayanti", "2027-06-18"], ["Martyrdom Day of Shaheed Udham Singh Ji", "2027-07-31"], ["Independence Day", "2027-08-15"], ["Janam Ashtami", "2027-08-25"], ["Maharaja Agarsain Jayanti", "2027-09-30"], ["Birthday of Mahatma Gandhi Ji", "2027-10-02"], ["Dussehra", "2027-10-09"], ["Birthday of Maharishi Valmiki Ji", "2027-10-15"], ["Diwali", "2027-10-29"], ["Vishwakarma Day", "2027-10-30"], ["Birthday of Sri Guru Nanak Dev Ji", "2027-11-14"], ["Martyrdom Day of S. Kartar Singh Sarabha Ji", "2027-11-16"], ["Martyrdom Day of Sri Guru Teg Bahadur Ji", "2027-12-03"], ["Christmas Day", "2027-12-25"], ["Shaheedi Sabha, Shri Fatehgarh Sahib", "2027-12-28"],
        ].map(([name, date]) => ({ name, date, type: "Gazetted public holiday", states: ["Punjab"] }));
        verifiedPunjab2027.forEach((holiday) => unique.set(`${holiday.date}-${holiday.name}`, holiday));
        records.forEach((holiday) => {
          if (!holiday.name) return;
          const statesForHoliday = (holiday.states || []).map((state) => String(state).toLowerCase());
          const applicable = statesForHoliday.includes("all") || statesForHoliday.includes("all india") || statesForHoliday.some((state) => states.some((selected) => state.includes(selected.toLowerCase())));
          if (!applicable) return;
          [year, year + 1].forEach((targetYear) => {
            let date = holiday[`date_${targetYear}`];
            if (!date && holiday.fixed_date && holiday.month && holiday.day) date = `${targetYear}-${String(holiday.month).padStart(2, "0")}-${String(holiday.day).padStart(2, "0")}`;
            if (date) unique.set(`${date}-${holiday.name}`, { id: holiday.id, name: holiday.name, date, type: holiday.national_holiday ? "National holiday" : "Regional / Festival", states: holiday.states || [] });
          });
        });
        const now = new Date();
        const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        const upcoming = [...unique.values()].filter((holiday) => holiday.date >= today).sort((a, b) => a.date.localeCompare(b.date));
        if (!upcoming.length) throw new Error("No upcoming holidays found.");
        if (mounted) setHolidays(upcoming);
      } catch (error) { if (mounted) setHolidayError(error.message); }
      finally { if (mounted) setLoadingHolidays(false); }
    }
    loadHolidays();
    return () => { mounted = false; };
  }, []);

  return (
    <div className="app">
      <Sidebar />
      <div className="main">
        <Header activeUser={activeUser} currentRole={currentRole} onRoleChange={setCurrentRole} theme={theme} onThemeToggle={() => setTheme((value) => value === "dark" ? "light" : "dark")} />
        <div className="page-outlet"><Outlet context={{ employees, setEmployees, currentRole, activeUser, holidays, loadingHolidays, holidayError }} /></div>
      </div>
    </div>
  );
}

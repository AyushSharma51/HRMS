import { CalendarDays } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import HolidayCalendar from "../../components/calendar/HolidayCalendar";
import "../../styles/module-pages.css";
import "./Calendar.css";

export default function Calendar() {
 const { holidays, loadingHolidays, holidayError } = useOutletContext();
 const today = new Date().toLocaleDateString("en-CA");
 const upcoming = holidays.filter((holiday) => holiday.date >= today);
 return <section className="module-page"><div className="module-heading"><div><span className="eyebrow">PLAN &amp; PREPARE</span><h1>Holiday calendar</h1><p>View public and regional holidays and plan upcoming time off.</p></div><div className="module-heading-meta"><CalendarDays size={18} /><span>India · Regional holidays</span></div></div>{loadingHolidays ? <div className="module-state">Loading holidays...</div> : holidayError ? <div className="module-state error" role="status">{holidayError}</div> : <div className="calendar-page-grid"><section className="module-panel calendar-main-panel"><div className="panel-heading"><div><h2>Calendar</h2><p>Select a date to view its holiday details.</p></div><span className="panel-tag">{holidays.length} listed</span></div><HolidayCalendar holidays={holidays} /></section><section className="module-panel upcoming-page-panel"><div className="panel-heading"><div><h2>Upcoming holidays</h2><p>Dates to keep in mind.</p></div><span className="panel-tag">Next {Math.min(5, upcoming.length)}</span></div>{upcoming.length ? <ul className="page-holiday-list">{upcoming.slice(0,8).map((holiday) => { const [y,m,d] = holiday.date.split("-").map(Number); const date = new Date(y,m-1,d); return <li key={`${holiday.date}-${holiday.name}`}><div className="holiday-date-tile"><strong>{date.toLocaleDateString("en-IN",{day:"2-digit"})}</strong><span>{date.toLocaleDateString("en-IN",{month:"short"})}</span></div><div><b>{holiday.name}</b><small>{date.toLocaleDateString("en-IN",{weekday:"long",year:"numeric"})}</small></div></li>; })}</ul> : <p className="empty-copy">No upcoming holidays available.</p>}</section></div>}</section>;
}

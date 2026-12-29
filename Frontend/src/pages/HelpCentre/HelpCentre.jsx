
import { useState } from "react";
import {
  Plus,
  Search,
  Wallet,
  CalendarDays,
  Users,
  ShieldCheck,
  ClipboardList,
  Star,
  ChevronRight,
  CircleHelp,
} from "lucide-react";
import "./HelpCentre.css";

const categories = [
  { title: "Payroll & tax", icon: Wallet, color: "blue" },
  { title: "Leave & attendance", icon: CalendarDays, color: "green" },
  { title: "Getting started", icon: Users, color: "purple" },
  { title: "IT & access", icon: ShieldCheck, color: "orange" },
  { title: "Policies", icon: ClipboardList, color: "blue" },
  { title: "Benefits", icon: Star, color: "green" },
];

export default function HelpCentre() {
  const [search, setSearch] = useState("");
  const [ticketFilter, setTicketFilter] = useState("All");

  return (
    <main className="page help-centre-page">
      <div className="help-centre-heading">
        <div>
          <h1>Help Center</h1>
          <p>Home / Help Center</p>
        </div>

        <button className="raise-ticket-btn" type="button">
          <Plus size={17} />
          Raise ticket
        </button>
      </div>

      <section className="help-hero">
        <h2>How can we help?</h2>
        <p>Find answers about payslips, leave and your account.</p>

        <div className="help-search">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search help articles"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </section>

      <section className="help-categories">
        {categories.map((category) => {
          const Icon = category.icon;

          return (
            <button
              className="help-category-card"
              type="button"
              key={category.title}
            >
              <span className={`help-category-icon ${category.color}`}>
                <Icon size={19} />
              </span>

              <span>{category.title}</span>
              <ChevronRight size={19} />
            </button>
          );
        })}
      </section>

      <section className="support-tickets">
        <div className="support-tickets-header">
          <h3>Support tickets</h3>

          <div className="ticket-filters">
            {["All", "Open", "Resolved"].map((filter) => (
              <button
                type="button"
                key={filter}
                className={ticketFilter === filter ? "active" : ""}
                onClick={() => setTicketFilter(filter)}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>

        <div className="empty-tickets">
          <CircleHelp size={20} />
          <p>No tickets to show.</p>
        </div>
      </section>
    </main>
  );
}

import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { Briefcase, Eye, KeyRound, Phone, ShieldAlert, Wallet } from "lucide-react";

import { getDesignations, getEmployee, getEmployeePayroll, getMe } from "../../api/records";
import PayslipDialog from "../../components/Payslip/PayslipDialog";
import { Avatar, PageHead, Pill } from "../../components/UI/UI";
import { displayDate, formatINR, monthName } from "../../utils/format";
import { ICON } from "../../utils/icons";
import "./ProfilePage.css";

const RIBBONS = Array.from({ length: 24 }, (_, n) => `M0 ${190 + n * 3} Q280 ${160 - n * 9} 460 ${80 + n * 5} T850 ${-90 + n * 7}`);

const ROLE_LABEL = { admin_hr: "HR admin", admin: "Admin", manager: "Manager", employee: "Employee" };

function Section({ icon: Icon, tone = 0, title, children }) {
  return (
    <section className="card dossier">
      <h2>
        <span className={`symbol tone${tone}`}>
          <Icon {...ICON} size={18} />
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Fields({ rows }) {
  return (
    <dl>
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

// "My profile": the signed-in account (GET /api/auth/me) and, when the account
// is linked to an employee, that employee record and its payroll history.
export default function ProfilePage() {
  const navigate = useNavigate();
  const onHome = () => navigate("/");
  const [me, setMe] = useState(null);
  const [employee, setEmployee] = useState(null);
  const [manager, setManager] = useState(null);
  const [designation, setDesignation] = useState("");
  const [payroll, setPayroll] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        const account = await getMe();
        if (!alive) return;
        setMe(account);
        if (account.employee_id == null) return;

        const [emp, desigs, pay] = await Promise.all([
          getEmployee(account.employee_id),
          getDesignations(),
          getEmployeePayroll(account.employee_id),
        ]);
        if (!alive) return;
        setEmployee(emp);
        setDesignation(desigs.find((d) => d.id === emp.designation_id)?.title || "");
        setPayroll([...pay].sort((a, b) => b.year - a.year || b.month - a.month));

        if (emp.reporting_manager_id) {
          const boss = await getEmployee(emp.reporting_manager_id).catch(() => null);
          if (alive) setManager(boss);
        }
      } catch (e) {
        if (alive) setError(e.message);
      } finally {
        if (alive) setLoading(false);
      }
    }

    load();
    return () => {
      alive = false;
    };
  }, []);

  const heading = <PageHead title="My profile" crumb="My profile" onHome={onHome} />;

  if (loading) {
    return (
      <>
        {heading}
        <div className="card state">Loading your profile...</div>
      </>
    );
  }

  if (error) {
    return (
      <>
        {heading}
        <div className="card state error" role="status">
          {error}
        </div>
      </>
    );
  }

  const fullName = employee ? `${employee.first_name} ${employee.last_name}` : me.email;
  const location = employee ? [employee.city, employee.state].filter(Boolean).join(", ") : "";
  const address = employee ? [employee.address, employee.city, employee.state, employee.postal_code].filter(Boolean).join(", ") : "";

  return (
    <>
      {heading}

      <div className="identity">
        <svg className="ribbons" viewBox="0 0 800 160" preserveAspectRatio="none" aria-hidden="true">
          {RIBBONS.map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>
        <Avatar name={fullName} seed={employee?.id ?? me.id} className="avatar-xl" />
        <div className="bio">
          <div className="row wrap">
            <h2>{fullName}</h2>
            {employee && <Pill>{employee.employment_status}</Pill>}
          </div>
          <p>{[designation, employee?.employment_type].filter(Boolean).join("  ·  ") || ROLE_LABEL[me.role] || me.role}</p>
          <span>{[employee?.employee_code, location && `${location}, India`].filter(Boolean).join("  /  ") || me.email}</span>
        </div>
      </div>

      <div className="file-grid">
        <div className="stack">
          {employee ? (
            <>
              <Section icon={Briefcase} title="Employment details">
                <Fields
                  rows={[
                    ["Designation", designation],
                    ["Employment type", employee.employment_type],
                    ["Status", employee.employment_status],
                    ["Joining date", displayDate(employee.joining_date)],
                    ["Reporting manager", manager ? `${manager.first_name} ${manager.last_name}` : ""],
                    ["Employee code", employee.employee_code],
                  ]}
                />
              </Section>

              <Section icon={Phone} tone={1} title="Contact details">
                <Fields
                  rows={[
                    ["Work email", employee.email],
                    ["Phone", employee.phone],
                    ["Address", address],
                    ["Date of birth", displayDate(employee.date_of_birth)],
                  ]}
                />
              </Section>

              <Section icon={ShieldAlert} tone={3} title="Emergency contact">
                <Fields
                  rows={[
                    ["Contact name", employee.emergency_contact_name],
                    ["Phone number", employee.emergency_contact_phone],
                  ]}
                />
              </Section>
            </>
          ) : (
            <p className="note">This account is not linked to an employee record.</p>
          )}
        </div>

        <div className="stack">
          <Section icon={KeyRound} tone={2} title="Account">
            <Fields
              rows={[
                ["Sign-in email", me.email],
                ["Role", ROLE_LABEL[me.role] || me.role],
                ["Account status", me.is_active ? "Active" : "Inactive"],
              ]}
            />
          </Section>

          {employee && (
            <Section icon={Wallet} title="My payslips">
              {payroll.length ? (
                <div className="paper-list">
                  {payroll.map((r) => (
                    <div className="paper" key={r.id}>
                      <div>
                        <b>
                          {monthName(r.month)} {r.year}
                        </b>
                        <small>Net {formatINR(r.net_salary)}</small>
                      </div>
                      <button type="button" className="btn-link" onClick={() => setOpen(r)}>
                        <Eye {...ICON} size={16} /> View
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty">No payslips yet.</p>
              )}
            </Section>
          )}
        </div>
      </div>

      {open && <PayslipDialog record={open} employee={employee} designation={designation} onClose={() => setOpen(null)} />}
    </>
  );
}

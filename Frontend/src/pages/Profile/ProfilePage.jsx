import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  Briefcase,
  Eye,
  KeyRound,
  Phone,
  ShieldAlert,
  Wallet,
} from "lucide-react";

import { useAuth } from "../../components/auth/AuthContext";
import {
  getDesignations,
  getEmployee,
  getEmployeePayroll,
} from "../../api/records";
import PayslipDialog from "../../components/Payslip/PayslipDialog";
import { Avatar, PageHead, Pill } from "../../components/UI/UI";
import {
  displayDate,
  formatINR,
  monthName,
} from "../../utils/format";
import { ICON } from "../../utils/icons";
import "./ProfilePage.css";

const RIBBONS = Array.from(
  { length: 24 },
  (_, n) =>
    `M0 ${190 + n * 3} Q280 ${160 - n * 9} 460 ${80 + n * 5} T850 ${-90 + n * 7}`
);

const ROLE_LABEL = {
  admin_hr: "HR admin",
  admin: "Admin",
  manager: "Manager",
  employee: "Employee",
};

// In-memory cache shared across ProfilePage mounts.
const profileCache = new Map();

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

export default function ProfilePage() {
  const navigate = useNavigate();
  const onHome = () => navigate("/");

  // Reuse the authenticated account already loaded by AuthContext.
  const { user: me } = useAuth();

  const [employee, setEmployee] = useState(null);
  const [manager, setManager] = useState(null);
  const [designation, setDesignation] = useState("");
  const [payroll, setPayroll] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let alive = true;

    async function loadProfile() {
      setError("");

      if (!me) {
        setError("Unable to load your account details. Please log in again.");
        setLoading(false);
        return;
      }

      if (me.employee_id == null) {
        setEmployee(null);
        setManager(null);
        setDesignation("");
        setPayroll([]);
        setLoading(false);
        return;
      }

      // Each authenticated employee gets a separate cache entry.
      const cacheKey = `${me.id}:${me.employee_id}`;

      // Return immediately when profile data is already cached.
      const cachedProfile = profileCache.get(cacheKey);

      if (cachedProfile) {
        setEmployee(cachedProfile.employee);
        setManager(cachedProfile.manager);
        setDesignation(cachedProfile.designation);
        setPayroll(cachedProfile.payroll);
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        // Fetch independent resources concurrently.
        const [emp, designations, payslips] = await Promise.all([
          getEmployee(me.employee_id),
          getDesignations(),
          getEmployeePayroll(me.employee_id),
        ]);

        if (!alive) return;

        const designationTitle =
          designations.find(
            (item) => item.id === emp.designation_id
          )?.title || "";

        // Fetch reporting manager only when one is assigned.
        let reportingManager = null;

        if (emp.reporting_manager_id) {
          reportingManager = await getEmployee(
            emp.reporting_manager_id
          ).catch(() => null);
        }

        if (!alive) return;

        const sortedPayroll = [...payslips].sort(
          (a, b) => b.year - a.year || b.month - a.month
        );

        const profileData = {
          employee: emp,
          manager: reportingManager,
          designation: designationTitle,
          payroll: sortedPayroll,
        };

        // Cache the completed profile for subsequent visits.
        profileCache.set(cacheKey, profileData);

        setEmployee(emp);
        setManager(reportingManager);
        setDesignation(designationTitle);
        setPayroll(sortedPayroll);
      } catch (err) {
        if (alive) {
          setError(
            err?.response?.data?.detail ||
              err.message ||
              "Unable to load your profile."
          );
        }
      } finally {
        if (alive) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      alive = false;
    };
  }, [me]);

  const heading = (
    <PageHead
      title="My profile"
      crumb="My profile"
      onHome={onHome}
    />
  );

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

  const fullName = employee
    ? `${employee.first_name} ${employee.last_name}`
    : me.email;

  const location = employee
    ? [employee.city, employee.state].filter(Boolean).join(", ")
    : "";

  const address = employee
    ? [
        employee.address,
        employee.city,
        employee.state,
        employee.postal_code,
      ]
        .filter(Boolean)
        .join(", ")
    : "";

  return (
    <>
      {heading}

      <div className="identity">
        <svg
          className="ribbons"
          viewBox="0 0 800 160"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {RIBBONS.map((d) => (
            <path key={d} d={d} />
          ))}
        </svg>

        <Avatar
          name={fullName}
          seed={employee?.id ?? me.id}
          className="avatar-xl"
        />

        <div className="bio">
          <div className="row wrap">
            <h2>{fullName}</h2>
            {employee && <Pill>{employee.employment_status}</Pill>}
          </div>

          <p>
            {[designation, employee?.employment_type]
              .filter(Boolean)
              .join("  ·  ") ||
              ROLE_LABEL[me.role] ||
              me.role}
          </p>

          <span>
            {[
              employee?.employee_code,
              location && `${location}, India`,
            ]
              .filter(Boolean)
              .join("  /  ") || me.email}
          </span>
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
                    [
                      "Reporting manager",
                      manager
                        ? `${manager.first_name} ${manager.last_name}`
                        : "",
                    ],
                    ["Employee code", employee.employee_code],
                  ]}
                />
              </Section>

              <Section
                icon={Phone}
                tone={1}
                title="Contact details"
              >
                <Fields
                  rows={[
                    ["Work email", employee.email],
                    ["Phone", employee.phone],
                    ["Address", address],
                    ["Date of birth", displayDate(employee.date_of_birth)],
                  ]}
                />
              </Section>

              <Section
                icon={ShieldAlert}
                tone={3}
                title="Emergency contact"
              >
                <Fields
                  rows={[
                    ["Contact name", employee.emergency_contact_name],
                    ["Phone number", employee.emergency_contact_phone],
                  ]}
                />
              </Section>
            </>
          ) : (
            <p className="note">
              This account is not linked to an employee record.
            </p>
          )}
        </div>

        <div className="stack">
          <Section icon={KeyRound} tone={2} title="Account">
            <Fields
              rows={[
                ["Sign-in email", me.email],
                ["Role", ROLE_LABEL[me.role] || me.role],
                [
                  "Account status",
                  me.is_active ? "Active" : "Inactive",
                ],
              ]}
            />
          </Section>

          {employee && (
            <Section icon={Wallet} title="My payslips">
              {payroll.length ? (
                <div className="paper-list">
                  {payroll.map((record) => (
                    <div className="paper" key={record.id}>
                      <div>
                        <b>
                          {monthName(record.month)} {record.year}
                        </b>
                        <small>
                          Net {formatINR(record.total_net_payable)}
                        </small>
                      </div>

                      <button
                        type="button"
                        className="btn-link"
                        onClick={() => setOpen(record)}
                      >
                        <Eye {...ICON} size={16} />
                        View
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

      {open && (
        <PayslipDialog
          record={open}
          employee={employee}
          designation={designation}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

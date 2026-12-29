
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Briefcase,
  Download,
  KeyRound,
  Phone,
  ShieldAlert,
  Wallet,
} from "lucide-react";

import { useAuth } from "../../components/auth/AuthContext";
import { employeeApi } from "../../api/modules/employee.api";
import { designationApi } from "../../api/modules/designation.api";
import { payrollApi } from "../../api/modules/payroll.api";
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
  hr: "HR",
  employee: "Employee",
};

function toList(payload, key) {
  if (Array.isArray(payload)) return payload;
  if (key && Array.isArray(payload?.[key])) return payload[key];
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

function toEmployee(payload) {
  return payload?.employee ?? payload;
}

// Extract the photo URL from the API response.
function getPhotoUrl(payload) {
  if (typeof payload === "string") {
    return payload;
  }

  return (
    payload?.photo_url ||
    payload?.profile_photo_url ||
    payload?.signed_url ||
    payload?.url ||
    payload?.photo?.url ||
    payload?.data?.photo_url ||
    payload?.data?.url ||
    ""
  );
}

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
  const { user: me } = useAuth();

  const employeeId = me?.employee_id;

  const [photoFailed, setPhotoFailed] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [payslipError, setPayslipError] = useState("");

  // Employee profile
  const employeeQuery = useQuery({
    queryKey: ["employees", "detail", employeeId],
    queryFn: () => employeeApi.getEmployee(employeeId),
    select: toEmployee,
    enabled: Boolean(employeeId),
    staleTime: 5 * 60 * 1000,
  });

  const employee = employeeQuery.data ?? null;

  // Employee profile photo
  const employeePhotoQuery = useQuery({
    queryKey: ["employees", "photo", employeeId],
    queryFn: () => employeeApi.getEmployeePhoto(employeeId),
    enabled: Boolean(employeeId),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const photoUrl = getPhotoUrl(employeePhotoQuery.data);

  // Reset image error if the photo URL changes.
  useEffect(() => {
    setPhotoFailed(false);
  }, [photoUrl]);

  // Reporting manager
  const canViewManager = ["admin", "hr"].includes(
    String(me?.role || "").toLowerCase()
  );

  const managerId = canViewManager
    ? employee?.reporting_manager_id
    : null;

  const managerQuery = useQuery({
    queryKey: ["employees", "detail", managerId],
    queryFn: () => employeeApi.getEmployee(managerId),
    select: toEmployee,
    enabled: Boolean(managerId),
    staleTime: 5 * 60 * 1000,
  });

  const manager = managerQuery.data ?? null;

  // Designations
  const designationsQuery = useQuery({
    queryKey: ["designations", 1],
    queryFn: async () => {
      const response = await designationApi.getDesignations(1);
      return toList(response, "designations");
    },
    enabled: Boolean(employeeId),
    staleTime: 15 * 60 * 1000,
  });

  const designations = designationsQuery.data ?? [];

  const designation =
    designations.find(
      (item) =>
        String(item.id) === String(employee?.designation_id)
    )?.title || "";

  // Payslips
  const payrollQuery = useQuery({
    queryKey: ["payroll", "employee", employeeId],
    queryFn: async () => {
      const response = await payrollApi.getEmployeePayroll(employeeId);

      return toList(response, "payslips")
        .slice()
        .sort(
          (a, b) =>
            Number(b.year) - Number(a.year) ||
            Number(b.month) - Number(a.month)
        );
    },
    enabled: Boolean(employeeId),
    staleTime: 2 * 60 * 1000,
  });

  const payroll = payrollQuery.data ?? [];

  // Download original payslip PDF from backend.
  const handleDownloadPayslip = async (record) => {
    try {
      setDownloadingId(record.id);
      setPayslipError("");

      const blob = await payrollApi.downloadMyPayslip(
        record.year,
        record.month
      );

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = `Payslip-${record.year}-${String(
        record.month
      ).padStart(2, "0")}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Payslip download failed:", error);

      setPayslipError(
        error?.message ||
          "Unable to download payslip. Please try again."
      );
    } finally {
      setDownloadingId(null);
    }
  };

  // Wait for required profile data.
  // Photo loading is intentionally excluded.
  const loading =
    Boolean(employeeId) &&
    (
      employeeQuery.isLoading ||
      designationsQuery.isLoading ||
      payrollQuery.isLoading ||
      (Boolean(managerId) && managerQuery.isLoading)
    );

  const error =
    employeeQuery.error ||
    designationsQuery.error ||
    payrollQuery.error ||
    managerQuery.error;

  const fullName = employee
    ? `${employee.first_name || ""} ${employee.last_name || ""}`.trim()
    : me?.full_name ||
      me?.name ||
      [me?.first_name, me?.last_name].filter(Boolean).join(" ") ||
      me?.email ||
      "My profile";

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

  const heading = (
    <PageHead
      title="My profile"
      crumb="My profile"
      onHome={() => navigate("/")}
    />
  );

  if (!me) {
    return (
      <>
        {heading}
        <div className="card state error" role="status">
          Unable to load your account details. Please log in again.
        </div>
      </>
    );
  }

  if (loading) {
    return (
      <>
        {heading}
        <div className="card state" role="status">
          Loading your profile...
        </div>
      </>
    );
  }

  if (error) {
    return (
      <>
        {heading}
        <div className="card state error" role="status">
          {error.message || "Unable to load your profile."}
        </div>
      </>
    );
  }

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

        {photoUrl && !photoFailed ? (
          <img
            src={photoUrl}
            alt={`${fullName}'s profile`}
            className="avatar-xl profile-photo"
            onError={() => setPhotoFailed(true)}
            style={{
              width: "104px",
              height: "104px",
              borderRadius: "50%",
              objectFit: "cover",
              flexShrink: 0,
            }}
          />
        ) : (
          <Avatar
            name={fullName}
            seed={employee?.id ?? me.id}
            className="avatar-xl"
          />
        )}

        <div className="bio">
          <div className="row wrap">
            <h2>{fullName}</h2>
            {employee && (
              <Pill>{employee.employment_status}</Pill>
            )}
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
                        ? `${manager.first_name || ""} ${manager.last_name || ""}`.trim()
                        : "",
                    ],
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
                        onClick={() => handleDownloadPayslip(record)}
                        disabled={downloadingId === record.id}
                      >
                        <Download {...ICON} size={16} />
                        {downloadingId === record.id
                          ? "Downloading..."
                          : "Download"}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="empty">No payslips yet.</p>
              )}

              {payslipError && (
                <p className="error" role="alert">
                  {payslipError}
                </p>
              )}
            </Section>
          )}
        </div>
      </div>
    </>
  );
}

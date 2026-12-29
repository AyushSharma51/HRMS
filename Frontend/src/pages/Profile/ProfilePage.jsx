
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Briefcase,
  Camera,
  Download,
  KeyRound,
  Phone,
  ShieldAlert,
  Wallet,
  X,
  Trash2,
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

function getPhotoUrl(payload) {
  if (typeof payload === "string") return payload;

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
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);

  const { user: me } = useAuth();
  const employeeId = me?.employee_id;

  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [photoSaving, setPhotoSaving] = useState(false);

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

  useEffect(() => {
    setPhotoFailed(false);
  }, [photoUrl]);

  // Release temporary preview URLs.
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Open profile photo popup.
  const openPhotoModal = () => {
    setPhotoError("");
    setSelectedPhoto(null);
    setPreviewUrl("");
    setPhotoModalOpen(true);
  };

  // Close popup and clear temporary selection.
  const closePhotoModal = () => {
    setPhotoModalOpen(false);
    setSelectedPhoto(null);
    setPreviewUrl("");
    setPhotoError("");
  };

  // Select and validate an image.
  const handlePhotoSelect = (event) => {
    const file = event.target.files?.[0];

    // Allow selecting the same file again later.
    event.target.value = "";

    if (!file) return;

    setPhotoError("");

    if (!file.type.startsWith("image/")) {
      setPhotoError("Please select a valid image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Image size must not exceed 5 MB.");
      return;
    }

    setSelectedPhoto(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  // Upload the selected profile photo.
  const handleUploadPhoto = async () => {
    if (!selectedPhoto || !employeeId) return;

    try {
      setPhotoSaving(true);
      setPhotoError("");

      await employeeApi.uploadEmployeePhoto(
        employeeId,
        selectedPhoto
      );

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["employees", "photo", employeeId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["employees", "detail", employeeId],
        }),
      ]);

      closePhotoModal();
    } catch (error) {
      console.error("Profile photo upload failed:", error);

      setPhotoError(
        error?.response?.data?.detail ||
          error?.message ||
          "Unable to upload profile photo. Please try again."
      );
    } finally {
      setPhotoSaving(false);
    }
  };

  // Delete the current profile photo.
  const handleDeletePhoto = async () => {
    if (!employeeId || !photoUrl) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete your profile photo?"
    );

    if (!confirmed) return;

    try {
      setPhotoSaving(true);
      setPhotoError("");

      await employeeApi.deleteEmployeePhoto(employeeId);

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["employees", "photo", employeeId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["employees", "detail", employeeId],
        }),
      ]);

      closePhotoModal();
    } catch (error) {
      console.error("Profile photo deletion failed:", error);

      setPhotoError(
        error?.response?.data?.detail ||
          error?.message ||
          "Unable to delete profile photo. Please try again."
      );
    } finally {
      setPhotoSaving(false);
    }
  };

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

  // Download original payslip PDF.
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

      {/* Profile identity */}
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

        {/* Profile photo and camera button */}
        <div className="profile-photo-wrapper">
          {photoUrl && !photoFailed ? (
            <img
              src={photoUrl}
              alt={`${fullName}'s profile`}
              className="avatar-xl profile-photo"
              onError={() => setPhotoFailed(true)}
            />
          ) : (
            <Avatar
              name={fullName}
              seed={employee?.id ?? me.id}
              className="avatar-xl"
            />
          )}

          <button
            type="button"
            className="profile-photo-camera"
            onClick={openPhotoModal}
            title="Change profile photo"
            aria-label="Change profile photo"
          >
            <Camera size={18} />
          </button>
        </div>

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

      {/* Profile photo modal */}
      {photoModalOpen && (
        <div
          className="profile-photo-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closePhotoModal();
            }
          }}
        >
          <div
            className="profile-photo-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-photo-title"
          >
            <div className="profile-photo-modal-header">
              <div>
                <h2 id="profile-photo-title">Profile photo</h2>
                <p>View or update your profile picture.</p>
              </div>

              <button
                type="button"
                className="profile-photo-close"
                onClick={closePhotoModal}
                aria-label="Close"
                disabled={photoSaving}
              >
                <X size={20} />
              </button>
            </div>

            <div className="profile-photo-preview">
              {previewUrl ? (
                <img src={previewUrl} alt="Selected profile preview" />
              ) : photoUrl && !photoFailed ? (
                <img src={photoUrl} alt={`${fullName}'s profile`} />
              ) : (
                <Avatar
                  name={fullName}
                  seed={employee?.id ?? me.id}
                />
              )}
            </div>

            <h3 className="profile-photo-name">{fullName}</h3>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handlePhotoSelect}
            />

            <div className="profile-photo-actions">
              <button
                type="button"
                className="profile-photo-change"
                onClick={() => fileInputRef.current?.click()}
                disabled={photoSaving}
              >
                <Camera size={17} />
                {selectedPhoto ? "Choose Another Photo" : "Change Photo"}
              </button>

              {photoUrl && !selectedPhoto && (
                <button
                  type="button"
                  className="profile-photo-delete"
                  onClick={handleDeletePhoto}
                  disabled={photoSaving}
                >
                  <Trash2 size={16} />
                  Delete Photo
                </button>
              )}
            </div>

            {selectedPhoto && (
              <button
                type="button"
                className="profile-photo-save"
                onClick={handleUploadPhoto}
                disabled={photoSaving}
              >
                {photoSaving ? "Uploading..." : "Save Photo"}
              </button>
            )}

            {photoSaving && (
              <p className="profile-photo-status">
                Please wait...
              </p>
            )}

            {photoError && (
              <p className="profile-photo-error" role="alert">
                {photoError}
              </p>
            )}

            <p className="profile-photo-hint">
              JPG, PNG or other image formats · Maximum 5 MB
            </p>
          </div>
        </div>
      )}

      {/* Profile details */}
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

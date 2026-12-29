
import { useEffect, useRef, useState } from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Briefcase,
  Camera,
  Eye,
  KeyRound,
  Phone,
  ShieldAlert,
  Wallet,
  Trash2,
  X,
  Upload,
} from "lucide-react";

import { useAuth } from "../../components/auth/AuthContext";
import { employeeApi } from "../../api/modules/employee.api";
import { designationApi } from "../../api/modules/designation.api";
import { payrollApi } from "../../api/modules/payroll.api";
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

  const [open, setOpen] = useState(null);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [previewPhoto, setPreviewPhoto] = useState("");
  const [photoMessage, setPhotoMessage] = useState("");
  const [photoError, setPhotoError] = useState("");

  // Clean up temporary preview URLs.
  useEffect(() => {
    return () => {
      if (previewPhoto) {
        URL.revokeObjectURL(previewPhoto);
      }
    };
  }, [previewPhoto]);

  // Close the photo popup with Escape.
  useEffect(() => {
    if (!photoModalOpen) return;

    function handleEscape(event) {
      if (event.key === "Escape") {
        closePhotoModal();
      }
    }

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [photoModalOpen]);

  // Employee profile.
  const employeeQuery = useQuery({
    queryKey: ["employees", "detail", employeeId],
    queryFn: () => employeeApi.getEmployee(employeeId),
    select: toEmployee,
    enabled: Boolean(employeeId),
    staleTime: 5 * 60 * 1000,
  });

  const employee = employeeQuery.data ?? null;

  // Employee profile photo.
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

  // Upload profile photo.
  const uploadPhotoMutation = useMutation({
    mutationFn: (file) =>
      employeeApi.uploadEmployeePhoto(employeeId, file),

    onSuccess: async () => {
      setSelectedPhoto(null);
      setPreviewPhoto("");
      setPhotoFailed(false);
      setPhotoError("");
      setPhotoMessage("Profile photo updated successfully.");
      setPhotoModalOpen(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await queryClient.invalidateQueries({
        queryKey: ["employees", "photo", employeeId],
      });
    },

    onError: (error) => {
      setPhotoError(
        error.message || "Unable to upload your profile photo."
      );
    },
  });

  // Delete profile photo.
  const deletePhotoMutation = useMutation({
    mutationFn: () =>
      employeeApi.deleteEmployeePhoto(employeeId),

    onSuccess: async () => {
      setSelectedPhoto(null);
      setPreviewPhoto("");
      setPhotoFailed(false);
      setPhotoError("");
      setPhotoMessage("Profile photo deleted successfully.");
      setPhotoModalOpen(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      await queryClient.invalidateQueries({
        queryKey: ["employees", "photo", employeeId],
      });
    },

    onError: (error) => {
      setPhotoError(
        error.message || "Unable to delete your profile photo."
      );
    },
  });

  function closePhotoModal() {
    if (
      uploadPhotoMutation.isPending ||
      deletePhotoMutation.isPending
    ) {
      return;
    }

    if (previewPhoto) {
      URL.revokeObjectURL(previewPhoto);
    }

    setSelectedPhoto(null);
    setPreviewPhoto("");
    setPhotoError("");
    setPhotoModalOpen(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handlePhotoSelection(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setPhotoMessage("");
    setPhotoError("");

    if (!file.type.startsWith("image/")) {
      setPhotoError("Please select a valid image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Image size must not exceed 5 MB.");
      event.target.value = "";
      return;
    }

    if (previewPhoto) {
      URL.revokeObjectURL(previewPhoto);
    }

    setSelectedPhoto(file);
    setPreviewPhoto(URL.createObjectURL(file));
  }

  function cancelPhotoSelection() {
    if (previewPhoto) {
      URL.revokeObjectURL(previewPhoto);
    }

    setSelectedPhoto(null);
    setPreviewPhoto("");
    setPhotoError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleUploadPhoto() {
    if (!selectedPhoto || uploadPhotoMutation.isPending) return;

    setPhotoMessage("");
    setPhotoError("");

    uploadPhotoMutation.mutate(selectedPhoto);
  }

  function handleDeletePhoto() {
    if (!photoUrl || deletePhotoMutation.isPending) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete your profile photo?"
    );

    if (!confirmed) return;

    setPhotoMessage("");
    setPhotoError("");

    deletePhotoMutation.mutate();
  }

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

  // Designations.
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

  // Payslips.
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

  const displayedPhoto = previewPhoto || photoUrl;
  const hasPhoto = Boolean(photoUrl && !photoFailed);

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

        <div className="profile-photo-area">
          <button
            type="button"
            className="profile-photo-trigger"
            onClick={() => {
              setPhotoError("");
              setPhotoModalOpen(true);
            }}
            aria-label="View and manage profile photo"
            title="View profile photo"
          >
            {hasPhoto ? (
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

            {employeeId && (
              <span className="profile-camera-badge">
                <Camera size={17} />
              </span>
            )}
          </button>

          {employeeId && (
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSelection}
              hidden
            />
          )}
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

          {photoMessage && (
            <p className="profile-photo-message" role="status">
              {photoMessage}
            </p>
          )}
        </div>
      </div>

      {/* Profile photo popup */}
      {photoModalOpen && employeeId && (
        <div
          className="profile-photo-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closePhotoModal();
            }
          }}
        >
          <section
            className="profile-photo-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-photo-modal-title"
          >
            <div className="profile-photo-modal-header">
              <div>
                <h2 id="profile-photo-modal-title">
                  Profile photo
                </h2>
                <p>View or update your profile picture.</p>
              </div>

              <button
                type="button"
                className="profile-photo-close"
                onClick={closePhotoModal}
                aria-label="Close"
                disabled={
                  uploadPhotoMutation.isPending ||
                  deletePhotoMutation.isPending
                }
              >
                <X size={20} />
              </button>
            </div>

            <div className="profile-photo-modal-preview">
              {previewPhoto ? (
                <img
                  src={previewPhoto}
                  alt="Selected profile preview"
                  className="profile-photo-large"
                />
              ) : hasPhoto ? (
                <img
                  src={photoUrl}
                  alt={`${fullName}'s profile`}
                  className="profile-photo-large"
                />
              ) : (
                <Avatar
                  name={fullName}
                  seed={employee?.id ?? me.id}
                  className="profile-photo-large-avatar"
                />
              )}
            </div>

            <p className="profile-photo-name">{fullName}</p>

            {photoError && (
              <p className="profile-photo-modal-error" role="alert">
                {photoError}
              </p>
            )}

            <div className="profile-photo-modal-actions">
              {previewPhoto ? (
                <>
                  <button
                    type="button"
                    className="profile-modal-primary"
                    onClick={handleUploadPhoto}
                    disabled={uploadPhotoMutation.isPending}
                  >
                    <Upload size={16} />
                    {uploadPhotoMutation.isPending
                      ? "Saving..."
                      : "Save Photo"}
                  </button>

                  <button
                    type="button"
                    className="profile-modal-secondary"
                    onClick={cancelPhotoSelection}
                    disabled={uploadPhotoMutation.isPending}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className="profile-modal-primary"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={
                      uploadPhotoMutation.isPending ||
                      deletePhotoMutation.isPending
                    }
                  >
                    <Camera size={16} />
                    {hasPhoto ? "Change Photo" : "Add Photo"}
                  </button>

                  {hasPhoto && (
                    <button
                      type="button"
                      className="profile-modal-danger"
                      onClick={handleDeletePhoto}
                      disabled={
                        uploadPhotoMutation.isPending ||
                        deletePhotoMutation.isPending
                      }
                    >
                      <Trash2 size={16} />
                      {deletePhotoMutation.isPending
                        ? "Deleting..."
                        : "Delete Photo"}
                    </button>
                  )}
                </>
              )}
            </div>

            <p className="profile-photo-hint">
              JPG, PNG or other image formats · Maximum 5 MB
            </p>
          </section>
        </div>
      )}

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

      {open && employee && (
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

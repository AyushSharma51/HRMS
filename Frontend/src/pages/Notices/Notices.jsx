import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../components/auth/AuthContext";
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Megaphone,
  Pencil,
  Pin,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  createNotice,
  deleteNotice,
  getEmployees,
  getNotices,
  updateNotice,
} from "../../api/notices";
import { PageHead } from "../../components/UI/UI";
import { ICON } from "../../utils/icons";
import "./Notices.css";
 
// Starting values for a new notice
const EMPTY = {
  title: "",
  body: "",
  category: "general",
  attachment_url: "",
  audience_type: "all",
  employee_id: "",
  scheduled_at: "",
  is_important: false,
  is_pinned: false,
};
 
const CATEGORY_TONE = { general: "info", policy: "off", event: "ok", urgent: "bad" };
 
const toArray = (value, ...keys) => {
  if (Array.isArray(value)) return value;
  for (const key of keys) {
    if (Array.isArray(value?.[key])) return value[key];
  }
  if (Array.isArray(value?.items)) return value.items;
  if (Array.isArray(value?.data)) return value.data;
  return [];
};
 
// Convert a backend timestamp into the local format <input type="datetime-local"> expects
function toInputDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}
 
export default function NoticesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdminOrHR =
    user?.role === "admin" || user?.role === "hr";
  const onHome = () => navigate("/");
  const [notices, setNotices] = useState([]);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    page_size: 10,
    total_pages: 0,
    has_next: false,
    has_previous: false,
  });
  const [employees, setEmployees] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null); // null means the form is closed
  const [editingId, setEditingId] = useState(null); // null means we are creating
  const [saving, setSaving] = useState(false);
 
  // Server-side filters, sorting, and pagination state
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [audienceType, setAudienceType] = useState("all");
  const [isImportant, setIsImportant] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [sortBy, setSortBy] = useState("created_at");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
 
  // Reload the list from the backend
  const load = useCallback(async () => {
    try {
      const data = await getNotices({
        page,
        page_size: pageSize,
        search,
        category,
        audience_type: audienceType,
        is_important: isImportant ? true : undefined,
        is_pinned: isPinned ? true : undefined,
        sort_by: sortBy,
        sort_order: sortOrder,
      });
      setNotices(toArray(data, "notices"));
      setPagination({
        total: data?.total ?? 0,
        page: data?.page ?? page,
        page_size: data?.page_size ?? pageSize,
        total_pages: data?.total_pages ?? 0,
        has_next: Boolean(data?.has_next),
        has_previous: Boolean(data?.has_previous),
      });
    } catch (e) {
      setError(e.message);
    }
  }, [audienceType, category, isImportant, isPinned, page, pageSize, search, sortBy, sortOrder]);
 
  // Fetch notices when query state changes, and employees once on mount
  useEffect(() => {
    load();
  }, [load]);
 
 useEffect(() => {
  if (!isAdminOrHR) return;
 
  getEmployees()
    .then((data) => setEmployees(toArray(data, "employees")))
    .catch((e) => setError(e.message));
}, [isAdminOrHR]);
 
  // Update one field of the form
  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
 
  function openCreate() {
    setError("");
    setEditingId(null);
    setForm(EMPTY);
  }
 
  function openEdit(n) {
    setError("");
    setEditingId(n.id);
    setForm({
      title: n.title,
      body: n.body,
      category: n.category,
      attachment_url: n.attachment_url || "",
      audience_type: n.audience_type,
      employee_id: n.employee_id || "",
      scheduled_at: toInputDate(n.scheduled_at),
      is_important: n.is_important,
      is_pinned: n.is_pinned,
    });
  }
 
  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError("");
 
    // Shape the form values the way the API expects
    const data = {
      ...form,
      attachment_url: form.attachment_url || null,
      employee_id: form.audience_type === "individual" ? Number(form.employee_id) : null,
      scheduled_at: form.scheduled_at ? new Date(form.scheduled_at).toISOString() : null,
    };
 
    try {
      if (editingId === null) await createNotice(data);
      else await updateNotice(editingId, data);
      setForm(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }
 
  async function remove(n) {
    if (!window.confirm(`Delete "${n.title}"?`)) return;
    setError("");
    try {
      await deleteNotice(n.id);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }
 
  return (
    <>
      <PageHead
        title="Notices"
        crumb="Notices"
        onHome={onHome}
        actions={
          isAdminOrHR && !form && (
            <button type="button" className="btn-primary" onClick={openCreate}>
              <Plus {...ICON} size={17} /> New notice
            </button>
          )
        }
      />
 
      {error && (
        <p className="alert error" role="alert">
          {error}
        </p>
      )}
 
      {form ? (
        // Create / edit form
        <form className="card notice-form" onSubmit={save}>
          <div className="card-head">
            <h2>{editingId === null ? "New notice" : "Edit notice"}</h2>
          </div>
 
          <div className="form-grid">
            <label className="full">
              Title
              <input required minLength={2} maxLength={200} value={form.title}
                onChange={(e) => set("title", e.target.value)} />
            </label>
 
            <label className="full">
              Message
              <textarea required rows={5} value={form.body}
                onChange={(e) => set("body", e.target.value)} />
            </label>
 
            <label>
              Category
              <select value={form.category} onChange={(e) => set("category", e.target.value)}>
                <option value="general">General</option>
                <option value="policy">Policy</option>
                <option value="event">Event</option>
                <option value="urgent">Urgent</option>
              </select>
            </label>
 
            <label>
              Audience
              <select value={form.audience_type}
                onChange={(e) => set("audience_type", e.target.value)}>
                <option value="all">All employees</option>
                <option value="individual">One employee</option>
              </select>
            </label>
 
            {form.audience_type === "individual" && (
              <label className="full">
                Employee
                <select required value={form.employee_id}
                  onChange={(e) => set("employee_id", e.target.value)}>
                  <option value="">Select an employee</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.first_name} {emp.last_name} ({emp.employee_code})
                    </option>
                  ))}
                </select>
              </label>
            )}
 
            <label>
              Attachment link (optional)
              <input maxLength={500} value={form.attachment_url}
                onChange={(e) => set("attachment_url", e.target.value)} />
            </label>
 
            <label>
              Schedule for (leave empty to publish now)
              <input type="datetime-local" value={form.scheduled_at}
                onChange={(e) => set("scheduled_at", e.target.value)} />
            </label>
 
            <label className="check">
              <input type="checkbox" checked={form.is_important}
                onChange={(e) => set("is_important", e.target.checked)} />
              Mark as important
            </label>
 
            <label className="check">
              <input type="checkbox" checked={form.is_pinned}
                onChange={(e) => set("is_pinned", e.target.checked)} />
              Pin to top
            </label>
          </div>
 
          <div className="modal-foot">
            <button type="button" className="btn" onClick={() => setForm(null)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? "Saving..." : editingId === null ? "Create notice" : "Save changes"}
            </button>
          </div>
        </form>
      ) : (
        <>
          <div className="card toolbar">
            <div className="search-field">
              <Search {...ICON} size={16} />
              <input
                type="search"
                aria-label="Search notices"
                placeholder="Search title or message"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
 
            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All categories</option>
              <option value="general">General</option>
              <option value="policy">Policy</option>
              <option value="event">Event</option>
              <option value="urgent">Urgent</option>
            </select>
 
            <select
              aria-label="Filter by audience"
              value={audienceType}
              onChange={(e) => {
                setAudienceType(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All audiences</option>
              <option value="individual">One employee</option>
            </select>
 
            <label className="check">
              <input
                type="checkbox"
                checked={isImportant}
                onChange={(e) => {
                  setIsImportant(e.target.checked);
                  setPage(1);
                }}
              />
              Important
            </label>
 
            <label className="check">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => {
                  setIsPinned(e.target.checked);
                  setPage(1);
                }}
              />
              Pinned
            </label>
 
            <select
              aria-label="Sort by"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
            >
              <option value="created_at">Sort: Created date</option>
              <option value="scheduled_at">Sort: Scheduled date</option>
              <option value="title">Sort: Title</option>
              <option value="is_important">Sort: Importance</option>
              <option value="is_pinned">Sort: Pinned</option>
            </select>
 
            <select
              aria-label="Sort order"
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value);
                setPage(1);
              }}
            >
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
 
            <select
              aria-label="Items per page"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={5}>5 / page</option>
              <option value={10}>10 / page</option>
              <option value={20}>20 / page</option>
              <option value={50}>50 / page</option>
            </select>
          </div>
 
          {notices.length === 0 ? (
            <div className="card empty-card">
              <span className="symbol">
                <Megaphone {...ICON} />
              </span>
              <p>No notices yet.</p>
            </div>
          ) : (
            <>
              <ul className="notice-list">
                {notices.map((n) => {
                  const scheduled = n.scheduled_at && new Date(n.scheduled_at) > new Date();
                  return (
                    <li key={n.id} className={`card notice${n.is_pinned ? " pinned" : ""}`}>
                      <div className="notice-top">
                        <div className="notice-tags">
                          <span className={`pill ${CATEGORY_TONE[n.category] || "info"}`}>{n.category}</span>
                          {n.is_pinned && (
                            <span className="pill info">
                              <Pin {...ICON} size={12} /> Pinned
                            </span>
                          )}
                          {n.is_important && <span className="pill bad">Important</span>}
                          {n.audience_type === "individual" && <span className="pill off">One employee</span>}
                          {scheduled && (
                            <span className="pill warn">
                              Scheduled for {new Date(n.scheduled_at).toLocaleString("en-IN")}
                            </span>
                          )}
                        </div>
                        {isAdminOrHR && (
                          <div className="notice-actions">
                            <button type="button" className="icon-btn" aria-label={`Edit ${n.title}`} onClick={() => openEdit(n)}>
                              <Pencil {...ICON} size={17} />
                            </button>
                            <button type="button" className="icon-btn danger" aria-label={`Delete ${n.title}`} onClick={() => remove(n)}>
                              <Trash2 {...ICON} size={17} />
                            </button>
                          </div>
                          )}
                      </div>
                      <h2>{n.title}</h2>
                      <p>{n.body}</p>
                      {/* Only render web links, so unsafe schemes like javascript: are ignored */}
                      {/^https?:\/\//i.test(n.attachment_url || "") && (
                        <a className="btn-link" href={n.attachment_url} target="_blank" rel="noreferrer">
                          View attachment <ExternalLink {...ICON} size={15} />
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
 
              <div className="card between wrap" style={{ marginTop: 12 }}>
                <small>
                  Page {pagination.page} of {Math.max(1, pagination.total_pages)} ({pagination.total} total)
                </small>
                <div className="row">
                  <button
                    type="button"
                    className="btn"
                    disabled={!pagination.has_previous}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft {...ICON} size={16} /> Prev
                  </button>
                  <button
                    type="button"
                    className="btn"
                    disabled={!pagination.has_next}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next <ChevronRight {...ICON} size={16} />
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
 
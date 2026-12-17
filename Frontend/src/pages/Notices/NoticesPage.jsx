import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  createNotice,
  deleteNotice,
  getEmployees,
  getNotices,
  updateNotice,
} from "../../api/notices";
import "./NoticesPage.css";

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

// Convert a backend timestamp into the local format <input type="datetime-local"> expects
function toInputDate(value) {
  if (!value) return "";
  const d = new Date(value);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export default function NoticesPage() {
  const [notices, setNotices] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null); // null means the form is closed
  const [editingId, setEditingId] = useState(null); // null means we are creating
  const [saving, setSaving] = useState(false);

  // Reload the list from the backend
  async function load() {
    try {
      setNotices(await getNotices());
    } catch (e) {
      setError(e.message);
    }
  }

  // Fetch notices and employees when the page opens
  useEffect(() => {
    getNotices().then(setNotices).catch((e) => setError(e.message));
    getEmployees().then(setEmployees).catch((e) => setError(e.message));
  }, []);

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
    <section className="np">
      <div className="np-head">
        <h2>Notices</h2>
        {!form && (
          <button type="button" className="np-primary" onClick={openCreate}>
            <Plus size={16} /> New notice
          </button>
        )}
      </div>

      {error && <p className="np-error" role="alert">{error}</p>}

      {form ? (
        // Create / edit form
        <form className="np-form" onSubmit={save}>
          <label>
            Title
            <input required minLength={2} maxLength={200} value={form.title}
              onChange={(e) => set("title", e.target.value)} />
          </label>

          <label>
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
            <label>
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

          <label className="np-check">
            <input type="checkbox" checked={form.is_important}
              onChange={(e) => set("is_important", e.target.checked)} />
            Mark as important
          </label>

          <label className="np-check">
            <input type="checkbox" checked={form.is_pinned}
              onChange={(e) => set("is_pinned", e.target.checked)} />
            Pin to top
          </label>

          <div className="np-actions">
            <button type="submit" className="np-primary" disabled={saving}>
              {saving ? "Saving..." : editingId === null ? "Create notice" : "Save changes"}
            </button>
            <button type="button" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      ) : notices.length === 0 ? (
        <p className="np-muted">No notices yet.</p>
      ) : (
        // List of existing notices
        <ul className="np-list">
          {notices.map((n) => (
            <li key={n.id}>
              <div className="np-content">
                <b>{n.title}</b>
                <small>
                  {n.category}
                  {n.is_pinned && " · pinned"}
                  {n.is_important && " · important"}
                  {n.audience_type === "individual" && " · one employee"}
                  {n.scheduled_at && new Date(n.scheduled_at) > new Date() &&
                    ` · scheduled for ${new Date(n.scheduled_at).toLocaleString("en-IN")}`}
                </small>
                <p>{n.body}</p>
                {/* Only render web links, so unsafe schemes like javascript: are ignored */}
                {/^https?:\/\//i.test(n.attachment_url || "") && (
                  <a href={n.attachment_url} target="_blank" rel="noreferrer">View attachment</a>
                )}
              </div>
              <button type="button" aria-label={`Edit ${n.title}`} onClick={() => openEdit(n)}>
                <Pencil size={16} />
              </button>
              <button type="button" aria-label={`Delete ${n.title}`} onClick={() => remove(n)}>
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
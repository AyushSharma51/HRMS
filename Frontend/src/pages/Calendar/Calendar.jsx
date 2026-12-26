
import { useState } from "react";
import { useNavigate, useOutletContext } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { holidayApi } from "../../api/modules/holiday.api";
import HolidayCalendar from "../../components/calendar/HolidayCalendar";
import { Modal } from "../../components/UI/UI";

const EMPTY_HOLIDAY = {
  holiday_date: new Date().toISOString().slice(0, 10),
  name: "",
  description: "",
  is_optional: false,
};

export default function Calendar() {
  const {
    holidays,
    loadingHolidays,
    holidayError,
    currentRole,
  } = useOutletContext();

  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [notice, setNotice] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_HOLIDAY);

  const normalizedRole = String(currentRole || "").toLowerCase();
  const canManageHolidays =
    normalizedRole === "admin" || normalizedRole === "hr";

  const createHolidayMutation = useMutation({
    mutationFn: (payload) => holidayApi.createHoliday(payload),

    onSuccess: async (created) => {
      const entry = {
        id: created.id,
        name: created.name,
        date: created.holiday_date,
        type: created.is_optional
          ? "Optional holiday"
          : created.description || "Company holiday",
        is_optional: Boolean(created.is_optional),
        description: created.description || "",
        fromApi: true,
      };

      queryClient.setQueryData(["holidays"], (current = []) => {
        const updated = current.filter(
          (holiday) => holiday.id !== entry.id
        );

        return [...updated, entry].sort((a, b) =>
          String(a.date).localeCompare(String(b.date))
        );
      });

      setNotice({
        type: "ok",
        text: `Added holiday "${entry.name}" on ${entry.date}.`,
      });

      setModalOpen(false);
      setForm(EMPTY_HOLIDAY);

      await queryClient.invalidateQueries({
        queryKey: ["holidays"],
      });
    },
  });

  async function handleSaveHoliday(e) {
    e.preventDefault();

    if (
      !canManageHolidays ||
      !form.name.trim() ||
      !form.holiday_date ||
      createHolidayMutation.isPending
    ) {
      return;
    }

    setNotice(null);

    try {
      await createHolidayMutation.mutateAsync({
        holiday_date: form.holiday_date,
        name: form.name.trim(),
        description: form.description.trim() || null,
        is_optional: form.is_optional,
      });
    } catch (err) {
      setNotice({
        type: "warn",
        text: err?.message || "Could not save holiday.",
      });
    }
  }

  return (
    <>
      {notice && (
        <div
          className={`alert ${notice.type === "warn" ? "warn" : ""}`}
          role="status"
        >
          <span>{notice.text}</span>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setNotice(null)}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      <HolidayCalendar
        holidays={holidays}
        loadingHolidays={loadingHolidays}
        holidayError={holidayError}
        canManageHolidays={canManageHolidays}
        onAddHoliday={() => {
          setForm(EMPTY_HOLIDAY);
          setNotice(null);
          setModalOpen(true);
        }}
        onHome={() => navigate("/")}
      />

      {canManageHolidays && modalOpen && (
        <Modal
          title="Add holiday"
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={handleSaveHoliday}>
            <div className="form-grid">
              <label>
                Date *
                <input
                  type="date"
                  required
                  value={form.holiday_date}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      holiday_date: e.target.value,
                    }))
                  }
                />
              </label>

              <label>
                Holiday name *
                <input
                  required
                  minLength={2}
                  maxLength={150}
                  placeholder="e.g. Republic Day"
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      name: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="full">
                Description
                <input
                  maxLength={500}
                  placeholder="Optional note or category"
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                />
              </label>

              <label className="check full">
                <input
                  type="checkbox"
                  checked={form.is_optional}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      is_optional: e.target.checked,
                    }))
                  }
                />
                Optional / restricted holiday
              </label>
            </div>

            <div className="modal-foot">
              <button
                type="button"
                className="btn"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="btn-primary"
                disabled={createHolidayMutation.isPending}
              >
                {createHolidayMutation.isPending
                  ? "Saving..."
                  : "Save holiday"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

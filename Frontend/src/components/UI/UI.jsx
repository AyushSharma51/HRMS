
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, X } from "lucide-react";

import { initials, longDate, statusTone, toneFor } from "../../utils/format";
import { ICON } from "../../utils/icons";

// Page title row with optional breadcrumb and right-side actions.
export function PageHead({ title, crumb, onHome, actions }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {crumb && (
          <div className="crumb">
            <button type="button" onClick={onHome}>
              Home
            </button>{" "}
            / {crumb}
          </div>
        )}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function DateLabel() {
  return (
    <span className="date-label">
      <CalendarDays {...ICON} size={16} />
      {longDate()}
    </span>
  );
}

export function Avatar({ name, seed, className = "" }) {
  return (
    <span
      className={`avatar tone${toneFor(seed ?? name)} ${className}`.trim()}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function Person({ name, detail, seed, photo }) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [photo]);

  const hasPhoto = Boolean(photo) && !imageFailed;

  return (
    <div className="person">
      {hasPhoto ? (
        <img
          src={photo}
          alt={`${name || "Employee"} profile`}
          className={`avatar tone${toneFor(seed ?? name)}`}
          style={{ objectFit: "cover" }}
          onError={() => setImageFailed(true)}
        />
      ) : (
        <Avatar name={name} seed={seed} />
      )}

      <div>
        <b>{name}</b>
        {detail && <small>{detail}</small>}
      </div>
    </div>
  );
}

export function Pill({ children, tone }) {
  return (
    <span className={`pill ${tone || statusTone(children)}`}>{children}</span>
  );
}

// Clickable metric tile (renders a plain card when no onClick is given).
export function Metric({ label, value, note, icon: Icon, tone = 0, onClick }) {
  const body = (
    <>
      {Icon && (
        <span className={`symbol tone${tone}`}>
          <Icon {...ICON} size={21} />
        </span>
      )}
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        {note && <small>{note}</small>}
      </div>
    </>
  );

  return onClick ? (
    <button type="button" className="card metric" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="card metric">{body}</div>
  );
}

// Keyboard-accessible horizontal scroll wrapper for wide tables.
export function TableScroll({ label = "Data table", children }) {
  return (
    <div className="table-scroll" tabIndex={0} aria-label={label}>
      {children}
    </div>
  );
}

// Accessible modal: Escape and backdrop click close it, focus is managed on open/close.

// Accessible modal with stable focus management.
export function Modal({ title, onClose, wide, children }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);

  // Always keep the latest close callback without restarting the effect.
  onCloseRef.current = onClose;

  useEffect(() => {
    const previouslyFocused = document.activeElement;

    dialogRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        onCloseRef.current?.();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);

      // Restore focus only when the modal actually closes.
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, []);

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCloseRef.current?.();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`modal${wide ? " wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>

          <button
            type="button"
            className="icon-btn no-print"
            aria-label="Close"
            onClick={() => onCloseRef.current?.()}
          >
            <X {...ICON} />
          </button>
        </div>

        {children}
      </div>
    </div>,
    document.body
  );
}


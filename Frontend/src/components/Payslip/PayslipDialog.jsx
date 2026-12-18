import { Printer } from "lucide-react";

import { Modal } from "../UI/UI";
import { displayDate, formatINR, monthName } from "../../utils/format";
import { ICON } from "../../utils/icons";
import "./PayslipDialog.css";

// Payslip built only from a real payroll record (GET /api/payroll/...)
// plus the employee and designation records it references.
export default function PayslipDialog({ record, employee, designation, onClose }) {
  const period = `${monthName(record.month)} ${record.year}`;
  const basic = Number(record.basic_salary);
  const gross = record.gross_salary === null || record.gross_salary === undefined ? null : Number(record.gross_salary);
  const pf = Number(record.pf || 0);
  const esi = Number(record.esi || 0);
  const name = employee ? `${employee.first_name} ${employee.last_name}` : `Employee #${record.employee_id}`;

  const info = [
    ["Employee", name],
    ["Employee code", employee?.employee_code || "—"],
    ["Designation", designation || "—"],
    ["Pay period", period],
    ["Employment type", employee?.employment_type || "—"],
    ["Joining date", displayDate(employee?.joining_date) || "—"],
  ];

  return (
    <Modal wide title={`Payslip · ${period}`} onClose={onClose}>
      <article className="pay-sheet">
        <div className="between wrap">
          <h2 className="pay-brand">Sofsure</h2>
          <span className="pill ok">Generated</span>
        </div>

        <dl>
          {info.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <div className="pay-cols">
          <section>
            <h3>Earnings</h3>
            <div className="rule">
              <span>Basic salary</span>
              <b>{formatINR(basic)}</b>
            </div>
            {gross !== null && (
              <div className="rule">
                <span>Allowances</span>
                <b>{formatINR(gross - basic)}</b>
              </div>
            )}
            <div className="rule total">
              <span>Gross pay</span>
              <b>{formatINR(gross)}</b>
            </div>
          </section>
          <section>
            <h3>Deductions</h3>
            <div className="rule">
              <span>Provident fund</span>
              <b>{formatINR(pf)}</b>
            </div>
            <div className="rule">
              <span>ESI</span>
              <b>{formatINR(esi)}</b>
            </div>
            <div className="rule total">
              <span>Total deductions</span>
              <b>{formatINR(pf + esi)}</b>
            </div>
          </section>
        </div>

        <div className="take-home">
          <strong>Net pay (INR)</strong>
          <strong>{formatINR(record.net_salary)}</strong>
        </div>
        <small>Payroll record #{record.id}</small>
      </article>

      <div className="modal-foot no-print">
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
        <button type="button" className="btn-primary" onClick={() => window.print()}>
          <Printer {...ICON} size={17} /> Print / Save PDF
        </button>
      </div>
    </Modal>
  );
}

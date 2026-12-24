import { Printer } from "lucide-react";

import { Modal } from "../UI/UI";
import { displayDate, formatINR, monthName } from "../../utils/format";
import { ICON } from "../../utils/icons";
import "./PayslipDialog.css";

// Payslip backed by GET /api/payroll/ (redesigned PayrollResponse / EmployeePayrollResponse).
export default function PayslipDialog({ record, employee, designation, onClose }) {
  const period = `${monthName(record.month)} ${record.year}`;
  const name =
    record.employee_name ||
    (employee ? `${employee.first_name} ${employee.last_name || ""}`.trim() : `Employee #${record.employee_id ?? "—"}`);

  const info = [
    ["Employee", name],
    ["Employee code", record.employee_code || employee?.employee_code || "—"],
    ["Designation", record.designation || designation || "—"],
    ["Grade / Level", record.grade_level || employee?.grade_level || "—"],
    ["Location", record.location || "—"],
    ["Pay period", period],
    ["Pay date", displayDate(record.pay_date) || "—"],
    ["Paid days / LOP", `${record.paid_days ?? "—"} / ${record.lop_days ?? 0}`],
  ];

  const earnings = [
    ["Basic", record.basic],
    ["House rent allowance", record.house_rent_allowance],
    ["Special allowance", record.special_allowance],
  ];

  const deductions = [
    ["Income tax (TDS)", record.income_tax],
    ["Provident fund", record.provident_fund],
    ["Employee ESI", record.employee_esi],
    ["Professional tax", record.professional_tax],
    ["Other deductions", record.other_deductions],
  ];

  return (
    <Modal wide title={`Payslip · ${period}`} onClose={onClose}>
      <article className="pay-sheet">
        <div className="between wrap">
          <div>
            <h2 className="pay-brand">{record.company_name || "Sofsure"}</h2>
            {record.company_address && <small>{record.company_address}</small>}
          </div>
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
            {earnings.map(([label, value]) => (
              <div className="rule" key={label}>
                <span>{label}</span>
                <b>{formatINR(value)}</b>
              </div>
            ))}
            <div className="rule total">
              <span>Gross earnings</span>
              <b>{formatINR(record.gross_earnings)}</b>
            </div>
          </section>
          <section>
            <h3>Deductions</h3>
            {deductions.map(([label, value]) => (
              <div className="rule" key={label}>
                <span>{label}</span>
                <b>{formatINR(value)}</b>
              </div>
            ))}
            <div className="rule total">
              <span>Total deductions</span>
              <b>{formatINR(record.total_deductions)}</b>
            </div>
          </section>
        </div>

        <div className="rule">
          <span>Total net pay</span>
          <b>{formatINR(record.total_net_pay)}</b>
        </div>
        <div className="rule">
          <span>Reimbursements</span>
          <b>{formatINR(record.reimbursements)}</b>
        </div>

        <div className="take-home">
          <strong>Total net payable (INR)</strong>
          <strong>{formatINR(record.total_net_payable)}</strong>
        </div>
        {record.amount_in_words && <small>{record.amount_in_words}</small>}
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
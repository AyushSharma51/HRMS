
import { Printer } from "lucide-react";

import { Modal } from "../UI/UI";
import { displayDate, formatINR, monthName } from "../../utils/format";
import { ICON } from "../../utils/icons";
import "./PayslipDialog.css";

export default function PayslipDialog({
  record,
  employee,
  designation,
  onClose,
}) {
  const period = `${monthName(record.month)} ${record.year}`;

  const name =
    record.employee_name ||
    (employee
      ? `${employee.first_name} ${employee.last_name || ""}`.trim()
      : `Employee #${record.employee_id ?? "—"}`);

  const info = [
    ["Employee", name],
    ["Employee ID", record.employee_id ?? "—"],
    ["Employee code", record.employee_code || employee?.employee_code || "—"],
    ["Designation", record.designation || designation || "—"],
    ["Grade / Level", record.grade_level || employee?.grade_level || "—"],
    ["Location", record.location || "—"],
    ["Pay period", period],
    ["Pay date", displayDate(record.pay_date) || "—"],
    ["Paid days", record.paid_days ?? "—"],
    ["Loss of pay days", record.lop_days ?? 0],
  ];

  const earnings = [
    ["Basic salary", record.basic],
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

  const employerContributions = [
    ["Employer provident fund", record.employer_pf],
    ["Employer ESI", record.employer_esi],
  ];

  const bankDetails = [
    ["Bank name", record.bank_name],
    ["Account number", record.account_number],
    ["PAN number", record.pan_number],
  ];

  const renderRows = (items) =>
    items.map(([label, value]) => (
      <div className="rule" key={label}>
        <span>{label}</span>
        <b>{value == null || value === "" ? "—" : formatINR(value)}</b>
      </div>
    ));

  return (
    <Modal wide title={`Payslip · ${period}`} onClose={onClose}>
      <article className="pay-sheet">
        {/* Company information */}
        <div className="between wrap">
          <div>
            <h2 className="pay-brand">
              {record.company_name || "Sofsure"}
            </h2>
            {record.company_address && (
              <small>{record.company_address}</small>
            )}
          </div>
          <span className="pill ok">Generated</span>
        </div>

        {/* Employee and payroll information */}
        <h3>Employee & Payroll Information</h3>
        <dl>
          {info.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        {/* Earnings and deductions */}
        <div className="pay-cols">
          <section>
            <h3>Earnings</h3>
            {renderRows(earnings)}

            <div className="rule total">
              <span>Gross earnings</span>
              <b>{formatINR(record.gross_earnings)}</b>
            </div>
          </section>

          <section>
            <h3>Deductions</h3>
            {renderRows(deductions)}

            <div className="rule total">
              <span>Total deductions</span>
              <b>{formatINR(record.total_deductions)}</b>
            </div>
          </section>
        </div>

        {/* Net salary calculation */}
        <h3>Salary Summary</h3>

        <div className="rule">
          <span>Total gross earnings</span>
          <b>{formatINR(record.gross_earnings)}</b>
        </div>

        <div className="rule">
          <span>Total deductions</span>
          <b>{formatINR(record.total_deductions)}</b>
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

        {record.amount_in_words && (
          <p className="amount-words">
            <b>Amount in words:</b> {record.amount_in_words}
          </p>
        )}

        {/* Employer contributions and bank details */}
        <div className="pay-cols">
          <section>
            <h3>Employer Contributions</h3>
            {renderRows(employerContributions)}
          </section>

          <section>
            <h3>Bank & Tax Details</h3>
            <dl>
              {bankDetails.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value || "—"}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        {/* Record information */}
        <div className="pay-record-info">
          <small>Payroll record #{record.id}</small>
          <small>
            Created: {displayDate(record.created_at) || "—"}
          </small>
          <small>
            Last updated: {displayDate(record.updated_at) || "—"}
          </small>
        </div>
      </article>

      <div className="modal-foot no-print">
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>

        <button
          type="button"
          className="btn-primary"
          onClick={() => window.print()}
        >
          <Printer {...ICON} size={17} />
          Print / Save PDF
        </button>
      </div>
    </Modal>
  );
}


import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Search, SlidersHorizontal, Download, FileText } from "lucide-react";

import { employeeApi } from "../../api/modules/employee.api";

import "./EmployeeDocuments.css";

const COMPANY_ID = 1;

function normalizeList(response) {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.items)) return response.items;
  if (Array.isArray(response?.employees)) return response.employees;
  return [];
}

function mapEmployee(emp) {
  return {
    apiId: emp.id,
    id: emp.employee_code || `EMP-${emp.id}`,
    fullName: emp.name || "Unnamed employee",
    email: emp.email || "",
    jobTitle: emp.designation || "",
    department: emp.department || "",
    companyName: emp.company_name || "",
    joiningDate: emp.joining_date || "",
    status: emp.employment_status || "Active",
    workMode: emp.work_mode || "WFO",
    employmentType: emp.employment_type || "Full-time",
  };
}

const INITIAL_ASSET = {
  item_description: "",
  quantity: "1",
  condition_at_return: "Good",
  remarks: "",
};

export default function EmployeeDocuments() {
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("all");
  const [status, setStatus] = useState("all");
  const [mode, setMode] = useState("all");
  const [showFilters, setShowFilters] = useState(false);
  const [employmentType, setEmploymentType] = useState("all");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(null);

  // Document generation state
  const [selectedDocumentType, setSelectedDocumentType] = useState("");
  const [documentDepartment, setDocumentDepartment] = useState("");
  const [documentForm, setDocumentForm] = useState({});
  const [assetItem, setAssetItem] = useState(INITIAL_ASSET);
  const [isGenerating, setIsGenerating] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const [documentSuccess, setDocumentSuccess] = useState("");

  // Load employees
  const employeesQuery = useQuery({
    queryKey: ["employees", "documents", COMPANY_ID],
    queryFn: async () => {
      const response = await employeeApi.getDocumentEmployees();
      return normalizeList(response).map(mapEmployee);
    },
    staleTime: 2 * 60 * 1000,
  });

  // Load document types from backend
  const documentTypesQuery = useQuery({
    queryKey: ["employee-document-types"],
    queryFn: () => employeeApi.getEmployeeDocumentTypes(),
    staleTime: 5 * 60 * 1000,
  });

  const employees = employeesQuery.data || [];

  const selectedEmployee = employees.find(
    (emp) => emp.apiId === selectedEmployeeId
  );

  // Department filter options
  const departments = useMemo(() => {
    return [
      ...new Set(employees.map((emp) => emp.department).filter(Boolean)),
    ].sort();
  }, [employees]);

  // Search and filters
  const filteredEmployees = useMemo(() => {
    const query = search.trim().toLowerCase();

    return employees.filter((emp) => {
      const matchesSearch =
        !query ||
        emp.fullName.toLowerCase().includes(query) ||
        emp.id.toLowerCase().includes(query) ||
        emp.jobTitle.toLowerCase().includes(query);

      const matchesDepartment =
        department === "all" || emp.department === department;

      const matchesStatus =
        status === "all" ||
        emp.status.toLowerCase() === status.toLowerCase();

      const matchesMode =
        mode === "all" ||
        emp.workMode.toLowerCase() === mode.toLowerCase();

      const normalizedType = emp.employmentType
        .toLowerCase()
        .replace(/\s+/g, "-");

      const matchesEmploymentType =
        employmentType === "all" ||
        normalizedType === employmentType;

      return (
        matchesSearch &&
        matchesDepartment &&
        matchesStatus &&
        matchesMode &&
        matchesEmploymentType
      );
    });
  }, [employees, search, department, status, mode, employmentType]);

  // Update document form fields
  const updateDocumentField = (field, value) => {
    setDocumentForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    setDocumentError("");
    setDocumentSuccess("");
  };

  // Change selected employee
  const handleEmployeeSelect = (employeeId) => {
    setSelectedEmployeeId(employeeId);
    setSelectedDocumentType("");
    setDocumentDepartment("");
    setDocumentForm({});
    setAssetItem(INITIAL_ASSET);
    setDocumentError("");
    setDocumentSuccess("");
  };

  // Change document type
  const handleDocumentTypeChange = (value) => {
    setSelectedDocumentType(value);
    setDocumentForm({});
    setAssetItem(INITIAL_ASSET);
    setDocumentError("");
    setDocumentSuccess("");
  };

  // Generate and download PDF
  const handleGenerateDocument = async (event) => {
    event.preventDefault();

    if (!selectedEmployee) {
      setDocumentError("Please select an employee.");
      return;
    }

    if (!selectedDocumentType) {
      setDocumentError("Please select a document type.");
      return;
    }

    if (!documentDepartment.trim()) {
      setDocumentError("Please enter the employee department.");
      return;
    }

    let payload;

    const employeeDetails = {
      employee_name: selectedEmployee.fullName,
      employee_code: selectedEmployee.id,
      designation: selectedEmployee.jobTitle,
      department: documentDepartment.trim(),
    };

    if (selectedDocumentType === "full-and-final") {
      payload = {
        ...employeeDetails,
        company_name: selectedEmployee.companyName,
        ref_no: documentForm.ref_no || "",
        letter_date: documentForm.letter_date || "",
        last_working_day: documentForm.last_working_day || "",
        amount_in_words: documentForm.amount_in_words || "",
        net_amount: documentForm.net_amount || "",
        payment_mode:
          documentForm.payment_mode || "NEFT / IMPS / RTGS",
        payment_timeline:
          documentForm.payment_timeline || "Within working 45 Days",
      };
    } else if (selectedDocumentType === "assets-submit-letter") {
      payload = {
        ...employeeDetails,
        letter_date: documentForm.letter_date || "",
        last_working_day: documentForm.last_working_day || "",
        items: [{ ...assetItem }],
        received_by_name: documentForm.received_by_name || "",
        received_by_date: documentForm.received_by_date || "",
        employee_signature_date:
          documentForm.employee_signature_date || "",
      };
    } else {
      setDocumentError("Invalid document type selected.");
      return;
    }

    setIsGenerating(true);
    setDocumentError("");
    setDocumentSuccess("");

    try {
      const response = await employeeApi.generateEmployeeDocument(
        selectedEmployee.apiId,
        selectedDocumentType,
        payload,
        true
      );

      const pdfBlob =
        response instanceof Blob
          ? response
          : new Blob([response], { type: "application/pdf" });

      const fileUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement("a");

      const fileName =
        selectedDocumentType === "full-and-final"
          ? "Full-and-Final-Settlement"
          : "Assets-Submit-Letter";

      link.href = fileUrl;
      link.download = `${fileName}-${selectedEmployee.id}.pdf`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      URL.revokeObjectURL(fileUrl);

      setDocumentSuccess("Your PDF has been generated and downloaded.");
    } catch (error) {
      console.error("Document generation error:", error);
      setDocumentError(
        error.message || "Unable to generate the document. Please try again."
      );
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <main className="page employee-documents-page">
      {/* Page heading */}
      <div className="employee-documents-heading">
        <h1>Employee documents</h1>
        <p>Home / Employees / Employee documents</p>
      </div>

      {/* Search and filters */}
      <section className="employee-documents-toolbar">
        <div className="employee-documents-search">
          <Search size={17} />
          <input
            type="text"
            placeholder="Search name, ID or role"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          value={department}
          onChange={(e) => setDepartment(e.target.value)}
          aria-label="Filter by department"
        >
          <option value="all">All departments</option>
          {departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="all">Status: All</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>

        <select
          value={mode}
          onChange={(e) => setMode(e.target.value)}
          aria-label="Filter by work mode"
        >
          <option value="all">Mode: All</option>
          <option value="wfo">Office</option>
          <option value="wfh">Work from home</option>
          <option value="hybrid">Hybrid</option>
        </select>

        <button
          type="button"
          className="btn employee-documents-filter-btn"
          onClick={() => setShowFilters((previous) => !previous)}
        >
          <SlidersHorizontal size={16} />
          Filters
        </button>

        {showFilters && (
          <div className="employee-documents-extra-filters">
            <label>
              Employment type
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
              >
                <option value="all">All types</option>
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
                <option value="contract">Contract</option>
              </select>
            </label>
          </div>
        )}
      </section>

      {/* Employee folders and details */}
      <section className="employee-documents-layout">
        <div className="employee-folders card">
          <h3>Employee folders</h3>

          {employeesQuery.isLoading && (
            <p className="employee-documents-message">
              Loading employees...
            </p>
          )}

          {employeesQuery.isError && (
            <p className="employee-documents-error">
              Unable to load employees. Please try again.
            </p>
          )}

          {!employeesQuery.isLoading &&
            !employeesQuery.isError &&
            filteredEmployees.length === 0 && (
              <p className="employee-documents-message">
                No employees found.
              </p>
            )}

          <div className="employee-folder-list">
            {filteredEmployees.map((emp) => {
              const initials = emp.fullName
                .split(" ")
                .filter(Boolean)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();

              return (
                <button
                  type="button"
                  key={emp.apiId}
                  className={`employee-folder-item ${
                    selectedEmployeeId === emp.apiId ? "active" : ""
                  }`}
                  onClick={() => handleEmployeeSelect(emp.apiId)}
                >
                  <span className="employee-folder-avatar">
                    {initials || "E"}
                  </span>

                  <span className="employee-folder-info">
                    <strong>{emp.fullName}</strong>
                    <small>{emp.id}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected employee details */}
        <div className="employee-document-details card">
          {!selectedEmployee ? (
            <div className="employee-documents-empty">
              <FileText size={38} />
              <h3>Select an employee</h3>
              <p>
                Select an employee folder to view their details and generate
                documents.
              </p>
            </div>
          ) : (
            <>
              <div className="employee-profile-header">
                <div className="employee-profile-avatar">
                  {selectedEmployee.fullName
                    .split(" ")
                    .filter(Boolean)
                    .map((part) => part[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
                </div>

                <div className="employee-profile-info">
                  <h2>{selectedEmployee.fullName}</h2>
                  <p>{selectedEmployee.id}</p>
                  <span>
                    {selectedEmployee.jobTitle ||
                      "Designation not available"}
                  </span>
                </div>
              </div>

              <div className="employee-profile-details">
                <div>
                  <small>Email</small>
                  <strong>{selectedEmployee.email || "—"}</strong>
                </div>

                <div>
                  <small>Department</small>
                  <strong>{selectedEmployee.department || "Not provided"}</strong>
                </div>

                <div>
                  <small>Joining date</small>
                  <strong>{selectedEmployee.joiningDate || "—"}</strong>
                </div>

                <div>
                  <small>Employment status</small>
                  <strong>{selectedEmployee.status || "—"}</strong>
                </div>
              </div>

              {/* Document generation */}
              <div className="employee-document-generator">
                <div className="employee-document-generator-heading">
                  <div>
                    <h3>Generate employee document</h3>
                    <p>
                      Select a document and enter the required information
                      to generate its PDF.
                    </p>
                  </div>
                </div>

                <form
                  className="employee-document-form"
                  onSubmit={handleGenerateDocument}
                >
                  <div className="employee-document-form-grid">
                    <label>
                      Document type
                      <select
                        value={selectedDocumentType}
                        onChange={(e) =>
                          handleDocumentTypeChange(e.target.value)
                        }
                        required
                      >
                        <option value="">Select document type</option>

                        {(Array.isArray(documentTypesQuery.data)
                          ? documentTypesQuery.data
                          : []
                        ).map((doc) => (
                          <option key={doc.type} value={doc.type}>
                            {doc.label}
                          </option>
                        ))}
                      </select>

                      {documentTypesQuery.isLoading && (
                        <small>Loading document types...</small>
                      )}

                      {documentTypesQuery.isError && (
                        <small className="employee-documents-error">
                          Unable to load document types.
                        </small>
                      )}
                    </label>

                    <label>
                      Department
                      <input
                        type="text"
                        value={documentDepartment}
                        onChange={(e) =>
                          setDocumentDepartment(e.target.value)
                        }
                        placeholder="Enter department"
                        required
                      />
                    </label>
                  </div>

                  {/* Full and Final Settlement */}
                  {selectedDocumentType === "full-and-final" && (
                    <div className="employee-document-fields">
                      <h4>Full and Final Settlement details</h4>

                      <div className="employee-document-form-grid">
                        <label>
                          Reference number
                          <input
                            type="text"
                            value={documentForm.ref_no || ""}
                            onChange={(e) =>
                              updateDocumentField("ref_no", e.target.value)
                            }
                            placeholder="Enter reference number"
                            required
                          />
                        </label>

                        <label>
                          Letter date
                          <input
                            type="date"
                            value={documentForm.letter_date || ""}
                            onChange={(e) =>
                              updateDocumentField(
                                "letter_date",
                                e.target.value
                              )
                            }
                            required
                          />
                        </label>

                        <label>
                          Last working day
                          <input
                            type="date"
                            value={documentForm.last_working_day || ""}
                            onChange={(e) =>
                              updateDocumentField(
                                "last_working_day",
                                e.target.value
                              )
                            }
                            required
                          />
                        </label>

                        <label>
                          Net amount
                          <input
                            type="text"
                            value={documentForm.net_amount || ""}
                            onChange={(e) =>
                              updateDocumentField(
                                "net_amount",
                                e.target.value
                              )
                            }
                            placeholder="Enter net amount"
                            required
                          />
                        </label>

                        <label className="employee-document-full-width">
                          Amount in words
                          <textarea
                            value={documentForm.amount_in_words || ""}
                            onChange={(e) =>
                              updateDocumentField(
                                "amount_in_words",
                                e.target.value
                              )
                            }
                            placeholder="Enter amount in words"
                            rows={2}
                            required
                          />
                        </label>

                        <label>
                          Payment mode
                          <input
                            type="text"
                            value={
                              documentForm.payment_mode ??
                              "NEFT / IMPS / RTGS"
                            }
                            onChange={(e) =>
                              updateDocumentField(
                                "payment_mode",
                                e.target.value
                              )
                            }
                          />
                        </label>

                        <label>
                          Payment timeline
                          <input
                            type="text"
                            value={
                              documentForm.payment_timeline ??
                              "Within working 45 Days"
                            }
                            onChange={(e) =>
                              updateDocumentField(
                                "payment_timeline",
                                e.target.value
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Assets Submit Letter */}
                  {selectedDocumentType === "assets-submit-letter" && (
                    <div className="employee-document-fields">
                      <h4>Assets Submit Letter details</h4>

                      <div className="employee-document-form-grid">
                        <label>
                          Letter date
                          <input
                            type="date"
                            value={documentForm.letter_date || ""}
                            onChange={(e) =>
                              updateDocumentField(
                                "letter_date",
                                e.target.value
                              )
                            }
                            required
                          />
                        </label>

                        <label>
                          Last working day
                          <input
                            type="date"
                            value={documentForm.last_working_day || ""}
                            onChange={(e) =>
                              updateDocumentField(
                                "last_working_day",
                                e.target.value
                              )
                            }
                            required
                          />
                        </label>
                      </div>

                      <h4>Asset information</h4>

                      <div className="employee-document-form-grid">
                        <label className="employee-document-full-width">
                          Item description
                          <input
                            type="text"
                            value={assetItem.item_description}
                            onChange={(e) =>
                              setAssetItem((previous) => ({
                                ...previous,
                                item_description: e.target.value,
                              }))
                            }
                            placeholder="Example: Laptop, ID card, charger"
                            required
                          />
                        </label>

                        <label>
                          Quantity
                          <input
                            type="text"
                            value={assetItem.quantity}
                            onChange={(e) =>
                              setAssetItem((previous) => ({
                                ...previous,
                                quantity: e.target.value,
                              }))
                            }
                          />
                        </label>

                        <label>
                          Condition at return
                          <select
                            value={assetItem.condition_at_return}
                            onChange={(e) =>
                              setAssetItem((previous) => ({
                                ...previous,
                                condition_at_return: e.target.value,
                              }))
                            }
                          >
                            <option value="Good">Good</option>
                            <option value="Fair">Fair</option>
                            <option value="Damaged">Damaged</option>
                          </select>
                        </label>

                        <label className="employee-document-full-width">
                          Remarks
                          <textarea
                            value={assetItem.remarks}
                            onChange={(e) =>
                              setAssetItem((previous) => ({
                                ...previous,
                                remarks: e.target.value,
                              }))
                            }
                            placeholder="Enter remarks (optional)"
                            rows={2}
                          />
                        </label>

                        <label>
                          Received by
                          <input
                            type="text"
                            value={documentForm.received_by_name || ""}
                            onChange={(e) =>
                              updateDocumentField(
                                "received_by_name",
                                e.target.value
                              )
                            }
                            placeholder="Receiver's name"
                          />
                        </label>

                        <label>
                          Received date
                          <input
                            type="date"
                            value={documentForm.received_by_date || ""}
                            onChange={(e) =>
                              updateDocumentField(
                                "received_by_date",
                                e.target.value
                              )
                            }
                          />
                        </label>

                        <label>
                          Employee signature date
                          <input
                            type="date"
                            value={
                              documentForm.employee_signature_date || ""
                            }
                            onChange={(e) =>
                              updateDocumentField(
                                "employee_signature_date",
                                e.target.value
                              )
                            }
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {documentError && (
                    <p className="employee-documents-error" role="alert">
                      {documentError}
                    </p>
                  )}

                  {documentSuccess && (
                    <p className="employee-documents-success" role="status">
                      {documentSuccess}
                    </p>
                  )}

                  {selectedDocumentType && (
                    <div className="employee-document-actions">
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={isGenerating}
                      >
                        <Download size={16} />
                        {isGenerating
                          ? "Generating PDF..."
                          : "Generate and download PDF"}
                      </button>
                    </div>
                  )}
                </form>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

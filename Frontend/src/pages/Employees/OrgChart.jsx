
import { useEffect, useMemo, useState } from "react";
import { useInView } from "../../hooks/useInView";
import { useQuery } from "@tanstack/react-query";

import {
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  ChevronDown,
  ChevronRight,
  Users,
  UserRound,
  Network,
  RefreshCw,
} from "lucide-react";

import { useAuth } from "../../components/auth/AuthContext";
import { employeeApi } from "../../api/modules/employee.api";

import "./OrgChart.css";


// Get employee initials for the fallback avatar.
function getInitials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}


// Extract the photo URL from the API response.
function getPhotoUrl(response) {
  const data = response?.data ?? response;

  if (typeof data === "string") {
    return data;
  }

  return (
    data?.photo_url ||
    data?.profile_photo_url ||
    data?.signed_url ||
    data?.url ||
    data?.photo?.url ||
    ""
  );
}


// Filter employees while preserving their reporting hierarchy.
function filterOrganization(nodes, search) {
  if (!search) return nodes;

  const term = search.toLowerCase();

  return nodes.reduce((result, employee) => {
    const filteredChildren = filterOrganization(
      employee.team_members || [],
      search
    );

    const matches =
      employee.full_name?.toLowerCase().includes(term) ||
      employee.employee_code?.toLowerCase().includes(term) ||
      employee.designation?.toLowerCase().includes(term) ||
      employee.email?.toLowerCase().includes(term);

    if (matches || filteredChildren.length > 0) {
      result.push({
        ...employee,
        team_members: filteredChildren,
      });
    }

    return result;
  }, []);
}


// Individual employee card and its reporting employees.
function EmployeeNode({
  employee,
  expanded,
  onToggle,
  searchActive,
  showAll,
}) {
  const children = employee.team_members || [];
  const hasChildren = children.length > 0;

  const isExpanded =
    searchActive || (expanded[employee.id] ?? showAll);


  // Fetch this employee's profile photo only near the viewport.
  const [avatarRef, isNearViewport] = useInView();
  const photoQuery = useQuery({
    queryKey: ["employees", "photo", employee.id],

    queryFn: () => employeeApi.getEmployeePhoto(employee.id),

    enabled: isNearViewport && Boolean(employee.profile_photo_path),

    staleTime: 5 * 60 * 1000,

    retry: false,
  });

  const photoUrl = getPhotoUrl(photoQuery.data);

  const [photoFailed, setPhotoFailed] = useState(false);

  // Reset image error if the photo URL changes.
  useEffect(() => {
    setPhotoFailed(false);
  }, [photoUrl]);


  return (
    <div className="org-node">
      <article className="org-employee-card">

        <div className="org-card-top">

          <div ref={avatarRef} className="org-avatar">
            {photoUrl && !photoFailed ? (
              <img
                src={photoUrl}
                loading="lazy"
                decoding="async"
                alt={`${employee.full_name} profile`}
                className="org-profile-photo"
                onError={() => setPhotoFailed(true)}
              />
            ) : (
              getInitials(employee.full_name)
            )}
          </div>

          <div className="org-employee-info">
            <h3>{employee.full_name}</h3>

            <p>
              {employee.designation || "No designation assigned"}
            </p>
          </div>

        </div>


        <div className="org-card-divider" />


        <div className="org-card-bottom">

          <span className="org-employee-code">
            {employee.employee_code}
          </span>

          <span className="org-report-count">
            <Users size={14} />

            {children.length}{" "}
            {children.length === 1 ? "Report" : "Reports"}
          </span>

        </div>


        {hasChildren && (
          <button
            type="button"
            className="org-expand-button"
            onClick={() => onToggle(employee.id)}
            aria-label={
              isExpanded
                ? `Collapse ${employee.full_name}`
                : `Expand ${employee.full_name}`
            }
            title={isExpanded ? "Collapse team" : "Expand team"}
          >
            {isExpanded ? (
              <ChevronDown size={16} />
            ) : (
              <ChevronRight size={16} />
            )}
          </button>
        )}

      </article>


      {hasChildren && isExpanded && (
        <div className="org-children">

          {children.map((child) => (
            <EmployeeNode
              key={child.id}
              employee={child}
              expanded={expanded}
              onToggle={onToggle}
              searchActive={searchActive}
              showAll={showAll}
            />
          ))}

        </div>
      )}

    </div>
  );
}


export default function OrgChart() {
  const { user } = useAuth();

  const role = String(user?.role || "").toLowerCase();
  const isAdmin = role === "admin";

  const [search, setSearch] = useState("");
  const [zoom, setZoom] = useState(1);
  const [expanded, setExpanded] = useState({});
  const [showAll, setShowAll] = useState(true);

  // Admin uses their employee record to identify the company.
  const employeeQuery = useQuery({
    queryKey: ["employees", "detail", user?.employee_id],

    queryFn: () => employeeApi.getEmployee(user.employee_id),

    enabled: isAdmin && Boolean(user?.employee_id),

    staleTime: 5 * 60 * 1000,
  });

  const currentEmployee =
    employeeQuery.data?.data ?? employeeQuery.data;

  const companyId = isAdmin
    ? currentEmployee?.company_id
    : null;

  const canLoadOrganization =
    !isAdmin || Boolean(companyId);


  // Fetch organization hierarchy.
  const organizationQuery = useQuery({
    queryKey: ["organization", "tree", companyId || "my-company"],

    queryFn: () => employeeApi.getOrganizationTree(companyId),

    enabled: canLoadOrganization,

    staleTime: 2 * 60 * 1000,
  });

  const organizationData =
    organizationQuery.data?.data ?? organizationQuery.data;

  const organization = organizationData?.organization || [];

  const totalEmployees = organizationData?.total_employees || 0;


  // Search employees.
  const filteredOrganization = useMemo(
    () => filterOrganization(organization, search.trim()),
    [organization, search]
  );


  // Toggle an individual employee's team.
  const handleToggle = (employeeId) => {
    setExpanded((previous) => ({
      ...previous,
      [employeeId]: !(previous[employeeId] ?? showAll),
    }));
  };


  // Expand every reporting level.
  const handleExpandAll = () => {
    setShowAll(true);
    setExpanded({});
  };


  // Collapse every reporting level.
  const handleCollapseAll = () => {
    setShowAll(false);
    setExpanded({});
  };


  // Zoom controls.
  const changeZoom = (amount) => {
    setZoom((previous) =>
      Math.min(
        1.3,
        Math.max(0.6, Number((previous + amount).toFixed(2)))
      )
    );
  };

  const resetZoom = () => setZoom(1);


  // Loading state.
  const isLoading =
    (isAdmin && employeeQuery.isLoading) ||
    organizationQuery.isLoading;

  const error =
    employeeQuery.error || organizationQuery.error;


  if (isLoading) {
    return (
      <main className="page org-page">
        <div className="org-state">
          <div className="org-loading-spinner" />

          <h3>Loading organization chart</h3>

          <p>
            Fetching your company's employee hierarchy...
          </p>
        </div>
      </main>
    );
  }


  // Error state.
  if (error) {
    return (
      <main className="page org-page">
        <div className="org-state org-error">

          <Network size={34} />

          <h3>Unable to load organization chart</h3>

          <p>
            {error?.response?.data?.detail ||
              error.message ||
              "Something went wrong while loading the organization."}
          </p>

          <button
            type="button"
            className="org-primary-button"
            onClick={() => {
              if (isAdmin) {
                employeeQuery.refetch();
              }

              organizationQuery.refetch();
            }}
          >
            <RefreshCw size={16} />
            Try again
          </button>

        </div>
      </main>
    );
  }


  return (
    <main className="page org-page">

      {/* Page heading */}
      <div className="org-page-header">

        <div>
          <div className="org-breadcrumb">
            Employees <span>/</span> Organization Chart
          </div>

          <h1>Organization Chart</h1>

          <p>
            Explore your company's structure and reporting relationships.
          </p>
        </div>

        <div className="org-total-badge">
          <Users size={18} />
          <span>{totalEmployees} Employees</span>
        </div>

      </div>


      {/* Company banner */}
      <section className="org-company-banner">

        <div className="org-banner-icon">
          <Network size={27} />
        </div>

        <div className="org-banner-content">
          <span>COMPANY STRUCTURE</span>

          <h2>Organization Overview</h2>

          <p>
            Explore teams, managers and reporting relationships.
          </p>
        </div>

        <div className="org-banner-stat">
          <strong>{totalEmployees}</strong>
          <span>Total Employees</span>
        </div>

      </section>


      {/* Search and hierarchy controls */}
      <section className="org-toolbar">

        <div className="org-search">
          <Search size={18} />

          <input
            type="search"
            placeholder="Search by name, designation or employee code..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <div className="org-toolbar-actions">

          <button
            type="button"
            onClick={handleExpandAll}
            title="Expand all teams"
          >
            Expand all
          </button>

          <button
            type="button"
            onClick={handleCollapseAll}
            title="Collapse all teams"
          >
            Collapse all
          </button>

        </div>

      </section>


      {/* Organization hierarchy */}
      <section className="org-chart-panel">

        <div className="org-chart-heading">

          <div>
            <h2>Reporting Hierarchy</h2>

            <p>
              {search
                ? `${filteredOrganization.length} matching top-level branches`
                : "Employee reporting structure"}
            </p>
          </div>


          {/* Zoom controls */}
          <div className="org-zoom-controls">

            <button
              type="button"
              onClick={() => changeZoom(-0.1)}
              disabled={zoom <= 0.6}
              title="Zoom out"
            >
              <ZoomOut size={17} />
            </button>

            <span>{Math.round(zoom * 100)}%</span>

            <button
              type="button"
              onClick={() => changeZoom(0.1)}
              disabled={zoom >= 1.3}
              title="Zoom in"
            >
              <ZoomIn size={17} />
            </button>

            <button
              type="button"
              onClick={resetZoom}
              title="Reset zoom"
            >
              <Maximize2 size={17} />
            </button>

          </div>

        </div>


        <div className="org-chart-scroll">

          {filteredOrganization.length > 0 ? (

            <div
              className="org-chart-canvas"
              style={{
                transform: `scale(${zoom})`,
                transformOrigin: "top center",
              }}
            >

              <div className="org-tree">

                {filteredOrganization.map((employee) => (
                  <EmployeeNode
                    key={employee.id}
                    employee={employee}
                    expanded={expanded}
                    onToggle={handleToggle}
                    searchActive={Boolean(search.trim())}
                    showAll={showAll}
                  />
                ))}

              </div>

            </div>

          ) : (

            <div className="org-empty">

              <UserRound size={38} />

              <h3>
                {search
                  ? "No matching employees found"
                  : "No organization data available"}
              </h3>

              <p>
                {search
                  ? "Try searching with another employee name or designation."
                  : "There are no active employees in this company."}
              </p>

            </div>

          )}

        </div>

      </section>

    </main>
  );
}

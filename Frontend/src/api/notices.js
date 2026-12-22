import api from "./client";
import { getApiError } from "./auth";

export const COMPANY_ID = 1;

async function request(method, path, payload) {
  try {
    const { data } = await api.request({
      method,
      url: `/api${path}`,
      data: payload,
    });
    return data;
  } catch (error) {
    throw new Error(getApiError(error), { cause: error });
  }
}

function buildNoticesQuery(params = {}) {
  const query = new URLSearchParams({
    company_id: String(COMPANY_ID),
    include_scheduled: String(params.include_scheduled ?? true),
    page: String(params.page ?? 1),
    page_size: String(params.page_size ?? 10),
    sort_by: params.sort_by || "created_at",
    sort_order: params.sort_order || "desc",
  });

  if (params.search?.trim()) {
    query.set("search", params.search.trim());
  }
  if (params.category && params.category !== "all") {
    query.set("category", params.category);
  }
  if (params.audience_type && params.audience_type !== "all") {
    query.set("audience_type", params.audience_type);
  }
  if (params.is_important !== undefined && params.is_important !== null) {
    query.set("is_important", String(params.is_important));
  }
  if (params.is_pinned !== undefined && params.is_pinned !== null) {
    query.set("is_pinned", String(params.is_pinned));
  }

  return query.toString();
}

// Get notices with server-side pagination, search, filters, and sorting.
export const getNotices = (params = {}) =>
  request("get", `/notices/?${buildNoticesQuery(params)}`);

// Get employees for the individual audience dropdown.
export const getEmployees = () =>
  request("get", `/employees/?company_id=${COMPANY_ID}`);

// Create a new notice.
export const createNotice = (notice) =>
  request("post", "/notices/", { ...notice, company_id: COMPANY_ID });

// Update an existing notice.
export const updateNotice = (id, notice) =>
  request("patch", `/notices/${id}`, notice);

// Delete a notice.
export const deleteNotice = (id) => request("delete", `/notices/${id}`);
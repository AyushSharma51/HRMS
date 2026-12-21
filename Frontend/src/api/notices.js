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

// Get all notices.
export const getNotices = () =>
  request("get", `/notices/?company_id=${COMPANY_ID}&include_scheduled=true`);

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
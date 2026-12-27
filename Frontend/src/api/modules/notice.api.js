
import { request } from "../utils/request";

function buildNoticesParams(params = {}) {
  return {
    company_id: 1,
    include_scheduled: params.include_scheduled ?? true,
    page: params.page ?? 1,
    page_size: params.page_size ?? 10,
    sort_by: params.sort_by || "created_at",
    sort_order: params.sort_order || "desc",
    ...(params.search?.trim()
      ? { search: params.search.trim() }
      : {}),
    ...(params.category && params.category !== "all"
      ? { category: params.category }
      : {}),
    ...(params.audience_type && params.audience_type !== "all"
      ? { audience_type: params.audience_type }
      : {}),
    ...(params.is_important != null
      ? { is_important: params.is_important }
      : {}),
    ...(params.is_pinned != null
      ? { is_pinned: params.is_pinned }
      : {}),
  };
}

export const noticeApi = {
  getNotices(params = {}) {
    return request("GET", "/api/notices/", undefined, {
      params: buildNoticesParams(params),
    });
  },

  createNotice(notice) {
    return request("POST", "/api/notices/", {
      ...notice,
      company_id: 1,
    });
  },

  updateNotice(id, notice) {
    return request("PATCH", `/api/notices/${id}`, notice);
  },

  deleteNotice(id) {
    return request("DELETE", `/api/notices/${id}`);
  },
};

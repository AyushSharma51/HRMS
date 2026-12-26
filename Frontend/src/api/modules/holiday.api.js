import { request } from "../utils/request";

export const holidayApi = {
  getHolidays(params = {}) {
    return request("GET", "/api/holidays/", undefined, { params });
  },

  createHoliday(holiday) {
    return request("POST", "/api/holidays/", holiday);
  },

  updateHoliday(id, holiday) {
    return request("PATCH", `/api/holidays/${id}`, holiday);
  },

  deleteHoliday(id) {
    return request("DELETE", `/api/holidays/${id}`);
  },
};

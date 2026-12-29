
import { request } from "../utils/request";

export const userApi = {
  // Get users with pagination and filters
  getUsers(params = {}) {
    return request("GET", "/api/users/", undefined, {
      params,
    });
  },

  // Get individual user
  getUser(userId) {
    return request("GET", `/api/users/${userId}`);
  },

  // Create user account
  createUser(userData) {
    return request("POST", "/api/users/", userData);
  },

  // Update role or account status
  updateUser(userId, userData) {
    return request("PATCH", `/api/users/${userId}`, userData);
  },

  // Deactivate user account
  deactivateUser(userId) {
    return request("DELETE", `/api/users/${userId}`);
  },
};

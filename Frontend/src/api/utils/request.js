
import api from "../client";
import { getApiError } from "./apiError";

/**
 * Centralized API request handler.
 * Returns response.data and normalizes API errors.
 */
export async function request(
  method,
  url,
  data = undefined,
  config = {}
) {
  try {
    const response = await api.request({
      method,
      url,
      data,
      ...config,
    });

    return response.data;
  } catch (error) {
    throw new Error(getApiError(error), { cause: error });
  }
}

import api from "../client";
import { getApiError } from "./apiError";

export async function request(
  method,
  url,
  data = undefined,
  config = {}
) {
  console.log("[API DEBUG] Request starting:", method, url);

  try {
    const response = await api.request({
      method,
      url,
      data,
      ...config,
    });

    console.log("[API DEBUG] Response received:", method, url, response.status);

    return response.data;
  } catch (error) {
    console.error("[API DEBUG] Request error:", method, url);
    console.error("[API DEBUG] Error code:", error.code);
    console.error("[API DEBUG] Error message:", error.message);

    throw new Error(getApiError(error), { cause: error });
  }
}
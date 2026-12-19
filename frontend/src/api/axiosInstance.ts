import axios from "axios";
import {
  clearAuthSession,
  getAccessToken,
  hasRememberedSession,
  saveRefreshedAccessToken,
} from "../utils/authStorage";

declare module "axios" {
  interface InternalAxiosRequestConfig {
    _retry?: boolean;
  }
}

const apiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD ? "/api" : "http://localhost:8000/api");

const axiosInstance = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

let refreshRequest: Promise<string> | null = null;

// =========================================================
// REQUEST INTERCEPTOR
// =========================================================

axiosInstance.interceptors.request.use(
  (config) => {
    const token = getAccessToken();

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// =========================================================
// RESPONSE INTERCEPTOR
// =========================================================

axiosInstance.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    // Authentication failed
    const originalRequest = error.config;
    const isAuthEndpoint = originalRequest?.url?.startsWith("/auth/");
    if (error.response?.status === 401 && originalRequest && !isAuthEndpoint) {
      if (hasRememberedSession() && !originalRequest._retry) {
        originalRequest._retry = true;
        try {
          if (!refreshRequest) {
            refreshRequest = axios
              .post(`${apiBaseUrl}/auth/refresh`, null, { withCredentials: true })
              .then((response) => {
                const payload = response.data?.data ?? response.data;
                const token = payload?.access_token;
                if (!token) {
                  throw new Error("Session refresh did not return an access token.");
                }
                saveRefreshedAccessToken(token);
                return token as string;
              })
              .finally(() => {
                refreshRequest = null;
              });
          }

          const token = await refreshRequest;
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return axiosInstance(originalRequest);
        } catch (refreshError) {
          clearAuthSession();
          return Promise.reject(refreshError);
        }
      }

      clearAuthSession();
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
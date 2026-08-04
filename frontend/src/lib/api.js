import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

const CONF_KEY = "idgraph_admin_confirmation";

const api = axios.create({
  baseURL: API,
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("idgraph_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  const adminConf = localStorage.getItem(CONF_KEY);
  if (adminConf) config.headers["X-Admin-Confirmation"] = adminConf;
  return config;
});

// Handler set by AdminConfirmProvider to open a modal and return a fresh token
let adminConfirmationHandler = null;
export function setAdminConfirmationHandler(fn) { adminConfirmationHandler = fn; }

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config;
    const status = error.response?.status;
    const detail = error.response?.data?.detail;
    if (status === 403 && detail === "admin_confirmation_required" && !original._retriedAdmin) {
      if (adminConfirmationHandler) {
        try {
          const token = await adminConfirmationHandler();
          original._retriedAdmin = true;
          original.headers["X-Admin-Confirmation"] = token;
          return api.request(original);
        } catch {
          return Promise.reject(error);
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;

export function formatApiErrorDetail(detail) {
  if (detail == null) return "Algo deu errado. Tente novamente.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail
      .map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e)))
      .filter(Boolean)
      .join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}

export const brl = (v) =>
  (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

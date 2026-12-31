import axios from "axios";

const baseURL = (import.meta.env.VITE_API_BASE_URL as string) || "http://localhost:3000";

const api = axios.create({
  baseURL,
  headers: {
    "Content-Type": "application/json",
  },
});

export default api;

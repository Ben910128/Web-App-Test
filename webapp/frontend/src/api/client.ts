import axios from "axios";

const client = axios.create({ baseURL: "http://localhost:8000" });

// Attach stored token to every request
client.interceptors.request.use((config) => {
  try {
    const raw = localStorage.getItem("ai-camp-auth");
    if (raw) {
      const { state } = JSON.parse(raw);
      if (state?.token) {
        config.headers = config.headers ?? {};
        config.headers["Authorization"] = `Bearer ${state.token}`;
      }
    }
  } catch {
    // ignore parse errors
  }
  return config;
});

export default client;

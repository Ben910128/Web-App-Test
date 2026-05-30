import client from "./client";
export const login = (employeeId: string) =>
  client.post<{ employee_id: string; token: string }>("/api/auth/login", {
    employee_id: employeeId,
  });

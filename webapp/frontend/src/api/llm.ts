import client from "./client";

export const summarize = (sessionId: string) =>
  client.post<{ summary: string }>(`/api/llm/sessions/${sessionId}/summarize`);

export const suggestTables = (sessionId: string) =>
  client.post<{ suggestion: string }>(`/api/llm/sessions/${sessionId}/suggest-tables`);

export const generatePseudocode = (sessionId: string, confirmedTables: string[]) =>
  client.post<{ pseudocode: string }>(`/api/llm/sessions/${sessionId}/generate-pseudocode`, {
    confirmed_tables: confirmedTables,
  });

export const savePseudocode = (sessionId: string, content: string) =>
  client.post(`/api/llm/sessions/${sessionId}/pseudocode`, { content });

export const searchTables = (q: string) =>
  client.get<import("../types").TableInfo[]>(`/api/dictionary/tables?q=${encodeURIComponent(q)}`);

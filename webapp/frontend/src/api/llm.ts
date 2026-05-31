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

export const freeChat = (sessionId: string, message: string) =>
  client.post<{ reply: string }>(`/api/llm/sessions/${sessionId}/chat`, { message });

export const getSessionDraft = (sessionId: string) =>
  client.get<{ fields: Record<string, any>; sections_summary: Record<string, string>; filename: string }>(
    `/api/llm/sessions/${sessionId}/draft`
  );

export const generateDirect = (sessionId: string) =>
  client.post<{ pseudocode: string; tables_used: string[] }>(
    `/api/llm/sessions/${sessionId}/generate`
  );

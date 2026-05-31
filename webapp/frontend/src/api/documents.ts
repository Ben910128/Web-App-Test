import client from "./client";
import type { UploadResponse } from "../types";

export const uploadDocument = (file: File, employeeId: string) => {
  const form = new FormData();
  form.append("file", file);
  form.append("employee_id", employeeId);
  return client.post<UploadResponse>("/api/documents/upload", form);
};

export const updateField = (sessionId: string, fieldName: string, value: unknown) =>
  client.patch(`/api/documents/sessions/${sessionId}/fields/${fieldName}`, { value });

export const confirmParsed = (sessionId: string) =>
  client.post(`/api/documents/sessions/${sessionId}/confirm`);

export const getCampaignParsed = (campaignId: string) =>
  client.get<UploadResponse>(`/api/documents/campaigns/${campaignId}/parsed`);

export const getCampaignDocxUrl = (campaignId: string) =>
  `${client.defaults.baseURL}/api/documents/campaigns/${campaignId}/docx`;

export const saveCampaignFields = (
  campaignId: string,
  fields: Record<string, unknown>,
) => client.patch(`/api/documents/campaigns/${campaignId}/parsed`, { fields });

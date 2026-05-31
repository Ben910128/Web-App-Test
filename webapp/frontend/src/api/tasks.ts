import client from "./client";
import type { Campaign } from "../types";
export const listCampaigns = (employeeId: string) =>
  client.get<Campaign[]>(`/api/tasks?employee_id=${employeeId}`);

export const hideCampaign = (campaignId: string) =>
  client.patch(`/api/${campaignId}/hide`);

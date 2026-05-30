import client from "./client";

export const launchVSCode = (campaignId: string) =>
  client.post<{ launch_url: string; workspace_path: string }>("/api/vscode/launch", {
    campaign_id: campaignId,
  });

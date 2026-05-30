import client from "./client";

export const generateSkeleton = (sessionId: string, fileList: string[], campaignDir: string) =>
  client.post<{ launch_url: string; notebooks_generated: number }>(
    `/api/notebook/sessions/${sessionId}/generate`,
    { file_list: fileList, campaign_dir: campaignDir }
  );

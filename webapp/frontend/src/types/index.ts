export interface Campaign {
  campaign_id: string;
  employee_id: string;
  stage: string;
  created_at: string;
}

export interface ParsedField {
  field_type: "text" | "checkbox" | "dropdown";
  original_value: unknown;
  confirmed_value: unknown;
  is_corrected: boolean;
}

export type RichTextBlock =
  | { type: "paragraph"; content: string }
  | { type: "list";      content: { level: number; text: string }[] }
  | { type: "table";     content: string[][] };

export interface UploadResponse {
  session_id: string;
  employee_id: string;
  sections: Record<string, string>;
  fields: Record<string, ParsedField>;
  parse_errors: { field: string; reason: string }[];
  rich_text: Record<string, RichTextBlock[]>;
}

export interface TableInfo {
  table_name: string;
  description: string;
  partition_type?: string;
  is_active?: boolean;
}

export interface NotebookFile {
  name: string;  // e.g. "11_stg_customer.ipynb"
  layer: "stg" | "int" | "mart" | "analysis";
}

export const LAYER_PREFIX: Record<NotebookFile["layer"], string> = {
  stg: "stg_",
  int: "int_",
  mart: "mart_",
  analysis: "",
};

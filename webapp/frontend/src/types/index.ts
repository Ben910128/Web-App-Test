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

export interface UploadResponse {
  session_id: string;
  employee_id: string;
  sections: Record<string, string>;
  fields: Record<string, ParsedField>;
  parse_errors: { field: string; reason: string }[];
}

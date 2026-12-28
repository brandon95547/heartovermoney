// Why someone reports a photo or a person, in the order they are offered. Used by the website
// and the app.
export const REPORT_REASONS = {
  nudity: "Nudity or sexual content",
  hate: "Hate speech",
  harassment: "Bullying or harassment",
  violence: "Violence or threats",
  spam: "Spam or a scam",
  other: "Something else",
} as const;

export type ReportReason = keyof typeof REPORT_REASONS;
export const isReportReason = (v: unknown): v is ReportReason => typeof v === "string" && Object.hasOwn(REPORT_REASONS, v);

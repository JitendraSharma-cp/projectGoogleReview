import type { ClientRecord, DemoState } from "./types";

/** All seed data is fictional. Phone numbers are clearly fake (91 + 0000000xxx), except that CPX-204's real number is kept out of the repo. */
export function seedState(): DemoState {
  // Fixed old timestamp: when the same Project_ID exists in the sheet with a newer Status_Updated_At,
  // the sheet copy (for example a real phone number) wins during sync.
  const now = "2026-01-01T00:00:00.000Z";
  const mk = (
    projectId: string,
    name: string,
    phone: string,
    service: string,
    status: ClientRecord["status"],
  ): ClientRecord => ({
    projectId,
    name,
    phone,
    service,
    status,
    feedbackLink: "",
    updatedAt: now,
  });
  return {
    clients: [
      // CPX-204 is the presenter's own test client: its real number lives only in the Google Sheet
      // (never in this repo) and arrives through "Sync from Sheet".
      mk("CPX-204", "realJitendra", "", "Custom Shopify Store", "Pending"),
      mk("CPX-205", "Meera Kapoor", "910000000102", "Shopify Plus Migration", "Pending"),
      mk("CPX-206", "Dev Malhotra", "910000000103", "MERN Web Application", "Pending"),
    ],
    escalations: [],
    runtime: { gemini: {}, whatsapp: {}, sheets: {} },
  };
}

export function nextProjectId(clients: ClientRecord[]): string {
  let max = 207;
  for (const c of clients) {
    const m = /^CPX-(\d+)$/.exec(c.projectId);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `CPX-${max + 1}`;
}

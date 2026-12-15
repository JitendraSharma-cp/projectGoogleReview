import type { ClientRecord, DemoState } from "./types";

/** All seed data is fictional. Phone numbers are clearly fake (91 + 0000000xxx). */
export function seedState(): DemoState {
  const now = new Date().toISOString();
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
      mk("CPX-204", "Rohan Shah", "910000000101", "Custom Shopify Store", "Pending"),
      mk("CPX-205", "Meera Kapoor", "910000000102", "Shopify Plus Migration", "Pending"),
      mk("CPX-206", "Dev Malhotra", "910000000103", "MERN Web Application", "Pending"),
      mk("CPX-207", "Isha Trivedi", "910000000104", "UI/UX & CRO Audit", "Pending"),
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

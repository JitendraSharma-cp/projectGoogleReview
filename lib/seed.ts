import type { ClientRecord, DemoState } from "./types";

/** Demo seed data. Numbers are fake except CPX-204, the presenter's own test client. */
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
    optIn: true, // seed contacts are test contacts that agreed to receive the demo messages
  });
  return {
    clients: [
      // CPX-204: presenter's own WhatsApp number, used for live template tests.
      mk("CPX-204", "realJitendra", "919316914079", "Custom Shopify Store", "Pending"),
      mk("CPX-205", "Meera Kapoor", "910000000102", "Shopify Plus Migration", "Pending"),
      mk("CPX-206", "Dev Malhotra", "910000000103", "MERN Web Application", "Pending"),
    ],
    escalations: [],
    runtime: { gemini: {}, whatsapp: {}, sheets: {} },
    pmsEvents: [],
  };
}

/** Clients created by the PMS webhook have their own ID series. They are never written to Google Sheets. */
export const isPmsProject = (projectId: string) => projectId.startsWith("PMS-");

export function nextPmsProjectId(clients: ClientRecord[]): string {
  let max = 100;
  for (const c of clients) {
    const m = /^PMS-(\d+)$/.exec(c.projectId);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `PMS-${max + 1}`;
}

export function nextProjectId(clients: ClientRecord[]): string {
  let max = 207;
  for (const c of clients) {
    const m = /^CPX-(\d+)$/.exec(c.projectId);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `CPX-${max + 1}`;
}

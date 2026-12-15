/** Pure text builders, safe to import on client and server. Neutral wording only. */

export function clientLinkMessage(p: { name: string; service: string; link: string }): string {
  return `Hi ${p.name}, thank you for partnering with CreatPix on your ${p.service}. We would like to hear how the project went. You can share your feedback here: ${p.link}`;
}

export function founderAlertMessage(p: {
  clientName: string;
  projectId: string;
  urgency: string;
  summary: string;
  suggestedReply: string;
}): string {
  return `CreatPix private escalation\nClient: ${p.clientName} (${p.projectId})\nUrgency: ${p.urgency}\nSummary: ${p.summary}\nSuggested first reply: ${p.suggestedReply}`;
}

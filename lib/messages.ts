/** Pure text builders, safe to import on client and server. Neutral wording only. */

export function clientLinkMessage(p: { name: string; service: string; link: string }): string {
  return `Hi ${p.name}, thank you for partnering with CreatPix on your ${p.service}. We would like to hear how the project went. You can share your feedback here: ${p.link}`;
}

/** Body of the buttons template. The two options are buttons, so the body has no link. */
export function clientButtonsBody(p: { name: string; service: string }): string {
  return `Hi ${p.name}, thank you for working with CreatPix on your ${p.service}. We would value your feedback. Choose whichever you prefer.`;
}

export const BUTTON_LABELS = { review: "Write a Google review", private: "Tell us privately" } as const;

/** Free-form text fallback (no template): both options as equal plain links. */
export function clientLinksText(p: { name: string; service: string; reviewLink: string; privateLink: string }): string {
  return `${clientButtonsBody(p)}\n\n${BUTTON_LABELS.review}: ${p.reviewLink}\n${BUTTON_LABELS.private}: ${p.privateLink}`;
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

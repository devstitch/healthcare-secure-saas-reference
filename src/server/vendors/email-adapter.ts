import "server-only";

export type EmailPayload = {
  toUserId: string;
  template: string;
  body: string;
  portalPath: string;
};

const sent: EmailPayload[] = [];

export async function recordEmail(payload: EmailPayload): Promise<void> {
  sent.push(payload);
}

export function getSentEmails(): EmailPayload[] {
  return [...sent];
}

export function clearSentEmails(): void {
  sent.length = 0;
}

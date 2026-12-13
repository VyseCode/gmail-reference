/**
 * Simulation boundary: real mail delivery would call an external provider (SMTP/API).
 * SimulatedMailAdapter records delivery locally instead — local users get an inbox
 * copy, external (.test / unknown) recipients get an Outbox record. No real email
 * is ever sent by this reference clone.
 */
export interface OutgoingMail {
  fromEmail: string;
  fromName: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string;
  body: string;
}

export interface DeliveryResult {
  deliveredLocally: string[];
  simulatedExternal: string[];
}

export interface MailAdapter {
  deliver(mail: OutgoingMail, localEmails: Set<string>): DeliveryResult;
}

export class SimulatedMailAdapter implements MailAdapter {
  deliver(mail: OutgoingMail, localEmails: Set<string>): DeliveryResult {
    const all = [...mail.to, ...mail.cc, ...mail.bcc];
    const deliveredLocally = all.filter((e) => localEmails.has(e.toLowerCase()));
    const simulatedExternal = all.filter((e) => !localEmails.has(e.toLowerCase()));
    return { deliveredLocally, simulatedExternal };
  }
}

export const mailAdapter: MailAdapter = new SimulatedMailAdapter();

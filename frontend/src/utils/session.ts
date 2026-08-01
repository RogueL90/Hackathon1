// Client-side storage for the ephemeral submission ticket (see backend
// src/utils/jwt.ts). Deliberately sessionStorage, not persisted server-side
// or linked to any account, per the anonymity architecture in plan.md 5.1.

const TICKET_KEY = 'climateview.submissionTicket';
const MODERATOR_KEY = 'climateview.moderatorKey';

export interface StoredTicket {
  ticket: string;
  companyId: string;
  expiresAt: number; // epoch ms
}

export function saveSubmissionTicket(ticket: string, companyId: string, expiresInMinutes: number) {
  const stored: StoredTicket = {
    ticket,
    companyId,
    expiresAt: Date.now() + expiresInMinutes * 60 * 1000,
  };
  sessionStorage.setItem(TICKET_KEY, JSON.stringify(stored));
}

export function getSubmissionTicket(companyId: string): string | null {
  const raw = sessionStorage.getItem(TICKET_KEY);
  if (!raw) return null;
  try {
    const stored = JSON.parse(raw) as StoredTicket;
    if (stored.companyId !== companyId) return null;
    if (stored.expiresAt < Date.now()) {
      sessionStorage.removeItem(TICKET_KEY);
      return null;
    }
    return stored.ticket;
  } catch {
    return null;
  }
}

export function clearSubmissionTicket() {
  sessionStorage.removeItem(TICKET_KEY);
}

export function saveModeratorKey(key: string) {
  sessionStorage.setItem(MODERATOR_KEY, key);
}

export function getModeratorKey(): string {
  return sessionStorage.getItem(MODERATOR_KEY) ?? '';
}

import crypto from "crypto";

const SALT = process.env.EMAIL_HASH_SALT || "dev-salt";

/**
 * One-way hash for work emails. We never store raw emails so that a DB leak
 * can't be reverse-mapped to a person's inbox. Deterministic so the same
 * email always maps to the same User row (needed to prevent duplicate
 * verification / sockpuppeting), but not reversible.
 */
export function hashEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  return crypto.createHmac("sha256", SALT).update(normalized).digest("hex");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function domainFromEmail(email: string): string {
  const parts = email.trim().toLowerCase().split("@");
  return parts.length === 2 ? parts[1] : "";
}

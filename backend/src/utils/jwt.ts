import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET || "dev-secret";

export interface SubmissionTicketPayload {
  companyId: string;
  emailDomain: string;
  purpose: "submit_review";
}

/**
 * A submission ticket proves "this person verified their employment at
 * companyId within the last N minutes" WITHOUT identifying who they are or
 * being persisted anywhere. It is issued once at verification time and is
 * consumed (not stored) at review submission time. This is the mechanism
 * that decouples verification from the published review (plan.md 5.1).
 */
export function issueSubmissionTicket(payload: SubmissionTicketPayload): string {
  return jwt.sign(payload, SECRET, { expiresIn: "30m" });
}

export function verifySubmissionTicket(token: string): SubmissionTicketPayload {
  const decoded = jwt.verify(token, SECRET) as jwt.JwtPayload & SubmissionTicketPayload;
  if (decoded.purpose !== "submit_review") {
    throw new Error("Invalid ticket purpose");
  }
  return {
    companyId: decoded.companyId,
    emailDomain: decoded.emailDomain,
    purpose: "submit_review",
  };
}

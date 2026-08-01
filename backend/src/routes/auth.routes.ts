import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { asyncHandler, ApiError } from "../middleware/errorHandler";
import { domainFromEmail, hashEmail, hashToken, randomToken } from "../utils/hash";
import { sendVerificationEmail } from "../utils/email";
import { issueSubmissionTicket } from "../utils/jwt";

export const authRouter = Router();

const TOKEN_TTL_MINUTES = 30;

const requestVerificationSchema = z.object({
  email: z.string().email(),
  companyId: z.string().uuid(),
});

/**
 * Step 1 of verification: user supplies their work email + which company
 * they claim to work at. We check the domain against the company's allowed
 * domains, then email a one-time token. Raw email is never persisted.
 */
authRouter.post(
  "/request-verification",
  asyncHandler(async (req, res) => {
    const { email, companyId } = requestVerificationSchema.parse(req.body);

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new ApiError(404, "Company not found");

    const domain = domainFromEmail(email);
    const allowedDomains = company.domains.split(",").map((d) => d.trim().toLowerCase());
    if (!allowedDomains.includes(domain)) {
      throw new ApiError(400, "Email domain does not match this company's verified domains");
    }

    const emailHash = hashEmail(email);
    const user = await prisma.user.upsert({
      where: { emailHash },
      create: { emailHash, emailDomain: domain, verified: false },
      update: {},
    });

    const rawToken = randomToken();
    await prisma.verificationToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + TOKEN_TTL_MINUTES * 60 * 1000),
      },
    });

    sendVerificationEmail(email, rawToken);

    res.status(202).json({
      message: "Verification email sent. Check your inbox (or server logs in dev).",
      expiresInMinutes: TOKEN_TTL_MINUTES,
      // DEV-ONLY: we don't have a real email provider wired up for the
      // hackathon, so hand the token back directly instead of requiring a
      // trip to the server logs. Remove this field before any real launch.
      devToken: process.env.NODE_ENV === "production" ? undefined : rawToken,
    });
  })
);

const verifySchema = z.object({
  token: z.string().min(10),
  companyId: z.string().uuid(),
});

/**
 * Step 2: user submits the token from the email. On success we mark the
 * user verified AND immediately issue a submission ticket. We do NOT return
 * or store any link between this user and future reviews — the ticket is
 * the only artifact, and it's stateless/unlinked.
 */
authRouter.post(
  "/verify",
  asyncHandler(async (req, res) => {
    const { token, companyId } = verifySchema.parse(req.body);
    const tokenHash = hashToken(token);

    const record = await prisma.verificationToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!record) throw new ApiError(400, "Invalid or unknown token");
    if (record.usedAt) throw new ApiError(400, "Token already used");
    if (record.expiresAt < new Date()) throw new ApiError(400, "Token expired");

    await prisma.$transaction([
      prisma.verificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      prisma.user.update({ where: { id: record.userId }, data: { verified: true } }),
    ]);

    const ticket = issueSubmissionTicket({
      companyId,
      emailDomain: record.user.emailDomain,
      purpose: "submit_review",
    });

    res.json({
      message: "Verified. Use this ticket to submit one review within 30 minutes.",
      submissionTicket: ticket,
      expiresInMinutes: 30,
    });
  })
);

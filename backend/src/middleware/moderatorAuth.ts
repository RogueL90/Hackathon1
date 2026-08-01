import { NextFunction, Request, Response } from "express";
import { ApiError } from "./errorHandler";

/**
 * Hackathon-grade shared-secret auth for the moderation queue. Replace with
 * real staff auth (SSO/roles) before shipping — this is only here so the
 * moderation endpoints aren't wide open.
 */
export function requireModerator(req: Request, _res: Response, next: NextFunction) {
  const key = req.header("x-moderator-key");
  const expected = process.env.MODERATOR_API_KEY;
  if (!expected || key !== expected) {
    throw new ApiError(401, "Moderator authentication required");
  }
  next();
}

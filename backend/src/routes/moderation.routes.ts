import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { asyncHandler, ApiError } from "../middleware/errorHandler";
import { requireModerator } from "../middleware/moderatorAuth";
import { computePublishAt } from "../services/publish.service";

export const moderationRouter = Router();
moderationRouter.use(requireModerator);

const STATUS_FILTERS: Record<string, string[]> = {
  pending: ["PENDING_MODERATION", "SCOPE_FLAGGED"],
  approved: ["APPROVED_DELAYED", "PUBLISHED"],
  rejected: ["REJECTED"],
  all: ["PENDING_MODERATION", "SCOPE_FLAGGED", "APPROVED_DELAYED", "PUBLISHED", "REJECTED"],
};

/** Moderation queue. `?status=pending|approved|rejected|all` (default: pending). */
moderationRouter.get(
  "/queue",
  asyncHandler(async (req, res) => {
    const statusParam = typeof req.query.status === "string" ? req.query.status : "pending";
    const statuses = STATUS_FILTERS[statusParam] ?? STATUS_FILTERS.pending;

    const reviews = await prisma.review.findMany({
      where: { status: { in: statuses } },
      include: { categories: { include: { tag: true } }, department: true, company: true },
      orderBy: { createdAt: "desc" },
    });

    res.json(
      reviews.map((r) => ({
        id: r.id,
        companyName: r.company.name,
        departmentName: r.department.name,
        text: r.text,
        rating: r.rating,
        status: r.status,
        publishAt: r.publishAt,
        screenFlags: r.screenFlags ? JSON.parse(r.screenFlags) : [],
        categories: r.categories.map((c) => ({ label: c.tag.label, freeText: c.freeText ?? undefined })),
        createdAt: r.createdAt,
      }))
    );
  })
);

const decisionSchema = z.object({
  reason: z.string().max(500).optional(),
  moderator: z.string().min(1).default("unspecified"),
});

moderationRouter.post(
  "/:id/approve",
  asyncHandler(async (req, res) => {
    const { reason, moderator } = decisionSchema.parse(req.body);
    const review = await prisma.review.findUnique({ where: { id: req.params.id } });
    if (!review) throw new ApiError(404, "Review not found");
    if (!["PENDING_MODERATION", "SCOPE_FLAGGED"].includes(review.status)) {
      throw new ApiError(400, `Review is not awaiting moderation (status: ${review.status})`);
    }

    const publishAt = computePublishAt();
    await prisma.$transaction([
      prisma.review.update({
        where: { id: review.id },
        data: { status: "APPROVED_DELAYED", publishAt },
      }),
      prisma.moderationLog.create({
        data: { reviewId: review.id, action: "approved", reason, moderator },
      }),
    ]);

    res.json({ id: review.id, status: "APPROVED_DELAYED", publishAt });
  })
);

moderationRouter.post(
  "/:id/reject",
  asyncHandler(async (req, res) => {
    const { reason, moderator } = decisionSchema.parse(req.body);
    const review = await prisma.review.findUnique({ where: { id: req.params.id } });
    if (!review) throw new ApiError(404, "Review not found");
    if (!["PENDING_MODERATION", "SCOPE_FLAGGED"].includes(review.status)) {
      throw new ApiError(400, `Review is not awaiting moderation (status: ${review.status})`);
    }

    await prisma.$transaction([
      prisma.review.update({ where: { id: review.id }, data: { status: "REJECTED" } }),
      prisma.moderationLog.create({
        data: { reviewId: review.id, action: "rejected", reason, moderator },
      }),
    ]);

    res.json({ id: review.id, status: "REJECTED" });
  })
);

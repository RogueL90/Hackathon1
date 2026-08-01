import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { asyncHandler, ApiError } from "../middleware/errorHandler";
import { runScreening } from "../services/screening.service";
import { checkAndIncrementCompanyRateLimit } from "../services/rateLimit.service";
import { verifySubmissionTicket } from "../utils/jwt";
import { promoteDuePublications } from "../services/publish.service";

export const reviewsRouter = Router();

const categoryInputSchema = z.object({
  tagId: z.string().uuid(),
  freeText: z.string().max(500).optional(),
});

const reviewInputSchema = z.object({
  departmentId: z.string().uuid(),
  text: z.string().min(150, "Please share at least 150 characters of detail.").max(1000),
  rating: z.number().int().min(1).max(5).optional(),
  categories: z.array(categoryInputSchema).min(1, "Select at least one category."),
  acknowledgedSmallTeam: z.boolean().optional().default(false),
  acknowledgedScope: z.boolean().optional().default(false),
});

async function buildCombinedText(text: string, categories: { tagId: string; freeText?: string }[]) {
  const tags = await prisma.categoryTag.findMany({ where: { id: { in: categories.map((c) => c.tagId) } } });
  const freeTextParts = categories.map((c) => c.freeText).filter(Boolean).join(" ");
  return { combinedText: `${text} ${freeTextParts}`.trim(), tags };
}

/**
 * Dry-run the screening pipeline without persisting anything, so the client
 * can show interstitials/warnings (small-team identifiability, scope
 * boundary) BEFORE the user commits to submitting (plan.md 5.2 / 5.3).
 */
reviewsRouter.post(
  "/precheck",
  asyncHandler(async (req, res) => {
    const input = reviewInputSchema.omit({ acknowledgedSmallTeam: true, acknowledgedScope: true }).parse(req.body);

    const department = await prisma.department.findUnique({ where: { id: input.departmentId } });
    if (!department) throw new ApiError(404, "Department not found");

    const { combinedText } = await buildCombinedText(input.text, input.categories);

    const result = runScreening({
      combinedText,
      departmentSizeEstimate: department.sizeEstimate,
      acknowledgedSmallTeam: false,
      acknowledgedScope: false,
    });

    res.json({
      canSubmit: !result.blocked,
      requiresSmallTeamAck: result.smallTeamWarning,
      requiresScopeAck: result.scopeFlagged,
      findings: result.findings,
      scopeResources: result.scopeFlagged
        ? {
            message:
              "This may be something HR, an employment attorney, or the EEOC can help with more directly.",
            links: [
              { label: "EEOC — File a Charge of Discrimination", url: "https://www.eeoc.gov/filing-charge-discrimination" },
              { label: "Find an employment attorney (NELA directory)", url: "https://www.nela.org/" },
            ],
          }
        : undefined,
    });
  })
);

/**
 * Submit a review. Requires a submission ticket obtained from POST
 * /auth/verify. The ticket is verified for signature/expiry/purpose and then
 * discarded — nothing links this review back to the verifying user.
 */
reviewsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const ticket = req.header("x-submission-ticket");
    if (!ticket) throw new ApiError(401, "Missing submission ticket. Verify your work email first.");

    let ticketPayload;
    try {
      ticketPayload = verifySubmissionTicket(ticket);
    } catch {
      throw new ApiError(401, "Invalid or expired submission ticket.");
    }

    const input = reviewInputSchema.parse(req.body);

    const department = await prisma.department.findUnique({ where: { id: input.departmentId } });
    if (!department) throw new ApiError(404, "Department not found");
    if (department.companyId !== ticketPayload.companyId) {
      throw new ApiError(400, "Submission ticket does not match this company's department.");
    }

    const rateLimit = await checkAndIncrementCompanyRateLimit(ticketPayload.companyId);
    if (!rateLimit.allowed) {
      throw new ApiError(429, "Daily review submission limit reached for this company. Try again tomorrow.");
    }

    const { combinedText, tags } = await buildCombinedText(input.text, input.categories);
    if (tags.length !== input.categories.length) {
      throw new ApiError(400, "One or more category tags are invalid.");
    }
    for (const c of input.categories) {
      const tag = tags.find((t) => t.id === c.tagId);
      if (tag?.isFreeText && !c.freeText?.trim()) {
        throw new ApiError(400, `Category "${tag.label}" requires accompanying free text.`);
      }
    }

    const screening = runScreening({
      combinedText,
      departmentSizeEstimate: department.sizeEstimate,
      acknowledgedSmallTeam: input.acknowledgedSmallTeam,
      acknowledgedScope: input.acknowledgedScope,
    });

    if (screening.blocked) {
      return res.status(422).json({
        error: "Review blocked by automated screening. Please remove identifying names and resubmit.",
        findings: screening.findings,
      });
    }

    if (screening.smallTeamWarning) {
      return res.status(409).json({
        error: "This department is small; your review may be identifiable. Resubmit with acknowledgedSmallTeam=true to continue.",
        findings: screening.findings,
      });
    }

    if (screening.scopeFlagged) {
      return res.status(409).json({
        error: "This may describe harassment/discrimination/safety issues rather than general climate.",
        findings: screening.findings,
        resources: {
          message: "This may be something HR, an employment attorney, or the EEOC can help with more directly.",
          links: [
            { label: "EEOC — File a Charge of Discrimination", url: "https://www.eeoc.gov/filing-charge-discrimination" },
            { label: "Find an employment attorney (NELA directory)", url: "https://www.nela.org/" },
          ],
        },
        note: "Resubmit with acknowledgedScope=true to still publish this as a general climate review (it will also be routed to moderation).",
      });
    }

    const review = await prisma.review.create({
      data: {
        companyId: ticketPayload.companyId,
        departmentId: input.departmentId,
        text: input.text,
        rating: input.rating,
        verifiedFlag: true,
        acknowledgedSmallTeam: input.acknowledgedSmallTeam,
        acknowledgedScope: input.acknowledgedScope,
        status: input.acknowledgedScope ? "SCOPE_FLAGGED" : "PENDING_MODERATION",
        screenFlags: JSON.stringify(screening.findings),
        categories: {
          create: input.categories.map((c) => ({ tagId: c.tagId, freeText: c.freeText })),
        },
      },
    });

    res.status(201).json({
      id: review.id,
      status: review.status,
      message:
        review.status === "SCOPE_FLAGGED"
          ? "Submitted for moderation with a scope-boundary flag. It will not appear publicly unless approved."
          : "Submitted for moderation. It will appear publicly after approval and a randomized delay.",
    });
  })
);

const listQuerySchema = z.object({
  companyId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  categoryKey: z.string().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});

/** Public, published-only review feed with filters. */
reviewsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    await promoteDuePublications();
    const { companyId, departmentId, categoryKey, page, pageSize } = listQuerySchema.parse(req.query);

    const where: any = { status: "PUBLISHED" };
    if (companyId) where.companyId = companyId;
    if (departmentId) where.departmentId = departmentId;
    if (categoryKey) where.categories = { some: { tag: { key: categoryKey } } };

    const [total, reviews] = await Promise.all([
      prisma.review.count({ where }),
      prisma.review.findMany({
        where,
        include: {
          categories: { include: { tag: true } },
          department: true,
          company: { select: { name: true } },
        },
        orderBy: { publishedAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({
      total,
      page,
      pageSize,
      reviews: reviews.map((r) => ({
        id: r.id,
        companyName: r.company.name,
        departmentName: r.department.name,
        text: r.text,
        rating: r.rating,
        categories: r.categories.map((c) => ({ label: c.tag.label, freeText: c.freeText ?? undefined })),
        publishedAt: r.publishedAt,
      })),
    });
  })
);

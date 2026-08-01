import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { asyncHandler, ApiError } from "../middleware/errorHandler";
import { getCompanyAggregate, getDepartmentTrend } from "../services/aggregate.service";
import { promoteDuePublications } from "../services/publish.service";

export const companiesRouter = Router();

companiesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const companies = await prisma.company.findMany({
      where: search ? { name: { contains: search } } : undefined,
      orderBy: { name: "asc" },
    });
    res.json(companies);
  })
);

const createCompanySchema = z.object({
  name: z.string().min(1),
  industry: z.string().min(1),
  size: z.string().min(1),
  domains: z.string().min(1), // comma-separated
});

companiesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const data = createCompanySchema.parse(req.body);
    const company = await prisma.company.create({ data });
    res.status(201).json(company);
  })
);

companiesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const company = await prisma.company.findUnique({
      where: { id: req.params.id },
      include: { departments: true },
    });
    if (!company) throw new ApiError(404, "Company not found");
    res.json(company);
  })
);

companiesRouter.get(
  "/:id/departments",
  asyncHandler(async (req, res) => {
    const departments = await prisma.department.findMany({ where: { companyId: req.params.id } });
    res.json(departments);
  })
);

const createDepartmentSchema = z.object({
  name: z.string().min(1),
  sizeEstimate: z.number().int().positive().optional(),
});

companiesRouter.post(
  "/:id/departments",
  asyncHandler(async (req, res) => {
    const data = createDepartmentSchema.parse(req.body);
    const department = await prisma.department.create({
      data: { ...data, companyId: req.params.id },
    });
    res.status(201).json(department);
  })
);

/** Department-level aggregate climate scores + top categories. */
companiesRouter.get(
  "/:id/aggregate",
  asyncHandler(async (req, res) => {
    await promoteDuePublications();
    const aggregate = await getCompanyAggregate(req.params.id);
    res.json(aggregate);
  })
);

companiesRouter.get(
  "/departments/:departmentId/trend",
  asyncHandler(async (req, res) => {
    await promoteDuePublications();
    const months = req.query.months ? Number(req.query.months) : 6;
    const trend = await getDepartmentTrend(req.params.departmentId, months);
    res.json(trend);
  })
);

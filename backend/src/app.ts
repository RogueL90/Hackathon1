import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { authRouter } from "./routes/auth.routes";
import { companiesRouter } from "./routes/companies.routes";
import { categoriesRouter } from "./routes/categories.routes";
import { reviewsRouter } from "./routes/reviews.routes";
import { moderationRouter } from "./routes/moderation.routes";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: "100kb" }));

  // General-purpose IP rate limit as a first line of defense; the
  // per-company daily cap in rateLimit.service.ts is the primary control.
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 300,
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.get("/health", (_req, res) => res.json({ status: "ok" }));

  app.use("/auth", authRouter);
  app.use("/companies", companiesRouter);
  app.use("/categories", categoriesRouter);
  app.use("/reviews", reviewsRouter);
  app.use("/moderation", moderationRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

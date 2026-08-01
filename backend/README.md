# Workplace Climate Review Platform — Backend

Implements the API described in `../plan.md`: anonymous, verified workplace
climate reviews organized by company/department, with trust & safety
screening, moderation, and delayed publishing.

Stack: Node.js + TypeScript + Express + Prisma + SQLite (zero-config for a
hackathon; swap the Prisma datasource for Postgres in production).

## Setup

```bash
cd backend
cp .env.example .env
npm run setup   # installs deps, runs migrations, seeds sample data
npm run dev     # starts the API on http://localhost:4000
```

`npm run setup` seeds 3 sample companies, the controlled department
vocabulary, and the starter category taxonomy.

## Architecture notes

- **Anonymity**: `Review` rows have no foreign key to `User`. Verifying a
  work email (`POST /auth/request-verification` → `POST /auth/verify`)
  returns a short-lived, stateless "submission ticket" (JWT) that proves
  verification without ever being persisted alongside the review. See
  `src/utils/jwt.ts` and `prisma/schema.prisma` header comment.
- **Screening pipeline** (`src/services/screening.service.ts`): regex-based
  named-individual detection (hard block), harassment/discrimination/safety
  keyword detection (routes to HR/EEOC resources + moderation), and a
  small-team identifiability warning based on `Department.sizeEstimate`.
  `POST /reviews/precheck` lets a client dry-run this before final submit.
- **Delayed publishing** (`src/services/publish.service.ts`): approved
  reviews get a randomized 1-72h delay before becoming publicly visible, to
  prevent timing-based deanonymization. A background sweep promotes due
  reviews every 60s (and opportunistically before reads).
- **Rate limiting**: a per-company daily submission counter
  (`SubmissionCounter`) plus a general IP-based limiter in `src/app.ts`.
- **Moderation**: `src/routes/moderation.routes.ts`, protected by a shared
  secret header (`x-moderator-key`) — replace with real staff auth before
  shipping.

## API overview

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/auth/request-verification` | Send verification email (work email + companyId) |
| POST | `/auth/verify` | Redeem token, get a one-time submission ticket |
| GET | `/companies` | List/search companies |
| POST | `/companies` | Create a company |
| GET | `/companies/:id` | Company + departments |
| GET | `/companies/:id/departments` | List departments |
| POST | `/companies/:id/departments` | Add a department |
| GET | `/companies/:id/aggregate` | Department-level climate scores + top categories |
| GET | `/companies/departments/:departmentId/trend` | Monthly trend for a department |
| GET | `/categories` | Category taxonomy |
| POST | `/reviews/precheck` | Dry-run screening, get warnings/interstitials |
| POST | `/reviews` | Submit a review (requires `x-submission-ticket` header) |
| GET | `/reviews` | Browse published reviews (filters: companyId, departmentId, categoryKey) |
| GET | `/moderation/queue` | Pending/scope-flagged reviews (requires `x-moderator-key`) |
| POST | `/moderation/:id/approve` | Approve → enters randomized publish delay |
| POST | `/moderation/:id/reject` | Reject |

## Example flow

```bash
# 1. List seeded companies to get an id
curl http://localhost:4000/companies

# 2. Request verification (domain must match company's `domains` field)
curl -X POST http://localhost:4000/auth/request-verification \
  -H 'Content-Type: application/json' \
  -d '{"email":"jane@acme.com","companyId":"<companyId>"}'
# Check server logs for the mocked email link/token

# 3. Verify with the token from the logs
curl -X POST http://localhost:4000/auth/verify \
  -H 'Content-Type: application/json' \
  -d '{"token":"<token>","companyId":"<companyId>"}'
# => { submissionTicket: "<jwt>" }

# 4. Precheck a draft review
curl -X POST http://localhost:4000/reviews/precheck \
  -H 'Content-Type: application/json' \
  -d '{"departmentId":"<departmentId>","text":"...150+ chars...","categories":[{"tagId":"<tagId>"}]}'

# 5. Submit
curl -X POST http://localhost:4000/reviews \
  -H 'Content-Type: application/json' \
  -H 'x-submission-ticket: <jwt from step 3>' \
  -d '{"departmentId":"<departmentId>","text":"...","categories":[{"tagId":"<tagId>"}]}'

# 6. Moderate
curl http://localhost:4000/moderation/queue -H 'x-moderator-key: <MODERATOR_API_KEY>'
curl -X POST http://localhost:4000/moderation/<reviewId>/approve \
  -H 'x-moderator-key: <MODERATOR_API_KEY>' -H 'Content-Type: application/json' -d '{}'

# 7. Browse (only visible after the randomized delay elapses)
curl "http://localhost:4000/reviews?companyId=<companyId>"
```

## Known simplifications (hackathon scope, call out before real launch)

- Named-individual detection and harassment/discrimination detection are
  regex heuristics, not ML — expect false positives/negatives.
- Moderator auth is a single shared secret, not per-user staff accounts.
- No Section 230 / ToS legal review has been done — see `plan.md` 5.2.

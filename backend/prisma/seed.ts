import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Controlled vocabulary (plan.md 3.1) — reduces identifiability/legal risk
// vs. free-text department entry.
const CONTROLLED_DEPARTMENTS = [
  "Engineering",
  "Product",
  "Design",
  "Sales",
  "Marketing",
  "Customer Support",
  "People/HR",
  "Finance",
  "Legal",
  "Operations",
];

// Starter category taxonomy (plan.md 3.2).
const CATEGORY_TAGS: { key: string; label: string; isFreeText?: boolean }[] = [
  { key: "talked_over", label: "Talked over / interrupted" },
  { key: "credit_taken", label: "Ideas dismissed then credited to someone else" },
  { key: "assumed_junior", label: "Assumed to be junior / non-technical" },
  { key: "excluded_networks", label: "Excluded from informal networks (lunches, after-work events)" },
  { key: "tone_policing", label: "Tone policing (\"you seem emotional\")" },
  { key: "appearance_comments", label: "Appearance-based comments" },
  { key: "office_housework", label: "Office-housework assumptions (notetaking, planning parties)" },
  { key: "other", label: "Other", isFreeText: true },
];

// All companies below are entirely fictitious — no resemblance to real
// employers is intended. Used to demo the product without real-world risk.
const COMPANIES = [
  {
    name: "Acme Robotics",
    industry: "Manufacturing / Robotics",
    size: "1000+",
    domains: "acme.com,acmerobotics.com",
  },
  {
    name: "Northwind Analytics",
    industry: "Software / Data",
    size: "201-1000",
    domains: "northwind.io",
  },
  {
    name: "Brightpath Health",
    industry: "Healthcare",
    size: "51-200",
    domains: "brightpathhealth.com",
  },
  {
    name: "Vertex Dynamics",
    industry: "Aerospace / Defense",
    size: "1000+",
    domains: "vertexdynamics.com",
  },
  {
    name: "Lumen Financial Group",
    industry: "Finance / Banking",
    size: "201-1000",
    domains: "lumenfg.com",
  },
  {
    name: "Cascade Foods Co.",
    industry: "Consumer Goods / Food",
    size: "51-200",
    domains: "cascadefoods.com",
  },
  {
    name: "Pinnacle Consulting Group",
    industry: "Professional Services / Consulting",
    size: "1000+",
    domains: "pinnacleconsulting.com",
  },
  {
    name: "Everline University",
    industry: "Higher Education",
    size: "1000+",
    domains: "everline.edu",
  },
];

// Narrative pool keyed by category so seeded reviews read naturally.
// Kept within the 150-1000 char guidance from plan.md 2.1.
const NARRATIVES: Record<string, string[]> = {
  talked_over: [
    "I've noticed a pattern in our team meetings where my points get talked over, then someone repeats basically the same idea a few minutes later and it lands fine. It's happened enough times that I've started writing things down in the chat instead of saying them out loud.",
    "In planning sessions, I regularly get interrupted mid-sentence, especially by folks more senior than me. It's not malicious, I think, but it adds up over a year of sprints.",
  ],
  credit_taken: [
    "I proposed a process change in a 1:1 that got waved off as 'not quite the right fit right now.' Two months later a teammate pitched an almost identical idea in a group setting and it was adopted immediately, with credit going to them.",
    "Worked on a proposal for weeks, shared a draft with a colleague for feedback, and then watched them present a lightly reworded version to leadership as their own initiative. Nobody clarified the origin afterward.",
  ],
  assumed_junior: [
    "New clients and even some internal partners regularly assume I'm the coordinator or note-taker rather than the lead on the project, despite my title being on every doc and email thread.",
    "I get asked 'so are you shadowing someone today?' more often than I'd like to admit, even after being on the team for over two years.",
  ],
  excluded_networks: [
    "A lot of real decisions seem to happen at after-work drinks or golf outings that I only hear about after the fact. I've tried joining a couple times but the invites just don't come consistently.",
    "There's an informal group chat where a lot of casual planning and venting happens; I only found out about it existed by accident, months after joining the team.",
  ],
  tone_policing: [
    "When I pushed back firmly on a timeline that felt unrealistic, I was told afterward that I 'came across a little intense' — a male colleague raised the same concern more bluntly in the same meeting and got no such feedback.",
    "I've been told more than once to 'soften my delivery' in performance conversations, even when the substance of what I said matched what other people on the team say regularly.",
  ],
  appearance_comments: [
    "Comments about my haircut, outfit choices, or 'looking tired today' come up in casual conversation far more than any comparable comments toward my male peers.",
    "During a client meeting, a coworker complimented my appearance instead of my presentation, in front of the client. It felt minor in the moment but keeps happening in different forms.",
  ],
  office_housework: [
    "I'm consistently the one asked to take notes, order food, or organize team celebrations, even when it's not part of my role and others on the team have bandwidth too.",
    "Every team offsite, I end up owning the logistics — venue, catering, gift cards — without ever being asked if I want to. It's treated as a given.",
  ],
  other: [
    "Overall the day-to-day work is fine, but there's a subtle pattern where my ideas get more scrutiny in review than similar ideas from peers. Hard to pin to one incident, but consistent over time.",
    "Nothing dramatic to report, just a steady low hum of being slightly overlooked in credit and visibility compared to teammates doing similar work.",
  ],
};

const CATEGORY_KEYS = Object.keys(NARRATIVES);

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomPastDate(maxDaysAgo: number): Date {
  const daysAgo = Math.floor(Math.random() * maxDaysAgo);
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d;
}

async function seedReviewsForDepartment(companyId: string, departmentId: string, count: number) {
  const tags = await prisma.categoryTag.findMany();
  const tagByKey = new Map(tags.map((t) => [t.key, t]));

  for (let i = 0; i < count; i++) {
    const categoryKey = pick(CATEGORY_KEYS);
    const tag = tagByKey.get(categoryKey);
    if (!tag) continue;

    const publishedAt = randomPastDate(180);
    const rating = 1 + Math.floor(Math.random() * 5);

    const review = await prisma.review.create({
      data: {
        companyId,
        departmentId,
        text: pick(NARRATIVES[categoryKey]),
        rating,
        status: "PUBLISHED",
        verifiedFlag: true,
        createdAt: publishedAt,
        publishedAt,
      },
    });

    await prisma.reviewCategory.create({
      data: {
        reviewId: review.id,
        tagId: tag.id,
        freeText: tag.isFreeText ? pick(NARRATIVES.other) : null,
      },
    });
  }
}

async function main() {
  for (const tag of CATEGORY_TAGS) {
    await prisma.categoryTag.upsert({
      where: { key: tag.key },
      create: tag,
      update: { label: tag.label, isFreeText: tag.isFreeText ?? false },
    });
  }

  let totalReviews = 0;

  for (const c of COMPANIES) {
    const company = await prisma.company.upsert({
      where: { name: c.name },
      create: c,
      update: c,
    });

    for (const deptName of CONTROLLED_DEPARTMENTS) {
      const department = await prisma.department.upsert({
        where: { companyId_name: { companyId: company.id, name: deptName } },
        create: {
          companyId: company.id,
          name: deptName,
          // Small-team warning demo: make one department tiny on one company.
          sizeEstimate: deptName === "People/HR" ? 3 : 50,
        },
        update: {},
      });

      // Only seed fake reviews if this department has none yet, so re-running
      // the seed doesn't keep piling on duplicates.
      const existing = await prisma.review.count({ where: { departmentId: department.id } });
      if (existing === 0) {
        const count = 2 + Math.floor(Math.random() * 3); // 2-4 reviews per department
        await seedReviewsForDepartment(company.id, department.id, count);
        totalReviews += count;
      }
    }
  }

  // eslint-disable-next-line no-console
  console.log("Seed complete:", {
    companies: COMPANIES.length,
    departmentsPerCompany: CONTROLLED_DEPARTMENTS.length,
    categoryTags: CATEGORY_TAGS.length,
    reviewsCreated: totalReviews,
  });
}

main()
  .catch((e) => {
    // eslint-disable-next-line no-console
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

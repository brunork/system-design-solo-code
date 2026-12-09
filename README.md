
# System Design for Solo Developers

### Build Scalable Software Without Overengineering

<p>
  <a href="https://www.amazon.com/dp/B0HTS5NZJ6">
    <img src="cover.jpg" alt="System Design for Solo Developers — Book Cover" width="320" />
  </a>
</p>

<p>
  <a href="https://www.amazon.com/dp/B0HTS5NZJ6">
    <strong>📘 Get the Book on Amazon</strong>
  </a>
</p>

**A practical guide to designing, building, and scaling reliable software — without unnecessary complexity.**

Building software alone doesn't mean you have to build fragile systems. And building scalable software doesn't mean you need enterprise-level architecture from day one.

*System Design for Solo Developers* is a practical guide for independent developers, indie hackers, and technical founders who want to make smarter architectural decisions at every stage of their products.

Whether you're launching your first SaaS, evolving a growing application, or building products with AI-powered development tools, this book helps you understand what matters, what doesn't, and when to introduce complexity.

## What You'll Learn

- **Software Architecture:** Choose the right architecture for your product and its stage of growth.
- **Monoliths & SaaS:** Build maintainable systems without premature microservices.
- **Data & Infrastructure:** Make informed decisions about databases, storage, APIs, and infrastructure.
- **Authentication & Background Jobs:** Design essential backend components reliably.
- **Reliability & Observability:** Monitor, debug, and improve production systems.
- **Performance & Scaling:** Understand caching, bottlenecks, infrastructure costs, and scaling strategies.
- **Architectural Evolution:** Learn how to evolve your system as your product grows.

## Who Is This Book For?

- Solo developers and independent software engineers.
- Indie hackers and SaaS founders.
- Full-stack developers building products end-to-end.
- Freelancers responsible for architectural decisions.
- Developers leveraging AI coding assistants to build software faster.

## The Philosophy

> Build for where you are. Design for where you're going.

Good architecture isn't about choosing the most sophisticated technology or following enterprise patterns blindly.

It's about understanding trade-offs, reducing unnecessary complexity, and making decisions that keep your software reliable, maintainable, and ready to evolve.

## Get the Book

Available on Amazon across multiple international marketplaces.

<p align="center">
  <a href="https://www.amazon.com/dp/B0HTS5NZJ6">
    <img src="https://img.shields.io/badge/Read%20on-Amazon-orange?style=for-the-badge&logo=amazon" alt="Get the book on Amazon" />
  </a>
</p>

**[Get your copy on Amazon →](https://www.amazon.com/dp/B0HTS5NZJ6)**

---

*Written for developers who build, ship, and own their software.*


# Companion code: System Design for Solo Developers

The Tidings code used in the book's examples. Every script here was executed for the book
with PostgreSQL 18.7 and Node.js 22 (December 2026).

## Setup
    npm install
    export DATABASE_URL='postgres://user@localhost:5432/tidings' SESSION_SECRET=<32+ chars> PUBLIC_BASE_URL=http://localhost:3000
    for f in migrations/00*.sql; do psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f "$f"; done
    psql "$DATABASE_URL" -f scripts/ch06-seed.sql   # 100,000 test entries

Migrations 002–004 come with scripts/backfill-entry-slugs.sql, which must run between 002 and 003.
scripts/ch07-rls.sql is an illustrative demo; it's not part of the migration chain.
ch09 tests need: CREATE TABLE fake_outbox (id bigint GENERATED ALWAYS AS IDENTITY, idempotency_key text NOT NULL, recipient text NOT NULL, at timestamptz DEFAULT now());

## Scripts by chapter
| Chapter | Script | What it shows |
|---|---|---|
| 3 | scripts/ch03-health-check.ts | Readiness check: 200 healthy, 503 when the DB is unreachable |
| 4 | scripts/check-boundaries.ts | Module boundary fitness function |
| 6 | scripts/ch06-seed.sql, migrations 001–004 | Constraints, EXPLAIN before/after, expand/contract |
| 7 | scripts/ch07-access-test.ts, scripts/ch07-rls.sql | Sessions, permissions, tenant scoping, RLS |
| 8 | scripts/ch08-test.ts | Webhook verification and idempotent storage; outbound retries |
| 9 | scripts/ch09-fanout-test.ts, scripts/ch09-naive-test.ts | Fan-out under failures and a killed worker; naive comparison |
| 10 | scripts/ch10-loader-test.mjs | Widget loader under five failure modes |
| 11 | scripts/ch11-test.ts | Correlated logs; queue metrics |
| 12 | scripts/ch12-connections.ts, scripts/ch12-ratelimit-test.ts | Connection exhaustion vs pool; rate limiting |
| 13 | scripts/ch13-test.ts | Widget read model, cache headers, ETag/304 |
| 14 | scripts/fitness-widget-contract.ts | Public contract fitness function |

Run TypeScript scripts with `npx tsx <script>`. Type-check everything with `npx tsc -p .`.

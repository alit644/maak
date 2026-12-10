# AGENTS.md — معك (Maak)

> Project-specific working rules for AI agents. **Always read this file and `handoff.md` first before changing any code.**

## 1. Project Overview
- **What it does:** تطبيق ويب عربي (`PWA` — `RTL`) مساند لمرضى **السكري (إنسولين) + ارتفاع الضغط + قصور الكلى بدون غسيل (`CKD Stages 3–4`)** ومرافقيهم. يجيب بسرعة عن *"هل أقدر آكل هذا؟ وكم؟"* في **المطبخ الشامي** بمقاييس البيت عبر محرّك قواعد حتمي (`0 AI` في الـ MVP)، مع سجل الوجبات والسكر والضغط وتقرير زيارة الطبيب.
- **Stack:** Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, PostgreSQL (Neon), Drizzle ORM, Better Auth, Zod, Vitest.
- **Current status:** Read `handoff.md` and `docs/features.md` for what is done and what is next.

## 2. Source of Truth (`docs/`)
Read the relevant docs before making changes. If a change contradicts them, stop and propose updating the doc first:
- `handoff.md` — concise session handoff, current phase, and exact next step
- `docs/requirements.md` — problem, primary persona, roles, FR/NFR, MVP scope
- `docs/architecture.md` — tech stack, ERD, APIs, auth, security, testing strategy
- `docs/ui-ux.md` — user flows, 9 MVP screens, senior-first RTL visual tokens, states
- `docs/features.md` — ordered vertical-slice backlog (`F1`–`F7`), acceptance criteria, progress
- `docs/decisions.md` — Architecture Decision Records (`ADR-001` to `ADR-004`)

## 3. Common Commands
- Package manager: `pnpm` (`pnpm@12.21.0`)
- Dev server: `pnpm dev`
- Lint: `pnpm lint`
- Typecheck: `pnpm typecheck`
- Tests: `pnpm test`
- Build: `pnpm build`
- DB generate migration: `pnpm db:generate`
- DB apply migration: `pnpm db:migrate`

## 4. Non-Negotiable Medical & Security Conventions
- **Never calculate, suggest, or modify insulin or medication doses** anywhere in code or copy.
- **Pre-dialysis CKD only in v1:** keep `is_dialysis = false` guardrail intact.
- **Zero-AI Core:** the dietary rules engine (`features/rules-engine/`) must remain 100% deterministic pure TypeScript with zero AI dependency.
- **Server-side authorization:** enforce Caregiver vs Patient permissions on every Route Handler / Server Action; never trust client-supplied `patientId`.
- **Feature structure:** feature code lives under `features/<feature-name>/`; App Router routes live under `app/`; Drizzle schema & migrations live under `db/`.
- **Validation & secrets:** validate all server inputs with Zod; never commit `.env` or secrets (update `.env.example` for new env vars).
- **Workflow:** use Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`). Every feature must have tests and pass `lint`, `typecheck`, `test`, and `build` before pushing.

---

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

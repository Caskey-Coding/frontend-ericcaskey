# frontend-ericcaskey

Source repository for [ericcaskey.com](https://ericcaskey.com), Eric Caskey's personal site. Built as a static Next.js export hosted on Amazon S3 and CloudFront, with no server runtime or API routes.

## Scope and sibling repositories

- **`frontend-ericcaskey` (this repo):** Owns `ericcaskey.com` (`/`, `/about`, `/work`, `/writing`, `/contact`, `/privacy`, plus static `/og.png`, the route cards `/og/about.png`, `/og/work.png` and `/og/writing.png`, and `/sitemap.xml`).
- **`caskeycoding.com`:** Hosts the engineering blog and case studies. At build time, `/writing` joins curated slugs in `content/writing-shelf.yaml` against `caskeycoding.com`'s published `blog-index.json` feed, and outbound links use `CrossSiteLink` to preserve theme handoff.
- **`caskey-design-system`:** Shared cross-domain visual contract across `ericcaskey.com` and `caskeycoding.com`. Tokens live directly in `src/app/globals.css` (no `tailwind.config.*`).
- **`caskeycoding-specs`:** Canonical home for strategic specs, copy rules, architecture decisions, and platform security policies (see [`specs/README.md`](./specs/README.md)).
- **`ai-blog-infra`:** AWS CDK infrastructure for hosting and the `ericcaskey-contact` HTTP API (`ContactFn`) backing the contact form.

## Tech stack

- **Runtime / toolchain:** Node.js 20 (`.nvmrc`), Python 3 (validation scripts), `just` (task runner)
- **Framework:** Next.js 16 (`output: 'export'`, `trailingSlash: false`, `images: { unoptimized: true }`), React 19, TypeScript 6
- **Styling:** Tailwind CSS v4 via `@tailwindcss/postcss` with CSS custom properties in `src/app/globals.css`
- **Testing & quality:** ESLint 9 (`eslint-config-next` flat config), Node test runner (`node --test`), Playwright (desktop Chromium + 375px mobile overflow), Lighthouse CI, Gitleaks

## Directory map

```text
.
├── src/
│   ├── app/              # App Router pages (/, /about, /work, /writing, /contact, /privacy),
│   │                     # layout.tsx, globals.css, sitemap.ts, og.png/ and og/*.png/ routes, components/, lib/
│   └── data/             # Generated writing shelf data (writing-shelf.json)
├── content/              # Curated writing-shelf.yaml, feed snapshot fallback, sitemap date fallback
├── public/               # Static assets, favicons, marks, robots.txt, llms.txt, llms-full.txt
├── assets/               # Bundled fonts (fonts/) and OG card plates (og/)
├── scripts/              # Build prep (derive-last-modified, fetch-writing-feed), local precheck,
│                         # safe S3/CloudFront uploader (deploy.mjs/deploy.sh), asset & voice/NDA scans
├── tests/                # Playwright E2E (tests/e2e/), brand/copy guard (tests/brand/),
│                         # deploy tests (tests/deploy.test.mjs), rollback tests (test_rollback_safety.py)
├── specs/                # Repo-local spec pointers (specs/README.md)
└── .github/              # Workflows (PR validation, deploy, rollback, Lighthouse, secret scan, review)
                          # and healthcheck scripts (.github/scripts/)
```

## Local development

Prerequisites: Node.js 20 (matching `.nvmrc`) and Python 3 (for asset, rollback, NDA, and voice checks). `just` is optional.

```bash
npm ci
npm run dev
```

`npm run dev` runs `predev` (`scripts/derive-last-modified.mjs`) to generate `src/generated/last-modified.json`, then starts `next dev`.

## Environment variables

No `.env*` files are committed (`.env*.local` is gitignored). Variables read by the app, scripts, tests, and workflows:

| Variable | Scope | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_CONTACT_API_URL` | Build / deploy | Optional for local dev and PR builds; **required** for production builds/deploys. Inlined into `ContactForm.tsx` at build time and verified in `out/_next/static/`. |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Build (optional) | Overrides the GA4 measurement ID in `src/app/layout.tsx` when set. |
| `WRITING_FEED_URL` | Prebuild (optional) | Overrides the JSON feed URL fetched by `scripts/fetch-writing-feed.mjs` (falls back to `content/writing-shelf.snapshot.json` if unreachable). |
| `BASE_URL` | Playwright E2E (optional) | Target URL for `playwright.config.ts`; defaults to `http://localhost:3000` serving `out/`. |
| `CLOUDFRONT_DISTRIBUTION_ID` | Deploy / rollback | Required by `scripts/deploy.sh`, `scripts/deploy.mjs`, and deploy/rollback workflows for CloudFront invalidation. |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` | Deploy / rollback | AWS credentials and region (`us-east-1` in workflows) for S3 sync and CloudFront invalidation. |
| `DISCORD_WEBHOOK_URL` | Deploy / rollback CI | Webhook used by `deploy-production.yml` and `rollback.yml` for status notifications. |
| `CLAUDE_CODE_OAUTH_TOKEN` | PR review CI | Token used by `claude-review.yml`. |
| `CI_PAUSED` | Org Actions variable | When `true`, skips metered PR CI jobs (does not gate `deploy-production.yml`). |

## Commands

Run the local pre-push gate before pushing to catch issues without burning GitHub Actions minutes:

```bash
bash scripts/precheck.sh
```

`scripts/precheck.sh` runs the public asset guard, rollback safety tests, deployment safety tests, lint, typecheck, and static export build.

### npm scripts (`package.json`)

- `npm run dev`: Start the Next.js development server
- `npm run build`: Run `prebuild` (`derive-last-modified.mjs` + `fetch-writing-feed.mjs`) and build the static export into `out/`, then run `postbuild` (`flatten-segment-paths.mjs`), which renames the nested `__next.*` segment prefetch files a Windows export writes into the flat layout Linux produces (no change when the export is already flat)
- `npm run lint`: Run ESLint and `node --test tests/brand/retiredFraming.test.mjs tests/flatten-segment-paths.test.mjs tests/ci/claudeReviewTriggers.test.mjs`
- `npm run typecheck`: Generate `last-modified.json` and run `tsc --noEmit`
- `npm run test:e2e`: Run Playwright E2E tests against `out/` (install Chromium first with `npm run test:e2e:install`)

### `justfile` recipes

- `just nda-scan` / `just voice-scan`: Run `scripts/voice_scan.py` for the `frontend-nda` and `voice` profiles
- `just public-assets`: Run `scripts/check-public-assets.py` (size + GPS EXIF check)
- `just rollback-safety`: Run `python tests/test_rollback_safety.py`
- `just deploy-tests`: Run `node --test tests/deploy.test.mjs`
- `just lint` / `just typecheck` / `just build` / `just e2e`: Wrappers around the corresponding `npm` scripts
- `just audit`: Run `npm audit --omit=dev --audit-level=high`

## CI and deployment

- **Pull requests:** `.github/workflows/pr-validation.yml` runs NDA/voice scans, public asset checks, rollback and deploy tests, lint, typecheck, static export build, Playwright E2E, and an advisory `npm audit`. Separate workflows run Lighthouse CI (`lighthouse.yml`, config in `lighthouserc.json`), Gitleaks (`secret-scan.yml`), and on-demand PR review (`claude-review.yml`, run by commenting `@claude` on a PR or by manual `workflow_dispatch` with a PR number).
- **Production deploy:** Merges to `main` (or manual `workflow_dispatch`) trigger `.github/workflows/deploy-production.yml`, which asserts `NEXT_PUBLIC_CONTACT_API_URL` is configured and baked into `out/_next/static/`, validates and syncs `out/` to `s3://ericcaskey.com` via `scripts/deploy.mjs`, invalidates CloudFront and waits for completion, verifies live routes and assets, runs `.github/scripts/healthcheck.sh`, creates a GitHub Release, and posts to Discord.
- **Rollback:** `.github/workflows/rollback.yml` (`workflow_dispatch` with `ref` and `reason`) rebuilds a target Git ref under current safety controls, deploys to S3/CloudFront, and verifies via `.github/scripts/rollback-healthcheck.sh`.
- **Local deploy fallback:** If GitHub Actions is unavailable, export `CLOUDFRONT_DISTRIBUTION_ID` and `NEXT_PUBLIC_CONTACT_API_URL` with AWS credentials configured and run `bash scripts/deploy.sh` (details in [`AGENTS.md`](./AGENTS.md)).

## Related docs

- [`AGENTS.md`](./AGENTS.md): Precheck workflow, `CI_PAUSED` kill switch, local deploy fallback, and contact API setup
- [`CLAUDE.md`](./CLAUDE.md): Repo hard rules, static-export constraints, and spec routing table
- [`SECURITY.md`](./SECURITY.md): Vulnerability reporting and platform security policy link
- [`specs/README.md`](./specs/README.md): Local spec conventions and index into `caskeycoding-specs`

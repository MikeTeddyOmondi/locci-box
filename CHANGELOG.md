# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.6.0] - 2026-12-04

### Changed

- **CLI: environment variables override the default profile**: `LOCCIBOX_API_URL` and `LOCCIBOX_API_KEY` now replace the default profile's URL and key, each on its own, and `LOCCIBOX_PROFILE` picks the profile. Before, a saved profile always won and the variables were read only with no config at all, so the MCP config that `loccibox mcp config` prints (which passes them as `env`) silently used whatever profile was the default. `--profile <name>` still means that profile exactly. A login token is kept only while the URL is the profile's own, and `loccibox login` saves it only to that profile.
- **CLI: `mcp start` and `mcp config` take `--profile`**; a profile that isn't saved is an error.
- **Console overview: "Boxes Running Now"** lists the boxes that are up (name or id, language, last use), each with Stop, and links to its Code project or to Boxes. Before, "Running now" listed one-off sandbox runs, which last seconds, so it was empty while a box ran. "Recent runs" is now **"Recent Scratch Runs"** and shows the last 10; the language chart still counts every recent run.

### Fixed

- **CLI: readable API errors**: a response that is not JSON now says which server answered and the HTTP status, with a hint for Cloudflare 52x errors (the server behind it is down or its tunnel is not running) and gateway errors, instead of `JSON Parse error: Unrecognized token '<'`. A failed connection names the server and the cause, such as `ENOTFOUND`, instead of `fetch failed`.
- **Console: one lost packet no longer fails a request to Locci Auth**: Node gives each of a host's addresses 250 ms to connect, and the production container has no IPv6, so when a SYN to one of auth.locci.cloud's two IPv4 addresses was lost (resent only after a second) the request failed with `ETIMEDOUT`. The production logs show 24 of these between Nov 27 and Dec 3, seen as "Could not reach Locci Auth" on the API keys page. The console now allows 2.5 s per address (`setDefaultAutoSelectFamilyAttemptTimeout` in `web/src/hooks.server.ts`), for every outgoing request.
- **Console: the API keys page reaches Locci Auth the way sign-in does**: it went straight to the public issuer URL, skipping `LOCCI_AUTH_INTERNAL_ORIGIN`. Requests to the issuer now share one helper (`issuerFetch` in `web/src/lib/server/locci-auth.ts`) that follows the internal origin and retries a GET once when no answer came. The error names the cause (`ECONNREFUSED`, `ENOTFOUND`, ...) and offers Retry; a session Locci Auth refuses (401) says so and offers Sign in again, where before it showed as a 502 with the issuer's raw text.

## [1.5.0] - 2026-11-27

### Added

- **A landing page at `/` again**: signed-out visitors get the marketing page the React console had (main's `web/src/routes/index.tsx`: hero, three features, the CLI with its Docker command and binaries, footer), redone in the console's theme with light and dark modes; signed-in users still go to the dashboard. Claims that no longer held were left out (the demo login, "SOC2 Type II", "V2.0", the status line, links to `#`), and the features describe agent boxes, microVM isolation and the MCP tools. New `web/src/routes/+page.svelte`. Before, the SvelteKit console sent everyone without a session straight to `/login`.
- **The editor checks TypeScript with the project's tsconfig.json**: a Node project's `tsconfig.json` (or `jsconfig.json`, comments and trailing commas allowed) sets the editor's TypeScript checker, read when the project opens, when the file is saved and after terminal commands. Flags such as `strict`, `allowImportingTsExtensions` and `verbatimModuleSyntax`, plus `target`, `jsx`, `moduleDetection`, `baseUrl` and `paths`, are taken; `module`/`moduleResolution` `node16` to `nodenext` are checked as ESNext with bundler resolution (the browser has no package.json to tell ESM from CommonJS); `lib`, `types` and output settings are left to the box. As with tsc, JavaScript is type checked only with `checkJs`. Leaving the project puts the defaults back. Before, the checker ignored tsconfig.json, so `import "./x.ts"` was an error even with `allowImportingTsExtensions`.
- **Terminals ask before killing a running command**: the box shell (console terminal and `loccibox box shell`) loads shell integration as VS Code does: bash prints OSC 633;C with the command line when a command starts and OSC 633;D when its prompt is back, from an rcfile that sources `~/.bashrc` first. Terminals ignore these. The console reads them, so the X on a Code panel terminal and on the Boxes terminal modal asks first while a command is still running and names it. A terminal chip with a command running shows a pulsing dot (and the command, on a wide screen). A shell without bash never asks.
- **Code projects in the console, laid out like VS Code**: `/code` lists projects, each in a box of its own, so files import each other, installed packages stay, and the terminal is a real shell in the project. A new project is set up as the language's tools would set it up: `npm init` with `"type": "module"` and a `start` script, `cargo init`, `go mod init`, a Makefile for C and C++, plus `git init` and a `.gitignore`, with two files that import each other. The project page (`/code/:id`) has an Explorer (new file or folder, rename, delete, drag and drop to move files and folders into another folder or to the top level (holding a row then moving on a touch screen), and a menu on right-click or a long press with Open, New file, New folder, Cut, Copy, Paste, Duplicate, Copy path, Copy relative path, Rename and Delete, with Cmd/Ctrl+X, C and V, F2 to rename and Delete (or Cmd+Backspace on a Mac, after the same confirmation as the bin button) on the focused row; opening a file from the Explorer leaves the focus there, all in the box) that follows the terminal (it reloads once a command has gone quiet, so what make, npm install or cargo build write shows up, and open files a formatter or linter rewrote reload unless they hold unsaved edits; build, target, node_modules, .venv and __pycache__ are dimmed and load one level when opened), editor tabs, a panel with PROBLEMS and TERMINAL (several shells; Run types the language's run command, such as `npm start`, `cargo run` or `make run`), and a status bar with errors and warnings, Ln/Col, indentation, encoding and language. Files save 800 ms after typing stops (or Cmd/Ctrl+S). Errors show as squiggles, in Problems and on file names: JavaScript and TypeScript as you type, from Monaco's TypeScript worker (every script in the project is loaded, so imports are checked against what the other file exports; errors only the box can judge, such as missing node_modules types, are left out); the other languages after each save, from their own tools run in the box (`ast.parse` over every Python file, `gofmt -e` then `go vet`, `cargo check`, `gcc`/`g++ -fsyntax-only -Wall`, `ruby -wc`, `bash -n`). The old single-file editor is Scratch (`/code/scratch`), now with the same status bar and a Problems tab: JavaScript is checked as you type, and a failed run's errors are marked on their lines. The Playground keeps JavaScript coloured but unchecked, since its code and tests are one program over two editors. Boxes gain `name` and `language` (migration `0004_box_projects`) and `PATCH /api/boxes/:id {name}`; no new file routes, the console uses exec and the file routes. On a phone the Explorer slides over the editor (it starts collapsed everywhere and is remembered on wider screens), the panel and status bar keep to one line with icons, and Run, the panel tabs and the terminal chips are icons. Elsewhere on phones: Boxes and API keys list as cards with their actions in reach, BOB gets a button for past reviews, the terminal modal header fits, Settings wraps long ids, copy buttons no longer sit on code, and hover-only buttons show on touch screens. The terminal theme choice is shared between the Boxes modal and the Code panel, which has its own theme picker; the toggle for the panel shows it filled in while it is open, as in VS Code.

- **Box terminals**: an interactive shell in a box on a pseudo-terminal that lasts until you leave (variables, `cd`, background jobs, `top`, Tab completion and Ctrl+C work), over a websocket at `GET /api/boxes/:id/terminal?ticket=...`. A browser cannot send an Authorization header on a websocket, so `POST /api/boxes/:id/terminal` first gives a one-time ticket for that box, good for 30 s, and no token goes in a URL. The protocol is iaas-service's VM shell's (base64 `stdin`, `stdout` and `resize` frames, then `exit`). A stopped box starts; an open terminal keeps the box from the idle stop, and a terminal nobody types in for `BOX_IDLE_MINUTES` closes; at most 4 open per user. It is `bash -i`, not a login shell: Debian's `/etc/profile` resets `PATH`, so a login shell in the rust box had no `cargo` (and the go box no `go`). microsandbox's `execStreamWith` with `tty(true)` runs it (`BoxService.terminal`, `src/routes/terminal.ts`, `src/services/TerminalService.ts`; `ws` 8.22.1). The console's Boxes page opens it over the whole page (Ghostty in the browser, `@wterm/svelte` 0.5.7, after iaas-service's console; a header that follows the light or dark theme and a terminal theme picker remembered per mode: One Dark, Gruvbox Dark, GitHub Light, Gruvbox Light, by default GitHub Light in light mode and One Dark in dark mode) in place of the one-line command box, and `loccibox box shell` is now this shell (raw mode, resize, the shell's exit code), with the old line-by-line mode kept for piped input and `--lines`.

- **The web console, rewritten in SvelteKit** (`web/`, adapter-node), laid out like locci-platform's console and, for BOB, like locci-ai-inference's chat. It signs in with Locci Auth as locci-platform does (httpOnly session cookies, `PUBLIC_OPENAUTH_ISSUER`, `PUBLIC_OPENAUTH_CLIENT_ID`), verifies the session or a bearer Locci token or API key in `hooks.server.ts` (an unreachable issuer is a 503, as in locci-storage), and calls the API with the user's token. Pages use remote functions; `/api/*` passes through to the API for the BOB stream and for scripts. Pages: overview, Code (Monaco), Playground, Boxes (new: create per language, start, stop, delete, a terminal), BOB, API keys (Locci API keys, managed at Locci Auth as locci-platform does), docs, downloads, FAQ, settings. Settings are read at runtime, so one image serves any deployment; the image is 305 MB with 8 MB of runtime packages.
- **Sign in with Locci Auth**: with `LOCCI_AUTH_ISSUER` set, the API accepts Locci Auth access tokens (the OpenAuth issuer locci-platform uses) and Locci API keys (`locci_sk_live_...`, traded for a token at the issuer's `/keys/token`, as locci-registry does, and cached until a minute before it expires). Either maps to the local user with that email, created on first sight. Locci Auth outages answer 503 rather than 401, and `LOCCI_AUTH_INTERNAL_ORIGIN` redirects its key fetches in a container (as in locci-storage). The API's own logins and `lbk_live_` keys keep working.
- **A box per language**: `box_create` (both MCP servers, `POST /api/boxes`, `loccibox box create --language`) takes `language` (node, python, go, rust, ruby, c, cpp, bash) and boots that language's official Debian image, so the toolchain is ready and no box carries every toolchain. The default box image moves from `node:22-bookworm` to `node:26` (trixie, the base the other images share); existing boxes keep theirs. `BOX_IMAGE_WARMUP=auto` pulls every language image at startup, one background task per image, on a host with 8 GB of memory and 40 GB free; a smaller host pulls one on first use and answers 503 until it is cached.
- **Go, Rust, C and C++ in `run_sandbox`** (API, both MCP servers, `loccibox run`, the web editor, playground and docs), and every runtime on its latest release: Python 3.15, Node 26, Bash 5.3, Ruby 4.0, Go 1.27, Rust 1.99, GCC 16.2 (C, and C++23). The code now goes in a file in `/tmp/sandbox` and runs from there (compilers need a file, and an argument is capped at 128 KB). Compilers get 512 MB (Go, Rust) or 256 MB (C, C++). The gcc image's `GPG_KEYS` and `GCC_MIRRORS` hold tabs, on which microsandbox 0.4.6 panics at boot (`InvalidAscii`), so they are blanked. microsandbox's first pull of an image often answered "Not authorized" (Docker Hub's limit was not reached), so a pull is tried up to 3 times. Runtimes are one table, `RUNTIMES` in `src/services/SandboxService.ts`. At startup the API pulls the runtime images the host lacks, one at a time after the box image, and a run in a language whose image is still downloading answers `503` (retry), as box creates do: on thanos the first Node 26 run outlasted the client's 5-minute wait.
- **`loccibox box`**: agent boxes from the CLI, the same operations as the `box_*` MCP tools: `create` (or `--attach`), `ls`, `info`, `exec` (raw output, the command's exit code), `shell` (an interactive shell in the box; see Box terminals), `write` (`--file`, `--content` or stdin, any bytes), `read` (to stdout or `--output`), `stop [--rm]` and `rm`.
- **JuiceFS persistent workspaces** — opt-in per-user `/workspace` volume mounted into every microsandbox run, backed by JuiceFS → Valkey/Redis (metadata) + an external S3-compatible store (data blocks). Fully gated behind `JFS_ENABLED` (default `false`) and the `jfs` Compose profile; when disabled, `/workspace` falls back to tmpfs with zero behaviour change. New `src/services/VolumeService.ts` (`provision`/`cleanup`/`measureUsage`); `SandboxService.execute()` wires `/workspace` (JuiceFS bind or tmpfs), read-only `/shared`, and ephemeral `/tmp/sandbox`, with per-run workspace cleanup on stop/timeout/error.
- **Storage usage in stats** — `GET /api/stats` now returns `storage_bytes` and `storage_mib` for the tenant via `VolumeService.measureUsage()` (`du` against the FUSE mount, so it works without the juicefs binary in the api container). Reports `0` when JuiceFS is disabled.
- **Agent boxes**: long-lived microVMs an AI works in across calls. MCP tools `box_create`, `box_exec`, `box_write_file`, `box_read_file`, `box_stop`, `box_list` (in the API's MCP server and the CLI's stdio one) and `/api/boxes` REST routes. A Debian image with apt, git, build tools, Python and Node, 1 GB, open egress with the host's networks refused, an idle stop after 15 minutes, and a restart under the same id with the disk as it was. Owned per user. New `src/services/BoxService.ts`, `src/routes/boxes.ts`, the `boxes` table (`drizzle/0003_agent_boxes.sql`) and `BOX_*` env vars. On a host without `BOX_IMAGE` cached, the API pulls it at startup and box creates answer `503` (retry) until it is done. Tested on an M-series Mac and on Linux with KVM (thanos).
- **`JFS_ENABLED` / `JFS_ROOT` / `JFS_QUOTA_MIB`** env vars added to the Valibot schema in `src/config/env.ts` and documented in `.env.example` alongside `RUSTFS_ENDPOINT` / `RUSTFS_ACCESS_KEY` / `RUSTFS_SECRET_KEY` / `JFS_BUCKET`.

### Changed

- **The console's sidebar hides instead of shrinking to icons**: on wide screens (1024 px and up) the toggle now removes the sidebar altogether, so a page such as the code editor gets the whole width (still remembered in this browser under the same key). The toggle left the top bar: "Hide sidebar" is a small round button on the sidebar's right border, just below the top line, and "Show sidebar" a tab on the left edge at the same height, with the wordmark moving into the top bar while the sidebar is hidden. The border starts below the wordmark row, whose background is the top bar's, so the strip across the top is one piece. Below 1024 px nothing changes: the sidebar is a drawer behind the menu button, whatever was chosen on a wide screen. Before, it collapsed to a 64 px icon rail.
- **JuiceFS is its own compose file**: `compose.yaml` runs `api` and `web` (plus `postgres` with `--profile prod-db`) with no JuiceFS at all, and `compose.jfs.yaml` adds it on top (`docker compose -f compose.yaml -f compose.jfs.yaml up -d`): the api's `/mnt/locci-box:shared` mount and `JFS_*` settings (`JFS_ENABLED` defaults to true there), `valkey`, `juicefs-init` and `juicefs`. Before, the `jfs` profile left the api's shared mount in `compose.yaml`, so a host without JuiceFS (and any rootless Docker host) could not start it without a local override. `compose.rootless.yml` is unchanged.
- **microsandbox SDK 0.4.6 to 0.7.8**, with the runtime taken from the SDK's platform package: the Docker image no longer runs `install.microsandbox.dev` (unpinned, it installed msb 0.7.8 beside SDK 0.4.6, and running that msb migrated the database to a schema the SDK could not read); `docker-entrypoint.sh` sets `MSB_PATH` and `MSB_LIBKRUNFW_PATH` to the bundled files. API changes: `createDetached()` is `.detached(true).create()`, `stopAndWait()` is `stopWithTimeout(ms)` then `kill()`, and a builder is used up by `create()`, so a retried pull builds a new one.
- **`run_sandbox` limits are enforced**: compiling (Go, Rust, C, C++) has its own 120 s limit, and `timeout` stops the program itself (`status: "timeout"`, exit code 124); before, a 30 s run of Go took 280 s on thanos. A compile error answers with the compiler's output. Go's standard library is built once per Go version into `RUNTIME_CACHE_ROOT` and linked read-only into each run (Go with `encoding/json` and `net/http`: 1.2 s, was 4.6 s for `fmt` alone on a Mac). Each run's microVM is deleted when it ends, so `~/.microsandbox/sandboxes` no longer keeps every run. At startup every box and runtime image is booted once, cached or not: the first boot after a microsandbox upgrade converts the image (over 90 s for the box image on thanos, so the first box create after the upgrade outlasted the client).
- **`compose.yaml`** — `valkey`, `juicefs-init`, and `juicefs` services added under the `jfs` profile (data blocks in an external S3/RustFS store); JuiceFS client image is `juicedata/mount:ce-v1.3.1` (note: `juicedata/juicefs:latest` is a Docker *plugin*, not a runnable image); api service gains `JFS_*` env vars and the `/mnt/locci-box:/mnt/locci-box:shared` FUSE mount; `valkey-data` + `jfs-cache` volumes and a named `locci-box-default` network added.

### Fixed

- **BOB answers again**: Groq retired `llama-3.3-70b-versatile` ("does not exist or you do not have access to it"), so every BOB reply failed. The model is now `BOB_MODEL`, default `qwen/qwen3.8-27b`.
- **Valkey starts again after a host crash**: an unclean shutdown left zeros at the end of its append-only file, so valkey refused to start and restarted in a loop (JuiceFS lost its metadata store). The `valkey` service now checks the AOF before starting and truncates a broken tail (at most the last second of writes), and gets 30 s to stop cleanly.
- **`loccibox run` prompts take input again**: with `@clack/prompts` 0.7 under Bun 1.4 the prompts drew twice, typed text landed under them and Enter answered "Code is required". Upgraded to 1.8.1 (pinned), as in the locci-compute CLI. Tables (`sandboxes`, `box ls`) pad by visible width, so the header and coloured columns line up.
- **Web Docker image builds again**: `web/` has no lockfile, so the image's `bun install` took the newest version in every `^` range, and with `@lovable.dev/vite-tanstack-config` 1.8.0 the build skipped TanStack Start and failed on a missing `index.html`. `web/Dockerfile` now installs from the workspace's `pnpm-lock.yaml` (pnpm 10.33.0, hoisted).
- **CLI `keys` subcommand now honors `--profile`** — `loccibox keys list/create/revoke/delete` ignored the `--profile <name>` flag that every other subcommand (`run`, `sandboxes`, `metrics`, `stop`, `status`, `login`) supports; it always used the default profile (`getProfile()` with no argument). Added `--profile` to each `keys` subcommand and threaded it through `authOrExit()` → `getProfile(name)` in `cli/src/commands/keys.ts`.

---

## [1.4.0] - 2026-05-24

### Added

- `52d6631` - **PGLite (dev) / PostgreSQL (prod) database split** — `DATABASE_MODE` env var selects driver at startup (`pglite` default, `postgresql` for production). `src/db/index.ts` conditionally initialises `@electric-sql/pglite` or `pg.Pool`; `initDb()` and migrations work identically on both. `drizzle.config.prod.ts` added for prod schema tooling. `db:*:prod` scripts added to `package.json`. `postgres:17-alpine` service added to `compose.yaml` under `prod-db` profile. Eliminates the PGLite corruption risk that caused the v1.3.0 production incident.

### Changed

- `52d6631` - **`compose.yaml`** — `DATABASE_MODE` and `DATABASE_URL` env vars wired to api service; `postgres:17-alpine` service added (opt-in via `--profile prod-db`); `postgres-data` volume added.
- `52d6631` - **`.env.example`** — `DATABASE_MODE`, `DATABASE_URL`, and `POSTGRES_PASSWORD` documented.
- `52d6631` - **`vitest.config.ts`** — `DATABASE_MODE=pglite` locked in test env so tests are unaffected by local `.env` overrides.

---

## [1.3.0] - 2026-05-22

### Added

- `4c97b12` - **BOB AI code reviewer** — initial implementation using Groq (`llama-3.3-70b-versatile`) via `@ai-sdk/groq`. Copy-to-clipboard and retry icons on assistant messages. Auto-renames thread from first user message.
- `4c97b12` - **Token revocation on logout** — JWT now includes a `jti` (nanoid). `POST /api/auth/logout` inserts the jti into a new `revoked_tokens` PGlite table; middleware rejects revoked tokens. Expired entries pruned hourly.
- `4c97b12` - **Auth brute-force protection** — IP-based rate limiter (10 attempts/min) on `POST /api/auth/login` and `POST /api/auth/register`.
- `4c97b12` - **Security headers** — `helmet` applied globally to all API responses (CSP, HSTS, X-Frame-Options, etc.).
- `4c97b12` - **Sandbox IDs in Recent Activity** — dashboard table now shows a truncated sandbox ID with copy-to-clipboard. "Tenant" column corrected to "Exit Code". Running sandboxes show `—` for null exit code and duration.
- `4c97b12` - **`GROQ_API_KEY`** placeholder added to `.env.example`.
- `d8e6c12` - **BOB AI persistence** — BOB endpoint moved to Express API (`POST /api/bob`). Thread list and message history now persisted in PGlite (`bob_threads`, `bob_messages` tables). New CRUD routes: `GET/POST /api/bob/threads`, `PATCH/DELETE /api/bob/threads/:id`, `GET /api/bob/threads/:id/messages`. Migration: `drizzle/0002_yielding_vector.sql`.
- `decb208` - **`loccibox metrics` — per-user stats fallback** — regular users now see their own tenant stats (`GET /api/stats`) instead of a 403. Displays total runs, success rate, active sandboxes, avg execution time, and last 10 recent runs. Admin keys still get the full system-wide view via `GET /api/metrics`.
- `6fe9aec` - **SECURITY.md** — threat model, 6 sandbox SSRF/network reachability tests with pass/fail criteria, and iptables mitigation steps.
- **SECURITY.md updated** — full test result table with confirmed pass/fail for all 6 tests plus allowlist verification (PyPI, npm, google.com). Documents domain allowlist policy replacing `publicOnly`.

### Changed

- **Sandbox network policy** hardened from `NetworkPolicy.publicOnly()` to `defaultDeny` + domain allowlist. Package registries (PyPI, npm, Alpine) remain reachable via HTTPS. Arbitrary public internet blocked — eliminates VPS origin IP exposure via sandbox outbound traffic. DNS (UDP/TCP 53) explicitly allowed for hostname resolution.
- `175c9a8` - **CLI config directory** moved from `~/.loccibox/` to `~/.locci/box/` to establish `.locci/` as the standard home directory for all Locci Cloud service configs. On first run after upgrade the CLI auto-migrates the old config and removes `~/.loccibox/`. Migration shim will be removed in v1.4.x.
- `7421e64` - **BOB AI chat components** simplified — prompt input, message, conversation, and shimmer components refactored for the API-backed transport.
- `ac58a46` - **AppLayout, web server, Supabase stubs** updated — layout polish, server entry cleanup, Supabase client stubs aligned to current auth model.
- `3683509` - **Web pages** (docs, faq, index, keys, settings, root) updated — copy and UI refinements across static and authenticated pages.
- `35352ee` - **UI components** (button-group, input-group, spinner) updated — consistency and style fixes.

### Fixed

- `4c97b12` - **Web logout now invalidates the JWT** — `auth.tsx` calls `POST /api/auth/logout` before clearing `localStorage`, so the token is blacklisted server-side even if the client is compromised.
- `3e33c2a` - **Stopped sandbox stays in activity list** — stopping a sandbox now performs an optimistic update that marks its status as "Stopped" with a badge instead of removing it from the recent runs table. Active sandbox count decrements immediately.
- `200eb04` - **Language dropdown text visible on light background** — Radix `SelectTrigger` now carries `hero-text` with `!important` in `@layer utilities`, overriding the cascade that was rendering the selected value invisible.

---

## [1.2.1] - 2026-05-20

### Changed

- `f92bf07` - Version bump only — no code changes. Required to work around the NPM 24-hour republish embargo on the same version number.

---

## [1.2.0] - 2026-05-20

### Added

- `4c6321a` - **Streamable HTTP MCP transport** — MCP server now serves on `POST /mcp` on the main API port (no extra container or port). Toggle via `MCP_HTTP_ENABLED=true`. Standalone dev server (`pnpm mcp:dev`) and inspector (`pnpm mcp:inspect`) still available.
- `ad367f6` - **`loccibox mcp start`** — embeds a full stdio MCP server in-process; connects any MCP client (Claude Desktop, Cursor, etc.) directly to Locci Box
- `ad367f6` - **`loccibox mcp config`** — prints ready-to-paste MCP config for both installed CLI and `npx @locci/box` variants
- `04a0ea2` - **`GET /api/sandbox`** — list all active sandboxes for the tenant; recovers IDs when a `run_sandbox` response was lost
- `04a0ea2` - **`loccibox sandboxes`** — CLI table showing sandbox ID, language, status, uptime, and start time for all running sandboxes
- `04a0ea2` - **`list_sandboxes` MCP tool** — AI agent tool to discover all running sandboxes; description hints to use it when a prior `run_sandbox` response was lost
- `04a0ea2` - **Live sandboxes in stats** — `GET /api/stats` `recent_runs` now merges still-running sandboxes (with `status: "running"`) so the web UI activity feed shows them before completion

### Changed

- `4c6321a` - **Package namespace** — renamed to `@locci/box-api` (API), `@locci/box-web` (web), `@locci/box` (CLI). CLI published to NPM as `@locci/box`.
- `cb7fc11` - **Unified MCP architecture** — HTTP transport on main API, stdio transport in CLI, standalone process for `pnpm mcp:dev`. Single `createMCPServer()` factory shared across all transports.
- `a119b19` - **MCP tools call services directly** — `run_sandbox`, `get_sandbox_status`, `stop_sandbox`, `list_sandboxes` now use `sandboxService`/`tenantService`/`apiKeyService` in-process instead of HTTP round-trips. User-facing errors return `{ isError: true }` per MCP spec.

### Fixed

- `60db20d` - **`loccibox stop` hang on dead sandboxes** — `instance.stop()` and `instance.kill()` now race against a 5-second timeout; sandbox always removed from tracking regardless of outcome
- `c001142` - **MCP HTTP error format** — error responses now correctly use `{ jsonrpc: "2.0", error: { code, message }, id: null }` JSON-RPC shape; cleanup uses `res.on("close")` not `res.on("finish")`
- `ad367f6` - **`loccibox keys list` showing "NaN seconds ago"** — `ApiKey` type corrected to camelCase fields (`createdAt`, `lastUsedAt`) matching the API response; `formatTimestamp` guards against `null`/`undefined`
- `46f4200` - **Docker cross-platform build** — microsandbox native binary copy is now non-fatal; build succeeds on Linux arm64 where the darwin binary is absent
- `52d8bee` - **CI lockfile mismatch** — pinned pnpm to v10 in `ci.yml`; `latest` resolved to v11 which rejected the v10 lockfile format
- `1639afb` - **CI missing lockfile entry** — committed `pnpm-lock.yaml` with `@modelcontextprotocol/sdk` entry for the CLI package

---

## [1.1.0] - 2026-05-19

### Added

- `e1f4086` - **Comprehensive test suite (48 tests, zero KVM required)**
  - `tests/setup.ts` — global `beforeAll` that calls `initDb()` with in-memory PGlite (`DB_PATH=""`) per vitest worker
  - **Unit tests**: `api-key-format` (key format, masking logic), `daily-runs-bucket` (date-bucketing algorithm)
  - **Integration tests** via supertest (in-process, no server port):
    - `health` — GET /health shape
    - `auth` — register (happy path, dupe email, short password), login (demo user, wrong creds), logout
    - `sandbox` — `vi.mock` of `SandboxService`, all validation cases + mocked execution for all 4 languages
    - `stats` — unauthenticated rejection, shape assertions, 7-bucket daily_runs, JWT auth via demo login
    - `keys` — full CRUD: list (masked format), create (returns full key once), revoke, delete, 404 paths
  - Old E2E fetch test moved to `tests/e2e/` (excluded from vitest include, kept for manual live runs)
  - `vitest.config.ts` — include pattern now covers `tests/unit/**` and `tests/integration/**`; `LOG_LEVEL: "silent"` now accepted in env schema
  - CI updated to run full suite (`pnpm vitest run`) instead of just `tests/unit`

- `4ca1d0c` - **Downloads page** — New `/downloads` route with binary download table (Linux x64/arm64, macOS arm64, Windows x64/arm64) and Docker pull instructions. Added to app nav.
- `4ca1d0c` - **GitHub Actions**:
  - `ci.yml` — runs `pnpm test` on push to main, production, refactors, feat/**, fix/**, test/** branches and PRs
  - `release.yml` — on `v*` tag: builds CLI standalone binaries for 5 platforms via `bun build --compile`, pushes `locci/box-api`, `locci/box-web`, `locci/box-cli` Docker images to Docker Hub, creates GitHub Release with all assets. Secrets: `DOCKER_USERNAME`, `DOCKER_TOKEN`.

- `99aeb52` - **Code page**: added `chunk()` usage example to `utils.py` default file content

- `dc8f396` - **Dashboard: real 7-day chart + API Keys panel**
  - `GET /api/stats` now returns `daily_runs` — per-day run counts for the last 7 days via `TenantService.getDailyRuns()`
  - Dashboard chart renders real data from the API instead of hardcoded zeros
  - Replaced mock "Team Workspaces" section with a live API Keys panel fetched from `/api/keys`
  - `DB_PATH` added to env schema (`src/config/env.ts`); `src/db/index.ts` reads from `env.DB_PATH`

### Fixed

- `dc8f396` - **`GREATEST` vs `MAX` in PGlite** — `decrementActive` used `MAX(0, ...)` (aggregate, invalid in SET clause); replaced with `GREATEST(0, ...)`. Was causing 500 on every sandbox run completion.

- **Dashboard — Real Stats + Persistent API Keys** (Drizzle ORM + PGlite):
  - All data persisted in embedded PGlite (no external DB required)
  - Schema: `tenants`, `users`, `api_keys`, `sandbox_runs` managed by Drizzle ORM
  - `drizzle-kit` added as dev dep; scripts: `db:generate`, `db:migrate`, `db:push`, `db:studio`
  - Initial migration: `drizzle/0000_glossy_power_pack.sql`
  - DB initialized via `migrate()` from `drizzle-orm/pglite/migrator` on startup
  - Docker volume `db-data` mounted at `/app/data` for persistence across restarts
  - `GET /api/stats` — real per-tenant stats (runs, success rate, avg ms, last 20 runs)
  - `GET /api/keys`, `POST /api/keys`, `PATCH /api/keys/:id/revoke`, `DELETE /api/keys/:id`
  - User API keys stored in `api_keys` table and accepted by auth middleware
  - Dashboard shows real metrics fetched from API; recent activity shows actual runs
  - Keys page fully backed by API — create, revoke, delete persist across sessions
  - Demo account updated to `box@locci.cloud` / `demo1234`
  - `DB_PATH` env var documented in `.env.example`

- **Code Page — Inline File Rename** — Double-click any filename in the file explorer sidebar to rename it inline. Confirm with Enter or blur, cancel with Escape. Ephemeral (state only, no persistence yet).
- **BACKLOG.md** — Created backlog tracking three upcoming features: Downloads page, Dashboard persistence, and Code page inline rename.

### Fixed

- `a1475e5` - **KVM access for child sandbox processes** — Added `privileged: true` to API container in compose, made `chmod 666 /dev/kvm` non-fatal (`|| true`) so container starts cleanly even when device permissions are managed by host udev rule.
- `c0ba3c6` - Added microsandbox binary (`msb`) to `PATH` in `docker-entrypoint.sh` and chmod `/dev/kvm` so child microVM processes can access the device.
- `952d996` - **Static asset serving** — Switched web container from `vite preview` to nginx + bun SSR dual-process: nginx serves `dist/client/assets/` with cache headers, proxies all other requests to the bun SSR handler on port 3001.
- `82bd860` / `fbb5790` — Reverted intermediate attempts at vite preview; settled on nginx + bun SSR as the correct production approach.
- `312a343` / `26486fe` / `308918d` / `c822304` - Added `allowedHosts` for `box.locci.cloud` to both `server` and `preview` in `vite.config.ts` to unblock reverse-proxy / Cloudflare Tunnel access.
- `0f2fc24` - Added `*.locci.cloud` and `locci.cloud` to CORS allowed origins in `src/app.ts`.
- `7cd3fb6` - **Proxy network** — Joined `proxy-network` external Docker bridge (shared with cloudflared) so both `locci-box-api` and `locci-box-web` are reachable by the Cloudflare Tunnel.
- `e599101` - **GLIBC compatibility** — Switched API Dockerfile base from `node:22-slim` (Debian Bookworm, GLIBC 2.36) to `ubuntu:24.04` (GLIBC 2.39) so the microsandbox native `.node` addon loads correctly.
- `38961f8` - Manually copy microsandbox native `.node` binary to `native/` dir after `--ignore-scripts` install using `find` + `cp`.
- `3facf31` - Used `--ignore-scripts` in `pnpm install` to bypass pnpm v11 build script approval block for esbuild and microsandbox.
- `dfa5d89` / `514a046` / `78a51db` - Multiple attempts to unblock pnpm install for esbuild/microsandbox build scripts; settled on `--ignore-scripts` with manual binary copy.
- `7ad5c24` - Updated share URL to `box.locci.cloud`.

### Added

- **Microsandbox Execution Fix** - Proper language-specific code execution:
  - Implemented `sandbox.exec()` with language-specific interpreters (python3, node, ruby)
  - Added `getExecutionCommand()` method to generate proper command and args for each language
  - Python: `python3 -c "code"`, Node: `node -e "code"`, Ruby: `ruby -e "code"`
  - Bash continues to use `sandbox.shell()` for direct shell execution
  - Fixes issue where all code was executed as shell commands, causing syntax errors
- `5ba6fc2` - **Microsandbox SDK Integration** - Real hardware-isolated microVM execution:
  - Replaced simulated execution with actual microsandbox SDK (v0.4.6)
  - Implemented `Sandbox.builder()` pattern for microVM creation
  - Configured language-specific Docker images (python:3.11-slim, node:20-alpine, bash:5.2, ruby:3.2-alpine)
  - Added proper sandbox lifecycle management (create → execute → cleanup)
  - Implemented environment variable support via builder pattern
  - Fixed ExecOutput API usage: `result.code`, `result.stdout()`, `result.stderr()`
  - Added timeout detection and graceful error handling
  - Fixed iterator issues with `Array.from()` for Map iterations
- `8dc6a95` - **ESM Migration** - Migrated entire project from CommonJS to ESM:
  - Added `"type": "module"` to package.json (required for microsandbox SDK)
  - Changed TypeScript module from `"commonjs"` to `"ES2022"`
  - Added `.js` extensions to all relative imports (ESM requirement)
  - Fixed TypeScript compilation errors for ESM compatibility
- `c84304c` - Added `.js` extensions to imports in core files (app.ts, server.ts, mcp/server.ts)
- `432c5f1` - Added `.js` extensions and explicit Router type annotations to route files
- `3efe5e4` - Added `.js` extensions to middleware imports and fixed unused parameter warnings
- `f68558d` - Added `.js` extensions to utils and service imports

### Added

- `52b27be` - **CLI Tool Implementation** - Complete command-line interface for Locci Box:
  - Interactive setup wizard (`loccibox init`) with Clack prompts
  - Run command with inline code, file input, and interactive modes
  - Status command to check sandbox execution status
  - Stop command to terminate running sandboxes
  - Metrics command to view usage statistics
  - Keys command stub for future API key management
  - Multi-profile configuration support (`~/.loccibox/config.json`)
  - Environment variable fallbacks (`LOCCIBOX_API_URL`, `LOCCIBOX_API_KEY`)
  - Beautiful terminal UI with spinners, colors, and formatted tables
  - Comprehensive error handling with user-friendly messages
  - Full TypeScript support with type safety
  - Modular architecture for easy extension
- `52b27be` - Created `cli/` directory with complete CLI implementation:
  - `cli/src/index.ts` - Main CLI entry point with Commander.js
  - `cli/src/commands/` - All command implementations
  - `cli/src/lib/api.ts` - API client wrapper with typed responses
  - `cli/src/lib/config.ts` - Configuration management
  - `cli/src/lib/output.ts` - Terminal formatting utilities
  - `cli/src/types/index.ts` - TypeScript type definitions
  - `cli/README.md` - Comprehensive CLI documentation
- `52b27be` - Configured monorepo with pnpm workspaces
- `52b27be` - Updated root README.md with CLI section and usage examples
- `2c09252` - Added `dotenv` package (v17.4.2) for automatic environment variable loading
- `52bcc1c` - Integrated dotenv configuration in `src/config/env.ts` to load `.env` file automatically
- `1c94f44` - Created CHANGELOG.md documenting all project changes
- `8925e5a` - Created MIT LICENSE file for the project
- `02d61c2` - Created `src/routes/health.ts` - Dedicated health check router for better modularity
- `c9b03ab` - Created `src/middleware/errorHandler.ts` - Typed error handler with custom error classes:
  - `AppError` - Base application error class
  - `ValidationError` - 400 Bad Request errors
  - `UnauthorizedError` - 401 Unauthorized errors
  - `ForbiddenError` - 403 Forbidden errors
  - `NotFoundError` - 404 Not Found errors
  - `RateLimitError` - 429 Rate Limit errors with retry_after support
  - `ServiceUnavailableError` - 503 Service Unavailable errors
- `c4c21e8` - Created `src/middleware/notFoundHandler.ts` - Dedicated 404 handler middleware

### Changed

- `52b27be` - Project structure now uses monorepo architecture with separate backend and CLI packages
- `52b27be` - Updated project documentation to reflect CLI availability
- `52bcc1c` - Environment variables are now automatically loaded from `.env` file on application startup
- `52bcc1c` - No manual environment variable setup required in development
- `6014ac4` - **Refactored `src/app.ts`** - Complete restructuring for better maintainability:
  - Extracted `configureMiddleware()` helper function for middleware setup
  - Extracted `configureRoutes()` helper function for route configuration
  - Replaced inline health check with dedicated router
  - Replaced generic error handler with typed error handler
  - Replaced inline 404 handler with dedicated middleware
  - Simplified `createApp()` function to 10 lines (from 57 lines)
  - Improved code organization and separation of concerns

### Improved

- `52b27be` - Developer experience with intuitive CLI commands and beautiful terminal output
- `52b27be` - Easier API interaction without writing curl commands
- `52b27be` - Better error messages and user guidance in CLI
- `c9b03ab` - Better error categorization and debugging with custom error classes
- `02d61c2` - Easier to test individual components (health checks, error handling, etc.)
- `6014ac4` - Clearer overview of middleware stack and route configuration
- `6014ac4` - More maintainable and extensible codebase
- `6014ac4` - Consistent pattern across all routes and middleware

## [1.0.0] - 2026-05-15

### Initial Release

#### Core Features

- B2B API for safe code execution in isolated microVMs
- Support for Python, Node.js, Bash, and Ruby
- Multi-tenant architecture with API key authentication
- Rate limiting with token bucket algorithm
- Sandbox execution with configurable timeouts
- Health check and metrics endpoints
- MCP (Model Context Protocol) server integration
- Comprehensive logging with Pino
- Type-safe environment configuration with Valibot

#### Commit History

- `2c09252` - feat: add dotenv package (v17.4.2) for environment variable loading
- `52bcc1c` - feat: integrate dotenv.config() in env.ts for automatic .env file loading
- `1c94f44` - docs: create CHANGELOG.md documenting all project changes
- `eb2eca8` - chore: add project configuration and documentation files
- `8882ec4` - docs: add documentation, examples, and test files
- `9a18973` - feat: add core application services, types, and server setup
- `8e2f03e` - feat: add authentication and rate limiting middleware
- `483e827` - feat: add sandbox and metrics API routes
- `8925e5a` - docs: add MIT LICENSE and CLI reference documentation
- `02d61c2` - refactor: extract health check to dedicated router (see CHANGELOG.md)
- `c9b03ab` - refactor: add typed error handler with custom error classes (see CHANGELOG.md)
- `c4c21e8` - refactor: extract 404 handler to dedicated middleware (see CHANGELOG.md)
- `6014ac4` - refactor: restructure createApp with helper functions and modular design (see CHANGELOG.md)

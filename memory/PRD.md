# love-assist-2 — Premium "Body is disturbed or locked" Investigation

## Original problem statement
Premium users get "Body is disturbed or locked" when using premium AI features after purchase.
Suspected cause: request/response body read more than once (response.json()+response.text(), etc.).
Requested: full codebase audit, find exact files/lines, fix, confirm premium flow works.

## Stack (actual repo: github.com/anifest09/love-assist-2)
- Frontend: Expo / React Native (expo-router), single API client `frontend/src/api.ts`.
- Backend: FastAPI single file `backend/server.py` (~1815 lines), MongoDB (motor),
  LLM via emergentintegrations (LlmChat) with fallback chain (Anthropic→Gemini→OpenAI).
- Payments: Razorpay + PayPal, both with simulated mode when keys are placeholders.
- Tiers: `premium` ($5, chat features) and `exclusive` ($7.60, + IG/TikTok tools + exclusive mode).

## Investigation result (2026-06-25)
NO body double-read bug exists in the codebase.
- Frontend: exactly ONE `fetch()` (`api.ts:34`); body read ONCE via `res.text()` (line 35)
  then `JSON.parse` in try/catch — i.e. the recommended fix is ALREADY implemented.
  Git history shows api.ts NEVER used `res.json()`.
- No fetch interceptor / logging / analytics middleware anywhere.
- Backend: no custom middleware consumes request body (only CORS). External `r.json()`
  calls (Razorpay/PayPal/PayPal-token) each read once.

## Verification (all PASS)
- Backend curl: dev-login → buy Premium (razorpay sim) → verify (tier=premium, active)
  → /auth/me → /ai/suggestions, /ai/first-message, /ai/translate, /ai/conversation-fixer
  all return real AI responses. ig-story (exclusive-only) returns clean 402 for premium tier.
- Browser runtime (preview URL): replicated api.ts request() exactly →
  /auth/me + /ai/suggestions succeed, NO "Body is disturbed or locked".

## Root cause / conclusion
The committed source is correct. The error is a client `fetch` (undici) double-read message
that this code cannot produce. Most likely the user was running a STALE app build/bundle that
predated the current `api.ts`, or had uncommitted local changes. Rebuilding from current HEAD
resolves it (user agreed "could be a stale build — I'll rebuild").

## Environment set up in /app (for live repro)
- backend/server.py synced from repo; backend/.env adds EMERGENT_LLM_KEY + ALLOW_DEV_LOGIN=1.
- frontend synced from repo (Expo); `start` script set to `expo start --web --port 3000`.
- App runs on web at the preview URL.

## Backlog / next
- P2: If desired, add a defensive guard or a small comment in api.ts documenting single-read.
- P2: Set production env ALLOW_DEV_LOGIN=0.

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

## Feature additions (2026-06-25, session 2)
1. Instagram Story Reply: added a "Paste Story link (URL)" option alongside screenshot/describe.
   - Backend `IGStoryReplyRequest` gained `url`; `ai_ig_story_reply` fetches the link preview
     (`_fetch_public_url_preview`) and feeds it to the LLM. Validation accepts image OR url OR caption.
   - Frontend `app/ig-story.tsx`: new `ig-url-input` field; `api.ts igStoryReply` accepts `url`.
   - Hardened `parse_json_list` with `_coerce_item` so dict-shaped LLM items ({"message":...})
     render as clean strings.
2. Smart Comment Maker logo changed (Ionicons `logo-tiktok` -> `chatbubble-ellipses`) in home tab.
3. Exclusive lock: home `EXCLUSIVE_TOOLS` cards now show a lock badge (`home-lock-<key>`) when the
   user is not Exclusive (`isExclusive` from auth). Backend gating (require_exclusive_tier) unchanged.
Verified via curl (exclusive user: url + caption flows return clean replies) and live UI screenshots
(ig-story shows URL field; premium user sees 2 lock badges + new logo).

## Root cause / conclusion
The committed source is correct re: body reads. The "Body is disturbed or locked" message
is a client fetch double-read error this code cannot produce (likely a stale build).

## REAL "not working" bug found & FIXED (2026-06-25)
Symptom: on WEB the app rendered blank/unusable — screens showed only the header, forms &
buttons were invisible and unclickable, AI results never appeared.
Root cause: `expo start --web` (dev) does NOT apply `app/+html.tsx`, so `#root` collapsed to
height:0; every `flex:1` screen collapsed and the ScrollView's `overflow:hidden` clipped all
content. (`#root` measured height = 0.)
Fix: `app/_layout.tsx` now injects root-fill CSS at runtime on web (html/body/#root height:100%
+ first child position:fixed inset:0), matching what production export does. Works in dev + prod.
Verified: `#root` height = 1080; /suggest renders the full form + 4 AI suggestion cards with
real responses; home screen renders fully ("YOU'RE PREMIUM", all feature cards, tab bar).

## Environment set up in /app (for live repro)
- backend/server.py synced from repo; backend/.env adds EMERGENT_LLM_KEY + ALLOW_DEV_LOGIN=1.
- frontend synced from repo (Expo); `start` script set to `expo start --web --port 3000`.
- App runs on web at the preview URL.

## Backlog / next
- P2: If desired, add a defensive guard or a small comment in api.ts documenting single-read.
- P2: Set production env ALLOW_DEV_LOGIN=0.

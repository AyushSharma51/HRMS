# SOFSURE HRMS frontend

A React + Vite frontend organized by application layout, page, component, API, and shared state.

## Run locally

```bash
npm install
cp .env.example .env
npm run dev
```

Set `VITE_API_URL` to the backend origin (and API prefix, if applicable) in `.env`.

## Authentication

The application now starts at `/login`. All HRMS pages are protected by the session check in `AuthContext`; unauthenticated visitors are redirected to the login page. The sidebar is on the left on desktop and becomes a horizontal navigation strip on narrow screens. Selecting **Log out** calls the backend logout endpoint and returns the user to `/login`.

Authentication uses server-managed **HttpOnly session cookies** (`withCredentials: true`). The frontend intentionally does not save passwords or session tokens in local storage. The backend must set/clear the cookie and allow credentialed CORS requests from the frontend origin.

Default backend contract (override individual paths with the `VITE_AUTH_*_PATH` settings in `.env`):

| Method | Default path | Request | Expected response |
|---|---|---|---|
| POST | `/auth/login` | `{ "email": "...", "password": "..." }` | `{ "user": { ... } }` and set session cookie |
| GET | `/auth/me` | — | `{ "user": { ... } }` (or user object) |
| POST | `/auth/logout` | — | invalidate session and clear cookie |
| POST | `/auth/forgot-password` | `{ "email": "..." }` | accept request and send a one-time code |
| POST | `/auth/verify-otp` | `{ "email": "...", "otp": "123456" }` | `{ "reset_token": "..." }` |
| POST | `/auth/reset-password` | `{ "reset_token": "...", "password": "..." }` | confirm password update |

The OTP verification response must return a short-lived, single-use `reset_token`. The backend must validate OTP expiry/attempt limits, hash passwords, rate-limit recovery requests, and invalidate the reset token after use. Do not treat a frontend-only screen transition as proof of authentication.

**Backend integration note:** The uploaded reference components contained placeholder comments saying the authentication APIs were not connected. This frontend now calls the endpoints above and displays backend errors, but the supplied frontend archive did not include backend auth routes. Login, OTP delivery/verification, password update, and server-side sign-out become operational only after the backend implements this contract (or the configured route overrides match your existing backend).

## Structure

- `src/api/`: Axios client and backend API functions.
- `src/context/`: authenticated session state.
- `src/components/`: reusable application and authentication components.
- `src/layouts/`: shared authenticated application shell.
- `src/pages/`: route-level pages, each with its stylesheet.
- `src/data/`: existing frontend sample data.
- `src/styles/`: global tokens and shared styles.


## Temporary demo authentication

The frontend currently uses local-only demo authentication by default (`VITE_USE_MOCK_AUTH=true`). No FastAPI authentication endpoints are called in this mode. Use:

- Email: `admin@hrms.com`
- Password: `Hrms@123`
- Demo OTP for password recovery: `123456`

The demo session and a changed demo password are stored in this browser's local storage. Use the Logout page to end the demo session. Password recovery is simulated and does not send an email. This is only for local UI testing, not production or real account security.

When backend authentication is implemented, set `VITE_USE_MOCK_AUTH=false` in your `.env` file and configure the `VITE_AUTH_*` endpoint variables to match the FastAPI routes. Restart the Vite dev server after changing environment variables.

# Fledge Frontend

React + Vite (JavaScript), Tailwind CSS v4, React Router v7, TanStack Query v5.

## Stack

| Layer | Library |
|---|---|
| Bundler | Vite 8 |
| UI | React 19 |
| Routing | React Router 7 |
| Server state | TanStack Query 5 |
| Styles | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Icons | lucide-react |
| Font | Inter via `@fontsource/inter` |

## Dev

```bash
cp .env.example .env        # then set VITE_API_URL
npm install
npm run dev                 # http://localhost:3000
```

> **Note:** Set `PAYMENT_MOCK=true` in `backend/.env` for local development to skip the Razorpay gateway.

## Build

```bash
npm run build
```

## Env vars

| Variable | Default | Notes |
|---|---|---|
| `VITE_API_URL` | `http://localhost:8080` | Backend base URL |
| `VITE_COOKIE_MODE` | `false` | Set `true` if backend uses HttpOnly cookies for refresh |

## API contract

See [`../FRONTEND_CONTRACT.md`](../FRONTEND_CONTRACT.md) before building any screen.

## Colour palette

Defined as CSS vars in `src/index.css` and mapped to Tailwind tokens. **Palette is locked — do not change.**

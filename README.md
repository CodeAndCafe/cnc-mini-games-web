# Code & Cafe Mini-Games Web

Standalone web arcade hosting all 4 Code & Cafe mini-games:

- **Ai Là Tỷ Phú?** (Vietnam 40-Tile Monopoly — WebGL2 3D / 2.5D / 2D)
- **Gunny II: Huyền Thoại Gà** (HD Destructible Artillery Arena + 3 Boss Raids)
- **UNO Đại Chiến HD** (Classic 108, Party House Rules & No Mercy 168)
- **Mèo Nổ Đại Chiến HD** (Exploding Kittens Classic, Imploding & Chaos Pro)

## Stack

React 18 · TanStack Router · TanStack Start (SSR) · Nitro (`node-server`) · Vite 8 · TypeScript 5 (strict) · Tailwind CSS 3 · Radix UI · Yarn Classic 1.22.22 · Node 24.

## Commands

```bash
yarn install
yarn dev        # Local dev server on http://localhost:3000
yarn typecheck  # tsr generate && tsc --noEmit
yarn test       # Native Node test runner across src/**/*.test.{ts,tsx}
yarn lint       # eslint . --ext .js,.ts,.tsx --max-warnings=0
yarn build      # Production TanStack Start + Nitro build (.output/server/index.mjs)
```

## Production Domains & Runtime Configuration

- **Web**: `https://mini-games.codeandcafe.com` (`NEXT_PUBLIC_APP_URL`)
- **API**: `https://api.mini-games.codeandcafe.com` (`NEXT_PUBLIC_API_URL`)
- **SSO**: `https://sso.codeandcafe.com/auth/v1/account?v=info` (`NEXT_PUBLIC_SSO_ACCOUNT_URL`)

Zero URLs or secrets are baked at build time. Supply `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_APP_URL`, optional `NEXT_PUBLIC_SSO_ACCOUNT_URL`, and optional `INTERNAL_API_URL` at container runtime (exposed to the browser via `/runtime-env.js`, verified via `/api/health`).

## Standalone Docker Build

`Dockerfile` builds cleanly standalone with **zero build-args required**:

```bash
docker build -t cnc-mini-games-web:ci -f Dockerfile .
docker run --rm -p 3000:3000 \
  -e PORT=3000 -e HOSTNAME=0.0.0.0 \
  -e NEXT_PUBLIC_APP_URL=https://mini-games.codeandcafe.com \
  -e NEXT_PUBLIC_API_URL=https://api.mini-games.codeandcafe.com \
  cnc-mini-games-web:ci
```

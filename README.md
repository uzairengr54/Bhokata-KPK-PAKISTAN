# BhoKata — Peshawar Rooftop Kite Battle 🪁

A real-time 3D kite-fighting game (Three.js + Vite) set on the rooftops of **Peshawar, Pakistan**.
You stand on an old-city rooftop with a charkhi (spool) in your hand, fly a patang against five rivals,
and saw through their lines (*"Bo Kata!"*). No assets to download — textures, sky, terrain and sound are all generated in code.

## What's in the world
- Dense old-city skyline (~13k procedurally placed buildings with windows, shopfronts, water tanks, stair rooms)
- Landmarks: **Mahabat Khan Mosque**, **Ghanta Ghar** (working clock), **Bala Hisar Fort**, **Gor Khatri**
- Khyber / Safed Koh mountain ring, low golden winter sun with glare, haze and clouds
- Pakistani flags (waving), bunting, pigeon flocks, ~90 ambient kites in the sky, a charpai, pigeon coop and kite stack on your roof
- 5 rooftops to stand on: Qissa Khwani Bazaar, Mahabat Khan Mosque, Gor Khatri, Ghanta Ghar, Bala Hisar

## Controls
| Action | Desktop | Touch |
|---|---|---|
| Aim kite / look | Mouse (click to capture) | Drag |
| **Khench** (pull & saw, drains stamina) | `W` / `Space` | KHENCH button |
| **Dheel** (let line out) | `S` / `Shift` | DHEEL button |
| Turn | `A` / `D` | – |
| Quick chat | `1`–`5` | chat panel |
| Photo | `P` | camera button |
| Pause | `Esc` / `G` | pause button |

Cross a rival's line, then **hold Khench** to saw faster than they do. First to 8 cuts wins.

## Run locally
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in ./dist
```

## Put it live on GitHub Pages
1. Create a repo and push this folder to the `main` branch.
2. In the repo: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) builds and deploys on every push.
   Your game will be at `https://<user>.github.io/<repo>/`.

(`vite.config.js` uses `base: './'`, so it works under any sub-path or on Netlify / Vercel / Cloudflare Pages.)

## Tweaking
- `src/config.js` — wind speed, cuts to win, rival names/flags/skill, chat replies
- `src/spots.js` — rooftop positions, headings, landmark positions
- `src/game.js` — kite physics, AI and line-cutting rules (`CUT_RATE`, `CONTACT_DIST`)
- `src/world.js`, `src/city.js`, `src/landmarks.js` — the Peshawar scenery

Landmark placement is an artistic approximation, not a survey-accurate map.

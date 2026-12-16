# rotating-arena — Rotating Arena Survival

## Run locally
1. Install Node.js 18+.
2. Extract this project.
3. In the project folder run:
   ```bash
   npm install
   npm run dev
   ```
4. Open the local URL printed by Vite (usually http://localhost:5173).

## Build for deployment
```bash
npm run build
```
The production site is generated in `dist/`.

## Host on GitHub Pages
The GitHub Actions workflow deploys `main` automatically after each push. If Pages has not been enabled for the repository yet, open **Settings → Pages** and set the source to **GitHub Actions**.

The site URL is <https://jayeshb2002.github.io/rotating-arena/>.

## Gameplay
- 20 team badges surround the arena, with circle, triangle, square, hexagon and octagon arena options.
- A neon white paddle rotates in the middle.
- Choose from neon, sunset, ice and forest visual styles.
- The ball moves with velocity and reflects from the rotating paddle using relative surface velocity.
- Each team starts with 3 lives; only a direct ball-to-badge collision removes a life. Arena wall bounces do not cause damage, and a team is eliminated at 0.
- When the game ends, the final leaderboard ranks the champion first, followed by teams in reverse elimination order.
- Pause, resume and restart with the controls. Speed settings may slow the paddle below 1×, but the ball remains at least 1× speed.
- Open "Edit badge names & icons" in the team panel to customize badge names, text/emoji icons, and upload image icons.

## Notes
This is a playable first version using stylized team abbreviations rather than official club crests. The collision and elimination rules are intentionally arcade-like and can be tuned further.

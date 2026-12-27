# GameVerse Arcade

15 classic mini-games in one fast, zero-dependency, retro-neon web arcade. Built as plain static HTML, CSS, and JavaScript so it stays live for free virtually forever on any static host.

## Included Games (15)
1. 🚀 Space Shooter
2. 🏃 Endless Runner
3. 🐍 Snake Game
4. 🧱 Brick Breaker
5. 🏎️ Car Racing
6. 👾 Alien Attack (Space Invaders style with shields & enemy fire)
7. 🐦 Flappy Bird
8. ❌ Tic Tac Toe (vs Smart AI or 2 Players)
9. 🧠 Memory Match
10. ✊ Rock Paper Scissors
11. 🔨 Whack a Mole
12. 🏓 Pong (vs moving AI paddle)
13. 🌀 Maze Runner (3 solvable levels with gems)
14. 🪙 Catch Coins
15. 🔢 Number Puzzle (guaranteed solvable shuffle + arrow keys)

## Run Locally
```bash
python3 -m http.server 8080
```
Then open `http://localhost:8080`.

## Permanent Free Publishing Options
Because this is a pure static site (no server or build step needed), you can host it permanently for free on any of these platforms:

1. **GitHub Pages (Recommended for long-term stability)**
   - Push this folder to a public GitHub repository.
   - Open **Settings → Pages → Build and deployment → Source: Deploy from a branch**, select `main` and `/ (root)`, and save.
   - Live forever at `https://<your-username>.github.io/<repo-name>/`.

2. **Cloudflare Pages**
   - Connect your GitHub repo or drag-and-drop this folder in Cloudflare Dashboard → **Workers & Pages → Create → Pages → Upload assets**.
   - Free unlimited bandwidth on Cloudflare's global edge network.

3. **Vercel / Netlify**
   - Drag and drop this folder into Netlify Drop or import the repo into Vercel (no build command, output directory `.`).

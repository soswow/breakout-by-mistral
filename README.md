# Neon Breakout

A dependency-free Breakout/Arkanoid game. Was made as a test of locally running Mistral LLM capabilities. You can find exact prompt I've used [./PROMPT.md](./PROMPT.md)

You can play at [https://soswow.github.io/breakout-by-mistral/](https://soswow.github.io/breakout-by-mistral/)

## Play

Open `index.html` directly in a browser. No server, install, or build step is needed.

- **Mouse / touch drag:** move the paddle
- **A / D or Left / Right:** move the paddle with the keyboard
- **Click, Space, or Enter:** start and launch
- **P or Escape:** pause / resume
- **R:** restart
- **M:** toggle sound

Clear all five levels before losing three lives. Bricks can drop power-ups for a wider paddle, slow motion, multiball, or an extra life. Sound is synthesized with the Web Audio API, and the high score is saved locally when browser storage is available.

## Deploy to GitHub Pages

The included GitHub Actions workflow publishes the game whenever changes are pushed to `main`. It can also be started manually from the **Actions** tab.

For the first deployment, open **Settings → Pages** in the repository and set **Build and deployment → Source** to **GitHub Actions**. After the next workflow run finishes, open **Settings → Pages** to find the game's URL. For a project site, it will normally be `https://<username>.github.io/<repository>/`.

No build dependencies or secrets are required.

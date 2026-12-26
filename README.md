# JooJoo-Flowers

A red rose that grows out of the words “I love you”, written in 138 languages. Watch it bloom, then drag to turn it and scroll or pinch
to come closer.

## Put it on Vercel

1. Open https://vercel.com/new and import this repository.
2. Press **Deploy**. There is nothing to set. Every push to `main` then updates the site.

## Run it on a computer

```bash
npm install
npm run dev      # while changing it
npm run build    # writes the finished site to dist/
```

## What is where

| File | What is in it |
| --- | --- |
| `index.html`, `src/style.css` | The page: its title, the line under the rose and the two buttons. |
| `src/rose.js` | The petals, leaves and stem, when each appears, and which phrase sits where. |
| `src/shaders.js` | The shapes and colours, computed on the graphics card. |
| `src/main.js` | The scene, the camera's path (`SHOTS`) and the controls. |
| `atlas/phrases.json` | The phrases. After changing one, run `npm install && npm run bake` in `atlas/` (needs Playwright), and correct “138” in `index.html`. |
| `public/rose.jpg` | The picture shown when someone shares the link. |

All phrases are drawn into one image beforehand (`src/atlas.webp`), so every device shows every script, whatever fonts it has.

Fonts: Lora and Noto, under the SIL Open Font License. The idea of a flower made of “I love you” comes from a reel by @animate.py; the
code here is new.

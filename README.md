# JooJoo-Flowers

A teddy bear sits in a bedroom, and his tummy is a capsule machine. Press him and one capsule pops out. Inside is one of thirteen
animations. Most of them are drawn with the words “I love you” in 138 languages; one is a walk through a field of flowers, and one
a bouquet of roses. Nothing comes twice until all of them have been found, and the page remembers which ones you have.

## Put it on Vercel

1. Open https://vercel.com/new and import this repository.
2. Press **Deploy**. There is nothing to set. Every push to `main` then updates the site.

## Run it on a computer

```bash
npm install
npm run dev      # while changing it
npm run build    # writes the finished site to dist/
```

## Change what is in the capsules

Everything is in `src/prizes.js`: the names, the line at the end of each scene, and how rare each one is.

- **Take a scene out:** delete its line in `PRIZES` and its `import` at the top. Its files in `src/scenes/` and `src/album/` can then go too.
- **Add one:** write it in `src/scenes/` (`dandelion.js` is a good example), add its line to `PRIZES`, and take its album picture (below).
- **Show one directly:** add its id to the address, for example `/#rose`.

## What is where

| File | What is in it |
| --- | --- |
| `index.html`, `src/style.css` | The page: its texts, buttons and the album. |
| `src/main.js` | What happens when: the press, the scene, the album, the camera and the controls. |
| `src/teddy.js`, `src/plush.js` | The teddy: his fur, face, habits and the capsule machine. |
| `src/room.js`, `src/focus.js` | His room, and the soft blur behind him. |
| `src/scenes/` | One file for each animation. |
| `src/kit.js` | What the scenes share: phrases, points of light, skies, reflections. |
| `src/flowers.js` | Roses, leaves and loose petals, for the flower field and the bouquet. |
| `src/album/`, `public/teddy.jpg` | Pictures of the scenes, and the one shown when someone shares the link. |
| `tools/` | Makes the pictures. The site itself doesn't need it. |

Two things are made beforehand with the tools (both need Playwright with Chromium):

```bash
cd tools
npm install
npm run bake                    # after changing a phrase in phrases.json
npm run pictures -- rose teddy  # after changing how a scene, or the teddy, looks
```

The phrases are drawn into one image (`src/atlas.webp`), so every device shows every script, whatever fonts it has.

Fonts: Lora, Noto and Fredoka, under the SIL Open Font License. The idea of a flower made of “I love you” comes from a reel by
@animate.py, and the bouquet follows [Ascii Flower Bouquet](https://github.com/alishsharma17/Ascii-Flower-Bouquet-) by Alish Sharma
(MIT licence). The code here is new.

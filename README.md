# JooJoo-Flowers

The page opens with one question: “Is this your first time here?”

- **Yes** leads through “Through My Eyes”, a film of five and a half minutes that plays in the browser in 3D, and from its last screen on to the teddy.
- **No** leads straight to the teddy bear. His tummy is a capsule machine: press him and one capsule pops out. Inside is one of
  thirteen animations. Most of them are drawn with the words “I love you” in 138 languages; one is a walk through a field of flowers,
  and one a bouquet of roses. Nothing comes twice until all of them have been found, and the page remembers which ones you have.

## Put it on Vercel

1. Open https://vercel.com/new and import this repository.
2. Press **Deploy**. There is nothing to set. Every push to `main` then updates the site.

## Run it on a computer

```bash
npm install
npm run dev      # while changing it
npm run build    # writes the finished site to dist/
```

## Change the words of the story

They are all in `src/story/words.js`, scene by scene. Each line stays long enough to be read, and the scenes, the camera and the
music follow by themselves. The three lines of the last screen are there too (`LAST`).

## Change what is in the capsules

Everything is in `src/prizes.js`: the names, the line at the end of each scene, and how rare each one is.

- **Take a scene out:** delete its line in `PRIZES` and its `import` at the top. Its files in `src/scenes/` and `src/album/` can then go too.
- **Add one:** write it in `src/scenes/` (`dandelion.js` is a good example), add its line to `PRIZES`, and take its album picture (below).

## Links that skip the question

`/#teddy` opens the teddy, and the id of a scene opens that scene, for example `/#rose`.

## What is where

| File | What is in it |
| --- | --- |
| `index.html`, `src/main.js`, `src/welcome.css` | The first page with its question, and the way on from there. |
| `src/story/words.js` | The words of the story, and how long each scene is. |
| `src/story/index.js`, `player.js`, `script.js`, `sound.js` | How it plays: the clock, the words on the screen, the buttons, the music. |
| `src/story/film.js`, `world.js`, `real.js`, `ground.js` | Its picture: the camera, the valley and the lake, light and shadow, grass. |
| `src/story/light.js`, `mirrors.js`, `moments.js`, `jar.js`, `tree.js`, `shore.js` | Its scenes, one after the other (`shore.js` has the last two). |
| `src/story/real/` | Its scanned models and photographs, made small for the web. `small/` has lighter pictures for phones. |
| `src/capsules.js`, `src/style.css` | The teddy’s page: the press, the scene, the album, the camera and the controls. |
| `src/teddy.js`, `src/plush.js` | The teddy: his fur, face, habits and the capsule machine. |
| `src/room.js`, `src/focus.js` | His room, and the soft blur behind him. |
| `src/scenes/` | One file for each animation. |
| `src/kit.js`, `src/flowers.js` | What the scenes share: phrases, points of light, skies, reflections, roses. |
| `src/album/`, `public/lake.jpg` | Pictures of the scenes, and the one shown when someone shares the link. |
| `tools/` | Makes the pictures. The site itself doesn’t need it. |

Two things are made beforehand with the tools (both need Playwright with Chromium):

```bash
cd tools
npm install
npm run bake                    # after changing a phrase in phrases.json
npm run pictures -- rose lake   # after changing how a scene, or the lake, looks
```

The phrases are drawn into one image (`src/atlas.webp`), so every device shows every script, whatever fonts it has.

## Credits

The scanned 3D models in the story are by Arnold Konrad, mohamedhussien, Asylum Nox, Marek Picheta, Ankledot, Vyacheslav, Ikki_3d,
DatSketch, Ahmed Kchikich, gelmi.com.br, Adrian Sheremet, MoralesRandy, shuvalov.di, 3dhdscan, Awen Couëllan, kelvladmail,
rufusrockwell, evolveduk and Lassi Kaukonen, all under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). They were made
smaller and partly recoloured. `src/credits.js` lists every model with its link, and the album shows that list at its end.

Skies, pebbles, soil and photographs are from [Poly Haven](https://polyhaven.com) (CC0). The valley is St. Mary Lake in Montana, from
[Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (USGS, NASA); its colours contain modified Copernicus Sentinel data 2024.

Fonts: Cormorant Garamond, Amiri, Lora, Noto and Fredoka, under the SIL Open Font License. The idea of a flower made of “I love you”
comes from a reel by @animate.py, and the bouquet follows [Ascii Flower Bouquet](https://github.com/alishsharma17/Ascii-Flower-Bouquet-)
by Alish Sharma (MIT licence). The code here is new.

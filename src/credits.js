// Whose work is in the story. The album shows this at its end; the licences ask for it, and they deserve it.
const by = "https://sketchfab.com/3d-models/";
/** What it is, who made it, and its number on Sketchfab. All under CC BY 4.0; here they are smaller, and some have other colours. */
export const MODELS = [
  ["Ornate Mirror", "Arnold Konrad", "68a8a9f27f6f4fb3b9d568bbb5db1086"],
  ["Ornate Mirror 01", "mohamedhussien", "a3ad19a9186b445b9fae07f9f36f3bce"],
  ["Silver Handmirror", "Asylum Nox", "4db73a160737479b9f345375b9c3d792"],
  ["Retro Phone", "Marek Picheta", "45b918bd55994205921d251728b74e43"],
  ["Headphones", "Ankledot", "4e902017e4624547b440da0a6658a689"],
  ["Funny Rubber Chicken", "Vyacheslav", "ecaa22bd52ee46b1bc56c8b366391b58"],
  ["Rubber duck", "Ikki_3d", "f1de4fc390db4266a509b9739350512a"],
  ["Phone", "DatSketch", "05dfc991665e45c68c8b7062136c0c6e"],
  ["Coffee Cup", "Ahmed Kchikich", "992750b0df674378989fa915b0688ce1"],
  ["Old Tree", "gelmi.com.br", "5793911821d04f73926ac4ab1d46727a"],
  ["Realistic Pine", "Adrian Sheremet", "d0937b7682e74e359a7b00dbc73d03b7"],
  ["Adirondack Chair", "MoralesRandy", "e7ee61ce3f8448d39983edb5455c93c8"],
  ["Lantern", "shuvalov.di", "6a440d28424c451098a6ebbe51c848c7"],
  ["Stump in the meadow 3", "3dhdscan", "e5317637f57d48b6ba0668cc7c074498"],
  ["Rock and Pebbles", "Awen Couëllan", "ae1fd1caa7654592a4a9cfff9decc957"],
  ["Mossy Rock", "Awen Couëllan", "fa72caff949c42ad88ed066565645966"],
  ["Lump Grass", "kelvladmail", "f0b6be6d7ec94f2ca9364e505ecc9ea6"],
  ["Lupine Plant", "rufusrockwell", "bf30f1110c174d4baedda0ed63778439"],
  ["Daisy", "evolveduk", "bb3f6ca7d00a489b9a356fb88f011565"],
  ["Cosmos Flower", "Lassi Kaukonen", "a7b24492647640ab9c0efcd58995df7f"],
];

/** The list as a part of the page, folded up. */
export function credits() {
  const root = document.createElement("details"), title = document.createElement("summary"), link = (text, href) => Object.assign(document.createElement("a"), { textContent: text, href, target: "_blank", rel: "noopener" }), p = (...parts) => { const e = document.createElement("p"); e.append(...parts); return e; };
  root.id = "credits";
  title.textContent = "Credits";
  root.append(title,
    p("3D models in the story, made smaller and partly recoloured, under ", link("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"), ": ", ...MODELS.flatMap(([name, who, id], i) => [i ? ", " : "", link(name, by + id), ` by ${who}`]), "."),
    p("Skies, pebbles, soil and the photographs: ", link("Poly Haven", "https://polyhaven.com"), " (CC0). The valley is St. Mary Lake in Montana, from ", link("Terrain Tiles", "https://registry.opendata.aws/terrain-tiles/"), " (USGS, NASA) and modified Copernicus Sentinel data 2024."),
    p("The bouquet follows ", link("Ascii Flower Bouquet", "https://github.com/alishsharma17/Ascii-Flower-Bouquet-"), " by Alish Sharma. Fonts: Cormorant Garamond, Amiri, Lora, Noto and Fredoka."));
  return root;
}

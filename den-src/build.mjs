import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";

const decoder = await build({
  entryPoints: ["den-src/decoder.js"],
  bundle: true,
  format: "iife",
  minify: true,
  write: false
});
const app = await build({
  entryPoints: ["den-src/viewer.js"],
  bundle: true,
  format: "iife",
  minify: true,
  legalComments: "inline",
  define: { __MESHOPT_SOURCE__: JSON.stringify(decoder.outputFiles[0].text) },
  write: false
});
const notices = await Promise.all([
  "node_modules/@babylonjs/core/license.md",
  "node_modules/@babylonjs/loaders/license.md",
  "node_modules/meshoptimizer/LICENSE.md"
].map((path) => readFile(path, "utf8")));

let page = await readFile("den.html", "utf8");
const assignment = page.lastIndexOf("\nden.srcdoc=") + 1;
if (assignment === 0) throw new Error("Embedded Den viewer not found.");
const start = assignment + "den.srcdoc=".length;
if (page[start] !== '"') throw new Error("Unexpected embedded viewer format.");
let end = start + 1;
for (; end < page.length; end++) {
  if (page[end] === "\\") end++;
  else if (page[end] === '"') break;
}
if (end >= page.length) throw new Error("Unterminated embedded viewer.");
let viewer = JSON.parse(page.slice(start, end + 1));
const marker = '<script>if(window!==parent)document.body.classList.add("embedded","framed");';
const scriptStart = viewer.indexOf(marker);
const scriptEnd = viewer.lastIndexOf("</script>");
if (scriptStart < 0 || scriptEnd < scriptStart) throw new Error("Embedded viewer script not found.");
const bundle = `${app.outputFiles[0].text}\n/*\n${notices.join("\n\n")}\n*/`.replace(/<\/script/gi, "<\\/script");
viewer = viewer.slice(0, scriptStart) + marker + bundle + viewer.slice(scriptEnd);
const encoded = JSON.stringify(viewer).replace(/</g, "\\u003c");
page = page.slice(0, start) + encoded + page.slice(end + 1);

function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
async function updateArticle(id, title, source, description, sections) {
  const contents = await readFile(source, "utf8");
  const beginning = page.indexOf(`<article id="${id}"`);
  const ending = page.indexOf("</article>", beginning);
  if (beginning < 0 || ending < 0) throw new Error(`Missing walkthrough section ${id}.`);
  const starts = sections.map((section) => section.from ? contents.indexOf(section.from) : 0);
  if (starts.some((position, i) => position < 0 || (i > 0 && position <= starts[i - 1]))) {
    throw new Error(`Cannot locate source sections in ${source}.`);
  }
  const walkthrough = sections.map((section, i) => {
    const code = contents.slice(starts[i], starts[i + 1] ?? contents.length);
    return `<details${i === 0 ? " open" : ""}><summary>${section.title}</summary><p>${section.description}</p><pre class="code" tabindex="0">${escapeHtml(code)}</pre></details>`;
  }).join("");
  const article = `<article id="${id}" hidden><div class="lead"><h3>${title}</h3><span>${source}</span></div><p>${description}</p>${walkthrough}</article>`;
  page = page.slice(0, beginning) + article + page.slice(ending + "</article>".length);
}
await updateArticle("p1", "From photos to records", "den-src/art.js", "The album images are assigned once each and applied to the model's display surfaces.", [
  { title: "Load the collection", description: "The images are decoded once. Each cover can be assigned only once, and the final audit verifies that all 25 are used." },
  { from: "export function pinboard", title: "Map the display surfaces", description: "The mesh vertices are transformed into room coordinates. Small frames are identified separately and assigned individual covers." },
  { from: "  const poster =", title: "Arrange the record wall", description: "Canvas textures draw frames, mats and covers, then Babylon.js applies them to the model's display meshes." }
]);
await updateArticle("p2", "A room you can walk through", "den-src/viewer.js", "Babylon.js loads the compressed model, adds the artwork and lighting, and provides the camera used for the preset views and walking controls.", [
  { title: "Choose the views", description: "Each preset stores a camera position, a target and a field of view. The Studio view opens first." },
  { from: "function size()", title: "Position the camera", description: "The viewer adjusts the render resolution and field of view to the available space, then points the Babylon.js camera at the selected target." },
  { from: "function panel(on)", title: "Switch views", description: "A short fade accompanies each view change. Rendering is refreshed when the scene or camera changes." },
  { from: "const walls =", title: "Keep movement inside the room", description: "Collision boxes represent walls and furniture so walking does not pass through them." },
  { from: "function controls()", title: "Explore the room", description: "Mouse, touch, keyboard and joystick controls move the camera, zoom, switch views and open the help panel." },
  { from: "async function start()", title: "Load the model", description: "Babylon.js and the bundled Meshopt decoder load the compressed glTF model. The album covers replace the original display surfaces." },
  { from: "  const livingTexture =", title: "Add the views outside", description: "Textured geometry supplies the adjacent room and backyard beyond the doors and windows." },
  { from: "  const hemi =", title: "Light and start the scene", description: "Ambient, point and spot lights provide the daylight and evening settings. The viewer waits for the scene to be ready before displaying it." }
]);
await updateArticle("p3", "Bundle the viewer", "den-src/build.mjs", "Run npm install and npm run build:den to bundle Babylon.js and update the embedded viewer and source walkthrough.", [
  { title: "Build the embedded viewer", description: "esbuild bundles the renderer, loader, decoder and artwork. The build preserves the embedded room model and updates the walkthrough from the source files." }
]);
page = page.replace(/Three\.js draws that model in the browser, adds the album covers and lets you walk around\. The five files below total 930 lines, including 370 for the original model, 132 for the album covers and 388 for the WebGL app\. The build script and HTML template account for the remaining 40\. These counts exclude libraries, image data and the exported model\./, "Babylon.js draws that model in the browser, adds the album covers and lets you walk around. The source walkthrough includes the original Blender model, the current viewer and its build script.");
page = page.replace(/(<footer><span>The Den &nbsp; \/ &nbsp; Blender · )[^<]+( · WebGL 2<\/span>)/, "$1Babylon.js$2");
page = page.replace("This is the viewer’s input template. The build script fills the model, living-room and script placeholders. The separate article around it handles the side-by-side comparison.", "The viewer uses this interface for its controls. The build script retains the embedded model and images while replacing the renderer.");
await writeFile("den.html", page);

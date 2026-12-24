import { pinboard, loadArt, audit } from "./art.js";
import * as B from "@babylonjs/core";
import "@babylonjs/loaders/glTF";
import boxes from "./boxes.js";
const $ = (s) => document.querySelector(s), cv = $("#scene"), status = $("#status");
const icons = { sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5 M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0", moon: "M20.7 14.1A9 9 0 0 1 9.9 3.3a9 9 0 1 0 10.8 10.8Z", help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.83c-1 .5-1 1-1 2M12 17h.01", full: "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6", prev: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", up: "M6 15l6-6 6 6", eye: "M2 12Q12 -3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0" };
const icon = (k) => '<svg viewBox="0 0 24 24"><path d="' + icons[k] + '"/></svg>';
document.querySelectorAll("[data-i]").forEach((el) => el.innerHTML = icon(el.dataset.i));
const mobile = matchMedia("(pointer:coarse)").matches;
if (mobile) $("#hint").textContent = "Drag to look  ·  Joystick to walk  ·  Pinch to zoom";
if (!document.fullscreenEnabled) $("#full").hidden = true;
const presets = [
  ["Studio", 0.58, 1.54, 1.77, 4.5, 1.24, 1.35, 70],
  ["Guitar wall", 3.04, 1.87, 2.23, 3.04, 2.2, 0.17, 43],
  ["Workstation", 3.78, 1.43, 1.66, 3.12, 1.04, 0.31, 66],
  ["Library", 3.74, 1.58, 1.2, 5.35, 1.36, 1.83, 66],
  ["Reading nook", 2.63, 1.43, 1.17, 0.9, 1, 2.16, 62],
  ["Backyard", 2.15, 1.63, 1.82, 0.18, 1.44, 1.51, 72],
  ["Record wall", 2.552, 1.61, 1.6, 2.552, 1.61, 3.03, 54],
  ["French doors", 3.945, 1.38, 1.24, 3.892, 1.25, 3.95, 63]
];
let renderer, camera, scene, active = 0, dirty = true, hidden = false, busy = false, night = false, keys = new Set(), sx = 0, sy = 0, baseFov = 66, zoom = 1;
function size() {
  let w = innerWidth, h = innerHeight;
  renderer.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, Math.sqrt((mobile ? 35e5 : 84e5) / (w * h))));
  renderer.resize();
  fov();
}
function fov() {
  const aspect = renderer.getRenderWidth() / renderer.getRenderHeight();
  camera.fov = B.Tools.ToRadians(Math.min(96, baseFov * Math.max(1, Math.min(1.4, 1.23 / aspect))) / zoom);
  dirty = true;
}
function setView(i) {
  active = (i + presets.length) % presets.length;
  let [title, x, y, z, tx, ty, tz, f] = presets[active];
  baseFov = f;
  zoom = 1;
  camera.position.set(x, y, z);
  camera.setTarget(new B.Vector3(tx, ty, tz));
  fov();
  if (window !== parent) parent.postMessage({ view: active }, "*");
  $("#vname").textContent = title;
  $("#count").textContent = "0" + (active + 1);
  [...$("#panel").children].forEach((b, k) => b.classList.toggle("active", k === active));
}
function panel(on) {
  $("#panel").hidden = !on;
  $("#view").setAttribute("aria-expanded", String(on));
  $("#hint").style.opacity = 0;
}
function jump(i) {
  if (busy) return;
  panel(false);
  busy = true;
  $("#wash").style.opacity = 1;
  setTimeout(() => {
    setView(i);
    render();
    $("#wash").style.opacity = 0;
    busy = false;
  }, 215);
}
function clean(v) {
  hidden = v;
  for (let id of ["header", "footer", "#shade"]) $(id).hidden = v;
  panel(false);
}
function render() {
  if (dirty) {
    scene.render();
    dirty = !scene.isReady();
  }
}
const walls = boxes.map(([name, [x, z, _], [w, d, h], a]) => [x, z, w / 2, d / 2, Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]);
function free(x, z) {
  if (x < 0.36 || x > 5.32 || z < 0.2 || z > 2.92) return false;
  return !walls.some(([cx, cz, w, d, c, s]) => {
    let u = x - cx, v = z - cz;
    return Math.max(0, Math.abs(u * c + v * s) - w) ** 2 + Math.max(0, Math.abs(v * c - u * s) - d) ** 2 < 0.129 ** 2;
  });
}
function controls() {
  presets.forEach(([title], i) => {
    let b = document.createElement("button");
    b.innerHTML = '<span class="gold">0' + (i + 1) + "</span>" + title;
    b.onclick = () => jump(i);
    $("#panel").append(b);
  });
  $("#prev").onclick = () => jump(active - 1);
  $("#next").onclick = () => jump(active + 1);
  $("#view").onclick = () => panel($("#panel").hidden);
  $("#help").onclick = () => {
    panel(false);
    $("#guide").showModal();
  };
  $("#close").onclick = () => $("#guide").close();
  $("#hide").onclick = () => clean(true);
  $("#full").onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  const stick = $("#stick"), nub = $("#nub");
  function drive(e) {
    let b = stick.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2, d = Math.max(b.width * 0.32, Math.hypot(x, y));
    sx = x / d;
    sy = -y / d;
    nub.style.transform = "translate(" + sx * 26 + "px," + -sy * 26 + "px)";
  }
  stick.onpointerdown = (e) => {
    panel(false);
    stick.setPointerCapture(e.pointerId);
    drive(e);
  };
  stick.onpointermove = (e) => {
    if (stick.hasPointerCapture(e.pointerId)) drive(e);
  };
  stick.onlostpointercapture = () => {
    sx = sy = 0;
    nub.style.transform = "none";
  };
  let pts = new Map(), moved = 0;
  const distance = () => {
    let [a, b] = pts.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  function magnify(f) {
    zoom = Math.max(0.85, Math.min(3.6, zoom * f));
    fov();
  }
  cv.onpointerdown = (e) => {
    panel(false);
    cv.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, e);
    moved = 0;
  };
  cv.onpointermove = (e) => {
    let p = pts.get(e.pointerId);
    if (!p) return;
    let dx = e.x - p.x, dy = e.y - p.y, dist = pts.size === 2 ? distance() : 0;
    pts.set(e.pointerId, e);
    moved += Math.abs(dx) + Math.abs(dy);
    if (dist) {
      magnify(distance() / dist);
      return;
    }
    let scale = B.Tools.ToDegrees(camera.fov) * 0.018 / innerHeight;
    camera.rotation.y += dx * scale;
    camera.rotation.x = Math.max(-1.45, Math.min(1.45, camera.rotation.x + dy * scale));
    dirty = true;
  };
  cv.onpointerup = (e) => {
    if (hidden && moved < 5) clean(false);
    pts.delete(e.pointerId);
  };
  cv.onlostpointercapture = (e) => pts.delete(e.pointerId);
  cv.onwheel = (e) => {
    if (document.body.classList.contains("framed") && !e.ctrlKey) return;
    e.preventDefault();
    magnify(Math.exp(-e.deltaY * (e.ctrlKey ? 9e-3 : 13e-4)));
  };
  window.onkeydown = (e) => {
    if (e.key.startsWith("Arrow")) e.preventDefault();
    if ($("#guide").open) return;
    let k = e.key.toLowerCase();
    keys.add(k);
    if (e.repeat) return;
    if (k === "h") clean(!hidden);
    if (k === "escape") {
      panel(false);
      clean(false);
    }
    if (k === "r") jump(0);
    if (/^[1-8]$/.test(k)) jump(+k - 1);
  };
  window.onkeyup = (e) => keys.delete(e.key.toLowerCase());
  window.onblur = () => {
    keys.clear();
    sx = sy = 0;
    pts.clear();
  };
  let last = performance.now();
  function tick(now) {
    let dt = Math.min(0.045, (now - last) / 1e3);
    last = now;
    let u = sx + Number(keys.has("d") || keys.has("arrowright")) - Number(keys.has("a") || keys.has("arrowleft")), v = sy + Number(keys.has("w") || keys.has("arrowup")) - Number(keys.has("s") || keys.has("arrowdown"));
    if ((u || v) && !busy && !$("#guide").open) {
      let ang = camera.rotation.y, c = Math.cos(ang), s = Math.sin(ang), p = camera.position, d = dt * (keys.has("shift") ? 0.38 : 1.06) / Math.max(1, Math.hypot(u, v));
      let x = p.x + (u * c - v * s) * d, z = p.z - (v * c + u * s) * d;
      if (free(x, p.z)) p.x = x;
      if (free(p.x, z)) p.z = z;
      dirty = true;
    }
    render();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
async function start() {
  renderer = new B.Engine(cv, true, { powerPreference: "high-performance" });
  scene = new B.Scene(renderer);
  scene.useRightHandedSystem = true;
  scene.clearColor = B.Color4.FromHexString("#e2e4d8ff");
  camera = new B.FreeCamera("viewer", new B.Vector3(0, 0, 0), scene);
  camera.minZ = 0.021;
  camera.maxZ = 24;
  scene.activeCamera = camera;
  size();
  window.onresize = size;
  status.textContent = "Loading album artwork…";
  await loadArt();

  status.textContent = "Loading the room…";
  const decoderUrl = URL.createObjectURL(new Blob([__MESHOPT_SOURCE__], { type: "text/javascript" }));
  B.MeshoptCompression.Configuration = { decoder: { url: decoderUrl } };
  const bin = atob(window.DATA);
  window.DATA = null;
  const bytes = Uint8Array.from(bin, (character) => character.charCodeAt(0));
  const modelData = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const model = await B.ImportMeshAsync(modelData, scene, { pluginExtension: ".glb" });
  URL.revokeObjectURL(decoderUrl);
  status.textContent = "Setting the lights…";
  let yardTexture;
  const shadowMeshes = [];
  for (const mesh of model.meshes) {
    if (!mesh.material || !mesh.getVerticesData(B.VertexBuffer.PositionKind)) continue;
    mesh.computeWorldMatrix(true);
    if (["Mementos", "Medals", "Portrait", "Clippings", "Cavern Club print"].includes(mesh.material.name)) pinboard(mesh);
    const material = mesh.material;
    if (["Adjacent room", "Backyard", "Garden", "Porch", "Lawn", "Cedar soffit"].includes(material.name)) {
      if (material.name === "Backyard") yardTexture = material.albedoTexture;
      mesh.setEnabled(false);
      continue;
    }
    if (material.alpha < 1) material.alpha = 0.044;
    if (material.name === "Warm LED") material.emissiveColor = new B.Color3(1, 0.75, 0.4);
    mesh.receiveShadows = true;
    if (material.alpha === 1 && material.name !== "Warm LED") shadowMeshes.push(mesh);
  }
  audit();
  if (!yardTexture) throw new Error("The backyard texture is missing from the model.");

  const livingTexture = new B.Texture(window.LOUNGE, scene, false, true);
  window.LOUNGE = null;
  const living = new B.StandardMaterial("adjacent room", scene);
  living.diffuseTexture = livingTexture;
  living.emissiveTexture = livingTexture;
  living.backFaceCulling = false;
  living.disableLighting = true;
  const lx = 3.892, back = 4.82, front = 3.09, left = lx - 2.57, right = lx + 2.57;
  function panel3d(points, uv, mat = living) {
    const mesh = new B.Mesh("room backdrop", scene);
    const data = new B.VertexData();
    data.positions = points;
    data.uvs = uv;
    data.indices = [0, 1, 2, 0, 2, 3];
    data.normals = [];
    B.VertexData.ComputeNormals(data.positions, data.indices, data.normals);
    data.applyToMesh(mesh);
    mesh.material = mat;
  }
  const lo = 1 - 706 / 1024, hi = 1 - 123 / 1024, h = 2.77;
  panel3d([left, 0, back, right, 0, back, right, h, back, left, h, back], [1, lo, 0, lo, 0, hi, 1, hi]);
  panel3d([left, -0.003, front, right, -0.003, front, right, 0, back, left, 0, back], [1, 0.002, 0, 0.002, 0, lo, 1, lo]);
  panel3d([left, h, front, right, h, front, right, h, back, left, h, back], [1, 1, 0, 1, 0, hi, 1, hi]);
  for (const x of [left, right]) {
    const sideWall = new B.StandardMaterial("side wall", scene);
    sideWall.emissiveColor = B.Color3.FromHexString("#887763");
    sideWall.backFaceCulling = false;
    sideWall.disableLighting = true;
    panel3d([x, 0, front, x, h, front, x, h, back, x, 0, back], [0, 0, 0, 1, 1, 1, 1, 0], sideWall);
    for (const [y, dy, color] of [[0.08, 0.16, "#362925"], [2.66, 0.22, "#514134"], [1.09, 0.06, "#514134"]]) {
      const trim = B.MeshBuilder.CreateBox("trim", { width: 0.05, height: dy, depth: back - front }, scene);
      trim.position.set(x, y, (front + back) / 2);
      const mat = new B.StandardMaterial("trim", scene);
      mat.emissiveColor = B.Color3.FromHexString(color);
      mat.disableLighting = true;
      trim.material = mat;
    }
  }
  const pano = yardTexture.clone();
  pano.uOffset = pano.vOffset = 0;
  pano.uScale = pano.vScale = 1;
  pano.wAng = 0;
  pano.wrapU = pano.wrapV = B.Texture.MIRROR_ADDRESSMODE;
  const gardenMat = new B.StandardMaterial("garden panorama", scene);
  gardenMat.diffuseTexture = pano;
  gardenMat.backFaceCulling = false;
  gardenMat.disableLighting = true;
  const vertices = [], uvs = [], indices = [], steps = 192;
  const rings = [[0.04, -0.26, 1.48], [1.6, -0.26, 1.16], [3.2, -0.26, 1], [5, -0.26, 0.84], [7.6, -0.26, 0.72], [10, -0.26, 0.65], [10, 1.58, 0.486], [10, 7.2, 0], [10, 13, -0.38], [0.04, 13, -0.65]];
  rings.forEach(([r, y, v], k) => {
    for (let j = 0; j <= steps; j++) {
      const ang = (j / steps - 0.5) * Math.PI * 2, i = k * (steps + 1) + j;
      vertices.push(0.85 - r * Math.cos(ang), y, 1.55 + r * Math.sin(ang));
      uvs.push(0.5 + ang / 2.3, v);
      if (k && j) {
        const x = vertices[i * 3], z = vertices[i * 3 + 2];
        if (x <= 1.3 || z <= 3.09) indices.push(i - steps - 2, i - 1, i, i, i - steps - 1, i - steps - 2);
      }
    }
  });
  const garden = new B.Mesh("garden panorama", scene), data = new B.VertexData();
  data.positions = vertices;
  data.uvs = uvs;
  data.indices = indices;
  data.normals = [];
  B.VertexData.ComputeNormals(vertices, indices, data.normals);
  data.applyToMesh(garden);
  garden.material = gardenMat;

  const hemi = new B.HemisphericLight("ambient", new B.Vector3(0, 1, 0), scene);
  hemi.groundColor = new B.Color3(0.45, 0.41, 0.34);
  function point(name, x, y, z, color, range) {
    const light = new B.PointLight(name, new B.Vector3(x, y, z), scene);
    light.diffuse = B.Color3.FromHexString(color);
    light.range = range;
    return light;
  }
  const wash = point("wash", 0.62, 1.87, 1.26, "#e0eeff", 6);
  const lamp = point("lamp", 1.71, 1.37, 2.8, "#ffbd74", 2.3);
  const ceiling = point("ceiling", 4.5, 2.53, 1.41, "#ffe1bf", 4);
  const key = new B.SpotLight("key", new B.Vector3(2.58, 2.64, 1.64), new B.Vector3(0.62, -1.84, -1.08).normalize(), 2.56, 1.55, scene);
  const shadow = new B.ShadowGenerator(2048, key);
  shadow.usePercentageCloserFiltering = true;
  for (const mesh of shadowMeshes) shadow.addShadowCaster(mesh);
  function lighting() {
    hemi.intensity = night ? 0.48 : 1.08;
    wash.intensity = night ? 0.35 : 4.8;
    lamp.intensity = night ? 2.05 : 0.35;
    ceiling.intensity = night ? 1.75 : 1.35;
    key.diffuse = B.Color3.FromHexString(night ? "#ffcc8e" : "#ffeed9");
    key.intensity = night ? 5.6 : 4.6;
    living.emissiveColor = night ? new B.Color3(0.79, 0.6, 0.42) : B.Color3.White();
    gardenMat.emissiveColor = night ? new B.Color3(0.115, 0.19, 0.34) : B.Color3.White();
    $("#light").innerHTML = icon(night ? "moon" : "sun") + "<span>" + (night ? "Evening" : "Daylight") + "</span>";
    dirty = true;
  }
  $("#light").onclick = () => { night = !night; lighting(); };
  lighting();
  await scene.whenReadyAsync();
  controls();
  setView(0);
  render();
  window.showView = jump;
  if (window !== window.parent) {
    document.body.classList.add("framed");
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("#guide").open) parent.postMessage("exit-den", "*");
    });
    parent.postMessage("den-ready", "*");
  }
  $("#start").style.opacity = 0;
  setTimeout(() => $("#start").remove(), 520);
  setTimeout(() => $("#hint").style.opacity = 0, 7200);
}
start().catch((e) => {
  console.error(e);
  status.textContent = "Could not start 3D. Open this file in a WebGL 2 browser. " + e.message;
});

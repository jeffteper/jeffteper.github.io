import * as B from "@babylonjs/core";
import images from "./covers.json";
const covers = [], used = new Set();
function sleeve(i) {
  if (!covers[i] || used.has(i)) throw Error("Album assignment " + i);
  used.add(i);
  return covers[i];
}
export function audit() {
  console.log("Unique albums:", used.size, "of", covers.length);
  if (used.size !== covers.length) throw Error("Missing album");
}
let next = 17;
export async function loadArt() {
  await Promise.all(images.map(async (src, i) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    covers[i] = img;
  }));
}
export function pinboard(o) {
  const coords = o.getVerticesData(B.VertexBuffer.PositionKind), points = [];
  const world = o.computeWorldMatrix(true);
  for (let i = 0; i < coords.length; i += 3) {
    points.push(B.Vector3.TransformCoordinates(B.Vector3.FromArray(coords, i), world));
  }
  function box(vertices) {
    const min = vertices[0].clone(), max = vertices[0].clone();
    for (const point of vertices) {
      min.minimizeInPlace(point);
      max.maximizeInPlace(point);
    }
    return { min, max, size: max.subtract(min) };
  }
  const area = box(points), size = area.size;
  let side = size.z > size.x, width = side ? size.z : size.x, height = size.y;
  if (width < 0.6 && height > 0.45) {
    o.setEnabled(false);
    return;
  }
  if (height < 0.33) {
    let root = function(i) {
      while (i !== roots[i]) i = roots[i];
      return i;
    };
    const indices = o.getIndices() || points.map((_, i) => i), roots = points.map((_, i) => i);
    for (let i = 0; i < indices.length; i += 3) {
      for (let j2 = 1; j2 < 3; j2++) roots[root(indices[i + j2])] = root(indices[i]);
    }
    const parts = new Map(), uv2 = new Float32Array(2 * points.length);
    points.forEach((p, i) => {
      let k = root(i);
      if (!parts.has(k)) parts.set(k, []);
      parts.get(k).push(i);
    });
    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#efe4ce";
    ctx.fillRect(0, 0, 2048, 512);
    let j = 0;
    for (const ids of parts.values()) {
      const bounds = box(ids.map((i) => points[i])), d = bounds.size;
      const w = Math.hypot(d.x, d.z), h = d.y;
      if (!h || !w) continue;
      const sx = Math.min(1, h / w) * 484, sy = Math.min(1, w / h) * 484;
      ctx.drawImage(sleeve(next++), 512 * j + (512 - sx) / 2, (512 - sy) / 2, sx, sy);
      for (const i of ids) {
        let v = points[i];
        uv2[2 * i] = (j + 4e-3 + 0.992 * ((v.x - bounds.min.x) * d.x + (v.z - bounds.min.z) * d.z) / (w * w)) / 4;
        uv2[2 * i + 1] = 4e-3 + 0.992 * (v.y - bounds.min.y) / h;
      }
      j = (j + 1) % 4;
    }
    o.setVerticesData(B.VertexBuffer.UVKind, uv2);
    const material = new B.StandardMaterial("album covers", o.getScene());
    material.diffuseTexture = new B.Texture(canvas.toDataURL(), o.getScene(), false, true);
    material.specularColor = B.Color3.Black();
    material.backFaceCulling = false;
    o.material = material;
    return;
  }
  const poster = o.material.name === "Cavern Club print", prop = height < 0.33;
  const uv = [];
  for (let p of points) uv.push(side ? (p.z - area.min.z) / width : poster ? (area.max.x - p.x) / width : (p.x - area.min.x) / width, (p.y - area.min.y) / height);
  o.setVerticesData(B.VertexBuffer.UVKind, uv);
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = poster ? 1536 : width > 1 ? 2048 : 768;
  c.height = Math.round(c.width * height / width);
  const scale = c.width / width;
  g.scale(scale, scale);
  let seed = 731;
  function rnd() {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  g.fillStyle = poster ? "#232527" : prop ? "#393735" : "#746c61";
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < width * height * 115e3; i++) {
    g.fillStyle = rnd() > 0.5 ? "#ffefd018" : "#17100a24";
    g.fillRect(width * rnd(), height * rnd(), 2e-3, 1e-3);
  }
  function square(d, color) {
    g.fillStyle = color;
    g.fillRect(-d / 2, -d / 2, d, d);
  }
  function mount(i, x, y, d) {
    g.save();
    g.translate(x, y);
    g.scale(d, d);
    g.shadowColor = "#100b08b0";
    g.shadowBlur = d * scale * 0.035;
    g.shadowOffsetY = d * scale * 0.025;
    square(1.116, "#171516");
    g.shadowColor = "transparent";
    square(1.093, "#967d58");
    square(1.08, "#ede4d3");
    square(1.01, "#161312");
    g.drawImage(sleeve(i), -0.5, -0.5, 1, 1);
    g.restore();
  }
  function row(ids, y, d, pitch) {
    ids.forEach((id, i) => mount(id, width / 2 + pitch * (i - (ids.length - 1) / 2), y, d));
  }
  if (poster) {
    row([4, 0], 0.193, 0.243, 0.316);
    row([1, 2], 0.495, 0.243, 0.316);
    row([3, 5], 0.797, 0.243, 0.316);
  } else if (width > 2) {
    row([9, 8, 12, 15, 10, 11], 0.195, 0.184, 0.316);
  } else if (width > 1.6) {
    mount(13, 0.152, 0.18, 0.152);
  } else if (width > 1) {
    row([16, 7, 6, 14], 0.193, 0.184, 0.274);
  }
  const map = new B.Texture(c.toDataURL(), o.getScene(), false, true);
  map.anisotropicFilteringLevel = 8;
  const material = new B.StandardMaterial("album display", o.getScene());
  material.diffuseTexture = map;
  material.emissiveColor = new B.Color3(0.24, 0.24, 0.24);
  material.specularColor = B.Color3.Black();
  material.backFaceCulling = false;
  o.material = material;
}
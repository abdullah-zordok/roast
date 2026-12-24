import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  LatheGeometry,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
} from "three";

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Repeatable random numbers, so the film looks the same on every visit. */
export function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A coffee bean: domed back, flat face, and the S-shaped crease between two rolled lips. */
export function beanGeometry(across: number, down: number) {
  const g = new SphereGeometry(1, across, down);
  // Poles at the tips of the bean keep the crease evenly sampled.
  g.rotateZ(Math.PI / 2);
  const p = g.attributes.position,
    crease = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const face = smooth(-0.05, 0.35, z),
      line = 0.09 * Math.sin(x * 2.6) + 0.02 * Math.sin(x * 9),
      d = y - line,
      ends = 1 - Math.pow(Math.abs(x), 7);
    const cut = Math.exp(-((d / 0.075) ** 2)) * ends * face,
      lips = Math.exp(-((d / 0.3) ** 2)) * ends * face;
    const lump =
      (0.011 * Math.sin(x * 4 + y * 3) * Math.cos(y * 3 - z * 3) +
        0.004 * Math.sin(x * 11 - z * 8 + y * 6)) *
      (1 - x * x * 0.8);
    p.setXYZ(
      i,
      x * (1.3 + lump),
      y * (0.93 + lump),
      (z > 0 ? z * 0.5 : z * 0.74) + lips * 0.09 - cut * 0.36 + lump * 0.6,
    );
    crease[i] = cut;
  }
  g.setAttribute("aCrease", new BufferAttribute(crease, 1));
  g.computeVertexNormals();
  // The sphere's seam would otherwise show as a hard line.
  const n = g.attributes.normal,
    row = across + 1;
  for (let j = 0; j <= down; j++) {
    const a = j * row,
      b = a + across,
      s = [n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)],
      l = Math.hypot(...s) || 1;
    n.setXYZ(a, s[0] / l, s[1] / l, s[2] / l);
    n.setXYZ(b, s[0] / l, s[1] / l, s[2] / l);
  }
  return g;
}

const noise = /* glsl */ `
float hash31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float skin(vec3 p){
  return vnoise(p * vec3(5., 9., 9.)) * .55 + vnoise(p * vec3(14., 30., 30.)) * .3 + vnoise(p * 70.) * .15;
}`;

/** The bean's skin. `heat` runs from a raw green bean at 0 to an oily dark roast at 1. */
export function beanMaterial(heat: { value: number }, detail: boolean) {
  const m = new MeshStandardMaterial({ roughness: 0.6, envMapIntensity: 1 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uHeat = heat;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute float aCrease; varying float vCrease; varying vec3 vBean;",
      )
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvCrease = aCrease; vBean = position;",
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
uniform float uHeat; varying float vCrease; varying vec3 vBean;
${noise}
vec3 roastColor(float h){
  vec3 c = mix(vec3(.2,.3,.1), vec3(.56,.4,.1), smoothstep(.04,.3,h));
  c = mix(c, vec3(.4,.165,.045), smoothstep(.28,.48,h));
  c = mix(c, vec3(.2,.072,.022), smoothstep(.46,.64,h));
  c = mix(c, vec3(.085,.03,.012), smoothstep(.62,.82,h));
  return mix(c, vec3(.022,.0095,.006), smoothstep(.8,1.,h));
}`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
float grain = ${detail ? "skin(vBean)" : "vnoise(vBean * 7.)"};
float cooking = smoothstep(.03,.2,uHeat) * (1. - smoothstep(.75,1.,uHeat));
float local = clamp(uHeat + (grain - .5) * (.05 + .2 * cooking), 0., 1.);
diffuseColor.rgb = roastColor(local) * (.8 + .4 * grain);
// Silver skin stays pale inside the crease until the dark roast burns it off.
vec3 chaff = mix(vec3(.5,.5,.3), vec3(.5,.28,.11), smoothstep(.1,.5,uHeat));
diffuseColor.rgb = mix(diffuseColor.rgb, chaff, smoothstep(.45,.95,vCrease) * (.75 - .55 * smoothstep(.7,1.,uHeat)));
diffuseColor.rgb *= 1. - .55 * smoothstep(.12,.5,vCrease) * (1. - smoothstep(.55,.95,vCrease));`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = mix(.62, .5, smoothstep(.3,.6,uHeat));
roughnessFactor = mix(roughnessFactor, .27, smoothstep(.72,1.,uHeat)) + (grain - .5) * .2;`,
      );
    if (detail)
      s.fragmentShader = s.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
{
  float e = .012, depth = mix(.02, .042, cooking);
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  float h0 = skin(vBean), hx = skin(vBean + dFdx(vBean)) - h0, hy = skin(vBean + dFdy(vBean)) - h0;
  vec3 r1 = cross(dy, normal), r2 = cross(normal, dx);
  float det = dot(dx, r1);
  normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * depth * 1.6);
}`,
      );
  };
  m.customProgramCacheKey = () => "bean" + detail;
  return m;
}

/** Conical burr: a cone wrapped in sharp, twisted teeth. The outer one is cut open so the inside shows. */
export function burrGeometry(outer: boolean) {
  const count = outer ? 24 : 26,
    span = outer ? Math.PI * 1.1 : Math.PI * 2,
    from = outer ? Math.PI * 0.45 : 0,
    corners = [0, 0.86, 1],
    rows = 40,
    pos: number[] = [],
    index: number[] = [];
  // Each face of a tooth is its own strip: soft along the twist, sharp at the edge.
  for (let t = 0; t < count; t++)
    for (let c = 0; c < 2; c++) {
      const start = pos.length / 3;
      for (let j = 0; j <= rows; j++)
        for (let s = 0; s < 2; s++) {
          const v = j / rows,
            saw = corners[c + s],
            a = from + ((t + saw) / count) * span + (outer ? 0 : v * 0.8),
            high = c + s === 1 ? 1 : 0;
          const r = outer
            ? mix(1.78, 1.92, v) - high * 0.1
            : mix(0.62, 1.5, Math.pow(v, 0.8)) + high * mix(0.26, 0.12, v);
          pos.push(Math.sin(a) * r, mix(1.1, -1.1, v), Math.cos(a) * r);
        }
      for (let j = 0; j < rows; j++) {
        const k = start + j * 2;
        if (outer) index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        else index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const lathe = (points: number[][], parts = 96) =>
  new LatheGeometry(
    points.map(([x, y]) => new Vector2(x, y)),
    parts,
  );

export const dripper = {
  /** Sizes are measured from the tip of the cone. */
  rim: 2.3,
  tall: 2.55,
  hole: 0.24,
};
export const coneAt = (y: number) =>
  mix(dripper.hole, dripper.rim, y / dripper.tall);

export function dripperGeometry() {
  const { rim, tall, hole } = dripper;
  return lathe([
    [hole, 0],
    [rim - 0.03, tall - 0.02],
    [rim + 0.02, tall + 0.03],
    [rim + 0.09, tall + 0.04],
    [rim + 0.15, tall],
    [rim + 0.13, tall - 0.07],
    [0.78, 0.46],
    [0.72, 0.34],
    [0.74, 0.24],
    [1.62, 0.2],
    [1.7, 0.15],
    [1.7, 0.06],
    [1.62, 0.01],
    [0.62, -0.02],
    [0.56, -0.2],
    [0.5, -0.24],
    [hole, -0.24],
    [hole, 0],
  ]);
}

/** The paper stands a little proud of the dripper, with a folded seam. */
export function paperGeometry() {
  const g = new CylinderGeometry(
    dripper.rim * 1.115,
    dripper.hole * 0.7,
    dripper.tall * 1.13,
    120,
    12,
    true,
  );
  g.translate(0, (dripper.tall * 1.13) / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = p.getY(i),
      a = Math.atan2(z, x),
      up = y / dripper.tall,
      k = 1 - 0.035 + 0.009 * Math.sin(a * 9 + up * 2) * up + 0.02 * Math.exp(-(((a - 1.1) / 0.05) ** 2));
    p.setXYZ(i, x * k, y + 0.03 * Math.sin(a * 2) * up, z * k);
  }
  g.computeVertexNormals();
  return g;
}

export const cup = { rim: 1.42, tall: 1.75, inside: 1.33 };
export const cupAt = (y: number) =>
  cup.inside * mix(0.66, 1, Math.pow(Math.min(1, Math.max(0, y / cup.tall)), 0.55));

export function cupGeometry() {
  const outside: number[][] = [],
    inside: number[][] = [];
  for (let i = 0; i <= 18; i++) {
    const v = i / 18;
    outside.push([cupAt(v * cup.tall) + 0.09, v * cup.tall]);
    inside.unshift([cupAt(0.1 + v * (cup.tall - 0.1)), 0.1 + v * (cup.tall - 0.1)]);
  }
  return {
    outside: lathe([[0, 0.03], [0.78, 0.03], [0.82, 0], [0.9, 0], ...outside, [cup.rim - 0.02, cup.tall + 0.035], [cup.rim - 0.06, cup.tall + 0.035], [cup.inside, cup.tall]]),
    inside: lathe([...inside, [0, 0.1]]),
  };
}

/** A sealed bag that is full at the bottom and pinched flat at the top. */
export function bagGeometry(back: boolean) {
  const W = 3,
    H = 4.1,
    g = new PlaneGeometry(W, H, 72, 96),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / (W / 2),
      v = p.getY(i) / H + 0.5;
    const side = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 3.2)), 0.6),
      full = smooth(0.9, 0.52, v) * mix(0.86, 1, smooth(0, 0.16, v)),
      crumple =
        0.035 * Math.sin(u * 7 + v * 16) * Math.sin(v * 23 - u * 5) * smooth(0.1, 0.8, Math.abs(u) + Math.abs(v - 0.5)) +
        0.05 * Math.exp(-(((Math.abs(u) - 0.72 + (0.9 - v) * 0.22) / 0.07) ** 2)) * smooth(0.95, 0.7, v),
      seal = v > 0.89 ? 0.012 * Math.sin(v * 420) : 0;
    const z = side * full * 0.62 + crumple * full + seal + 0.015;
    p.setXYZ(
      i,
      u * (W / 2) * (1 - 0.055 * full * side - 0.03 * smooth(0.45, 0.9, v)),
      (v - 0.5) * H - (1 - side) * 0.02,
      back ? -z : z,
    );
  }
  if (back) {
    const index = g.index!;
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i);
      index.setX(i, index.getX(i + 1));
      index.setX(i + 1, a);
    }
  }
  g.computeVertexNormals();
  return g;
}

export type Label = { id: number; country: string; name: string; weight: string };
/** The same printed label the shop draws in Art.tsx, painted for the 3D bag. */
export function bagTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 1400;
  const x = c.getContext("2d")!,
    texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const mark = new Image();
  let last: Label | undefined;
  mark.onload = () => last && paint(last);
  mark.src = "/brand/inverse.svg";
  function paint(l: Label) {
    last = l;
    const k = 1024 / 380,
      ink = "#171614",
      orange = "#ff5900",
      green = "#084535";
    const font = (n: number) => (x.font = `800 ${n}px "Barlow Condensed", sans-serif`);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = "#161514";
    x.fillRect(0, 0, c.width, c.height);
    // The label artwork is laid out in the 380-wide units of Art.tsx, scaled up to fill the bag's front.
    x.setTransform(k * 1.16, 0, 0, k * 1.16, -82, 60);
    x.fillStyle = "white";
    font(56);
    x.textAlign = "center";
    x.textBaseline = "alphabetic";
    x.fillText("ROAST", 214, 151);
    if (mark.complete && mark.naturalWidth) x.drawImage(mark, 96, 107, 46, 46);
    x.fillRect(80, 173, 220, 213);
    x.save();
    x.beginPath();
    x.rect(90, 205, 200, 98);
    x.clip();
    const stroke = (d: string, color: string, w: number) => {
      x.strokeStyle = color;
      x.lineWidth = w;
      x.stroke(new Path2D(d));
    };
    if (l.id === 6) {
      x.fillStyle = green;
      x.fillRect(90, 205, 200, 98);
      for (let n = 0; n < 13; n++) {
        x.save();
        x.translate(0, n * 6);
        stroke("M85 315L142 216 190 278 232 220 305 303", "white", 2);
        x.restore();
      }
      x.fillStyle = orange;
      x.beginPath();
      x.arc(187, 229, 17, 0, 7);
      x.fill();
    } else if (l.id === 7) {
      x.fillStyle = orange;
      x.fillRect(90, 205, 200, 98);
      for (let n = 0; n < 5; n++) {
        x.save();
        x.translate(91 + n * 40, 215 + (n % 2) * 20);
        x.fillStyle = ink;
        x.fill(new Path2D("M0 90V22Q18 -11 36 22V90"));
        x.fillStyle = "white";
        x.fill(new Path2D("M10 88V28Q18 12 26 28V88"));
        x.restore();
      }
    } else if (l.id === 8) {
      x.fillStyle = ink;
      x.fillRect(90, 205, 200, 98);
      for (let n = 0; n < 12; n++) {
        x.beginPath();
        x.ellipse(100 + n * 17, 254, 20, 47, (25 * Math.PI) / 180, 0, 7);
        x.strokeStyle = n % 2 ? orange : "white";
        x.lineWidth = 3;
        x.stroke();
      }
    } else {
      x.fillStyle = [orange, "#0c7457", orange, orange, green, "#777"][l.id];
      x.beginPath();
      x.arc(132 + l.id * 20, 249, 40, 0, 7);
      x.fill();
      for (let n = 0; n < 25; n++) {
        x.save();
        x.translate(0, n * 3);
        stroke(`M80 277 Q110 ${221 + l.id * 5} 152 263 T224 243 Q250 211 310 265`, "black", 1.6);
        x.restore();
      }
      for (let n = 0; n < 20; n++) {
        x.save();
        x.translate(0, n * 3);
        const wave = "M80 271 Q108 240 166 276 T245 265 T310 244 V320 H80Z";
        x.fillStyle = "white";
        x.fill(new Path2D(wave));
        stroke(wave, "black", 2);
        x.restore();
      }
    }
    x.restore();
    x.fillStyle = ink;
    x.textAlign = "left";
    font(15);
    x.fillText("SINGLE ORIGIN", 91, 195);
    font(41);
    x.fillText(l.country, 90, 342);
    x.fillRect(90, 350.5, 200, 1);
    font(16);
    x.fillText(l.name, 91, 373);
    x.textAlign = "right";
    x.fillText("LOT / 0" + (l.id + 1), 289, 195);
    x.fillText(l.weight, 290, 373);
    texture.needsUpdate = true;
  }
  return { texture, paint };
}

/** Soft round puff for smoke and steam. */
export function puffTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!,
    g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,.55)");
  g.addColorStop(0.4, "rgba(255,255,255,.2)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}

export const ink = new Color("#171614");

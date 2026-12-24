import {
  ACESFilmicToneMapping,
  AmbientLight,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Quaternion,
  Scene,
  ShadowMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
  type Material,
} from "three";
import {
  bagGeometry,
  bagTexture,
  beanGeometry,
  beanMaterial,
  burrGeometry,
  coneAt,
  cup,
  cupAt,
  cupGeometry,
  dice,
  dripper,
  dripperGeometry,
  mix,
  paperGeometry,
  puffTexture,
  smooth,
  type Label,
} from "./models";
import { at } from "./timeline";

// The whole film is one fall. Heights of the things the coffee passes on the way down.
const BURR = -10,
  TIP = -24.4,
  CUP = TIP - 0.3 - cup.tall,
  RIM = TIP + dripper.tall;

type Key = [p: number, x: number, y: number, z: number, lookY: number, side: number, down: number, fit: number];
/** `side` slides the picture away from the text, `down` does the same on phones, `fit` steps back on narrow screens. */
const path: Key[] = [
  [0, 0, 0.5, 8.4, 0, 0.21, 0.17, 1],
  [at.hero, 0, 0.5, 8.4, 0, 0.21, 0.17, 1],
  [at.hero + 0.05, 0, 0.7, 8.8, 0.42, 0.045, 0, 1],
  [at.roasted, 0, 0.3, 8, 0.4, 0.045, 0, 1],
  [at.swarm, 0, -4.2, 12, -5.4, 0.06, 0, 0.4],
  [at.grind, 0, -7.7, 8.6, -10.1, 0.2, 0.19, 0.85],
  [at.ground, 0.9, -8.4, 8.2, -10.6, 0.2, 0.19, 0.85],
  [at.pour, 0, -18, 12.8, -23.5, 0.235, 0.215, 0.6],
  [at.poured, 0, -16.8, 11.4, -23.6, 0.235, 0.215, 0.72],
  [at.dive, 0, -21.6, 0.9, -25, 0, 0, 0],
  [at.taste, 0, -23.35, 0.2, -25, 0, 0, 0],
  [at.tasted, 0, -23.5, 0.2, -25, 0, 0, 0],
  [at.serve, 0, -22.7, 12.2, -24.6, 0.215, -0.19, 0.95],
  [1, 0, -22.9, 11.8, -24.6, 0.215, -0.19, 0.95],
];

export type Frame = {
  p: number;
  heat: number;
  time: number;
  /** Pointer position from -1 to 1. */
  px: number;
  py: number;
  /** 1 when the text sits on the left, -1 when it sits on the right. */
  side: number;
  /** Seconds since the bag was put in the cart. */
  added?: number;
  /** Keeps the subject in the middle, for pictures without text. */
  centred?: boolean;
};

export function createFilm(canvas: HTMLCanvasElement, light: boolean) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene(),
    camera = new PerspectiveCamera(30, 1, 0.05, 80),
    rnd = dice(7);

  // A photo studio: one big softbox above, two strips at the sides, a warm floor.
  const studio = new Scene();
  const panel = (c: number, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(power), side: DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    studio.add(m);
  };
  const room = new Mesh(new SphereGeometry(20), new MeshBasicMaterial({ color: new Color(0x8d8883).multiplyScalar(0.36), side: DoubleSide }));
  studio.add(room);
  panel(0xffffff, 9, 9, 6, 1, 11, 4);
  panel(0xfff1e2, 7, 2.4, 12, -11, 2, 3);
  panel(0xffffff, 5, 1.6, 12, 11, 1, -3);
  panel(0xff7a2e, 2.2, 14, 8, 0, -11, 2);
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.025).texture;
  pmrem.dispose();

  const sun = new DirectionalLight(0xfff3e6, 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(light ? 1024 : 2048, light ? 1024 : 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 26 });
  scene.add(sun, sun.target, new AmbientLight(0xffffff, 0.12));
  const fire = new PointLight(0xff5a12, 0, 14, 1.6);
  scene.add(fire);

  // 1. The bean
  const heat = { value: 0 };
  const hero = new Mesh(beanGeometry(light ? 150 : 260, light ? 100 : 180), beanMaterial(heat, true));
  hero.castShadow = hero.receiveShadow = true;
  scene.add(hero);

  const puff = puffTexture();
  const puffs = (n: number) =>
    Array.from({ length: n }, () => {
      const s = new Sprite(new SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0 }));
      scene.add(s);
      return { s, k: rnd(), x: rnd() - 0.5, r: rnd() };
    });
  const smoke = puffs(16),
    steam = puffs(9);

  const flakes = new InstancedMesh(
    new CircleGeometry(0.075, 5),
    new MeshStandardMaterial({ color: 0xc8955a, side: DoubleSide, roughness: 0.8 }),
    70,
  );
  const flake = Array.from({ length: 70 }, () => {
    const v = new Vector3(rnd() - 0.5, rnd() - 0.35, rnd() - 0.3).normalize();
    return { v, far: 1.5 + rnd() * 3.2, spin: rnd() * 9, size: 0.4 + rnd() };
  });
  scene.add(flakes);

  // 2. The fall and the grinder
  const many = light ? 120 : 210,
    small = beanMaterial(heat, false),
    swarm = new InstancedMesh(beanGeometry(26, 18), small, many);
  swarm.castShadow = true;
  const falling = Array.from({ length: many }, () => ({
    k: rnd(),
    a: rnd() * Math.PI * 2,
    r: 0.9 + Math.sqrt(rnd()) * 4.2,
    q: new Quaternion().setFromAxisAngle(new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), rnd() * 6),
    axis: new Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
    size: 0.24 + rnd() * 0.05,
    spin: 1 + rnd() * 3,
  }));
  // Their bounds change every frame, so never skip them.
  swarm.frustumCulled = flakes.frustumCulled = false;
  scene.add(swarm);

  const steel = new MeshStandardMaterial({ color: 0xc9cbd0, metalness: 1, roughness: 0.24, side: DoubleSide }),
    grinder = new Group(),
    inner = new Mesh(burrGeometry(false), steel),
    outer = new Mesh(burrGeometry(true), steel),
    axle = new Mesh(new CylinderGeometry(0.2, 0.2, 2.4, 32), steel),
    nut = new Mesh(new CylinderGeometry(0.38, 0.42, 0.22, 6), steel);
  axle.position.y = 1.5;
  nut.position.y = 1.2;
  inner.castShadow = outer.receiveShadow = inner.receiveShadow = true;
  const turning = new Group();
  turning.add(inner, axle, nut);
  grinder.add(turning, outer);
  grinder.position.y = BURR;
  scene.add(grinder);

  const specks = light ? 1300 : 2800,
    ground = new MeshStandardMaterial({ color: 0x3a1a0c, roughness: 0.85 }),
    grounds = new InstancedMesh(new DodecahedronGeometry(1, 0), ground, specks);
  const grain = Array.from({ length: specks }, () => ({
    k: rnd(),
    a: rnd() * Math.PI * 2,
    r: rnd(),
    size: 0.02 + rnd() * rnd() * 0.06,
    spin: rnd() * 6,
  }));
  grounds.frustumCulled = false;
  scene.add(grounds);

  // 3. The pour
  const brewer = new Group();
  const ceramic = new Mesh(
    dripperGeometry(),
    new MeshStandardMaterial({ color: 0xff4f00, roughness: 0.2, envMapIntensity: 0.9, side: DoubleSide }),
  );
  const grip = new Mesh(
    new TorusGeometry(0.62, 0.13, 20, 60, Math.PI * 1.02),
    ceramic.material,
  );
  grip.rotation.z = -Math.PI * 0.6;
  grip.scale.set(1, 1.15, 1);
  grip.position.set(1.86, 1.34, 0);
  const paper = new Mesh(paperGeometry(), new MeshStandardMaterial({ color: 0xfffaf2, roughness: 0.95, side: DoubleSide }));
  for (const m of [ceramic, grip, paper]) m.castShadow = m.receiveShadow = true;
  const bedShape = new CircleGeometry(1, 90, 0, Math.PI * 2);
  bedShape.rotateX(-Math.PI / 2);
  const bed = new Mesh(new CylinderGeometry(1, 0.98, 0.04, 80, 1), new MeshStandardMaterial({ color: 0x2c140a, roughness: 0.95 }));
  bed.receiveShadow = true;
  // Loose grounds on top keep the bed from looking like a flat disc.
  const crumbs = new InstancedMesh(new DodecahedronGeometry(1, 0), ground, light ? 500 : 1100);
  {
    const o = new Object3D();
    for (let i = 0; i < crumbs.count; i++) {
      const a = rnd() * 7,
        r = Math.sqrt(rnd()) * 0.985;
      o.position.set(Math.cos(a) * r, 0.02 + rnd() * 0.03, Math.sin(a) * r);
      o.rotation.set(rnd() * 6, rnd() * 6, 0);
      o.scale.setScalar(0.014 + rnd() * 0.028);
      o.updateMatrix();
      crumbs.setMatrixAt(i, o.matrix);
    }
  }
  const ripple = { uTime: { value: 0 }, uHit: { value: new Vector3() }, uForce: { value: 0 } };
  const liquid = (deep: number, rim: number, foam: number) => {
    const m = new MeshStandardMaterial({ color: deep, roughness: 0.08, envMapIntensity: 0.85 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, ripple, { uRim: { value: new Color(rim) }, uFoam: { value: foam } });
      s.vertexShader = s.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPool;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPool = position.xz;");
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
varying vec2 vPool; uniform float uTime, uForce, uFoam; uniform vec3 uHit, uRim;
float cell(vec2 p){ vec2 i = floor(p), f = fract(p); float d = 1.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g = vec2(x,y); vec2 o = fract(sin(vec2(dot(i+g,vec2(127.1,311.7)),dot(i+g,vec2(269.5,183.3))))*43758.5); d = min(d, length(g+o-f)); } return d; }`,
        )
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
float edge = length(vPool);
float bubbles = smoothstep(.42,.1,cell(vPool*22.+uTime*.05)) * .55 + smoothstep(.5,.05,cell(vPool*48.)) * .45;
float ring = smoothstep(.8,.99,edge);
diffuseColor.rgb = mix(diffuseColor.rgb, uRim, ring*.7 + bubbles * uFoam * (.35 + .65*smoothstep(.1,.9,edge)));`,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .5, clamp(bubbles * uFoam * 1.4 + ring * .5, 0., 1.));",
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>
{
  vec2 to = vPool - uHit.xy; float d = length(to) + .0001;
  float wave = sin(d * 34. - uTime * 9.) * exp(-d * 3.2) * uForce;
  vec2 calm = vec2(sin(vPool.y*5. + uTime*.9), cos(vPool.x*6. - uTime*.7)) * .018;
  vec3 tilt = (viewMatrix * vec4((to / d * wave * .3 + calm).x, 0., (to / d * wave * .3 + calm).y, 0.)).xyz;
  normal = normalize(normal + tilt);
}`,
        );
    };
    m.customProgramCacheKey = () => "pool" + rim;
    return m;
  };
  const slurry = new Mesh(bedShape, liquid(0x32140a, 0xb07a4a, 0.42));
  slurry.receiveShadow = true;
  brewer.add(ceramic, grip, paper, bed, crumbs, slurry);
  brewer.position.y = TIP;
  scene.add(brewer);

  const kettle = new Group(),
    metal = new MeshStandardMaterial({ color: 0x171614, metalness: 0.6, roughness: 0.3, side: DoubleSide });
  const spout = (bend: number) =>
    new Mesh(
      new TubeGeometry(
        new CatmullRomCurve3([
          new Vector3(-13, 0.4 * bend, 0),
          new Vector3(-5.6, 0.4 * bend, 0),
          new Vector3(-3.4, 0.5 * bend, 0),
          new Vector3(-1.9, 1.25 * bend, 0),
          new Vector3(-0.8, 1.15 * bend, 0),
          new Vector3(-0.22, 0.42 * bend, 0),
          new Vector3(0, 0, 0),
        ]),
        140,
        0.17,
        24,
      ),
      metal,
    );
  // The words sit above the kettle on tall screens, so its neck is flatter there.
  const arched = spout(1),
    flat = spout(0.5);
  kettle.add(arched, flat);
  scene.add(kettle);
  const water = new MeshStandardMaterial({ color: 0xbfd3da, roughness: 0.04, metalness: 0.25, transparent: true, opacity: 0.72 }),
    tube = new CylinderGeometry(0.075, 0.05, 1, 20, 24, true);
  tube.translate(0, -0.5, 0);
  const stream = new Mesh(tube, water);
  scene.add(stream);

  // 4. The cup
  const table = new Group(),
    shapes = cupGeometry(),
    glaze = new MeshStandardMaterial({ color: 0x1b1a18, roughness: 0.32 }),
    shell = new Mesh(shapes.outside, glaze),
    lining = new Mesh(shapes.inside, new MeshStandardMaterial({ color: 0xf6f1ea, roughness: 0.3, side: DoubleSide })),
    handle = new Mesh(new TorusGeometry(0.5, 0.12, 22, 60, Math.PI), glaze),
    coffee = new Mesh(bedShape, liquid(0x1c0a04, 0x9c5a28, 0.0));
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(1.33, 0.98, 0);
  for (const m of [shell, lining, handle]) m.castShadow = m.receiveShadow = true;
  // A material only listens to its own reflection strength when the reflection is set on it.
  coffee.material.envMap = scene.environment;
  const floor = new Mesh(new PlaneGeometry(60, 60), new ShadowMaterial({ opacity: 0.26 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  table.add(shell, lining, handle, coffee, floor);
  table.position.y = CUP;
  scene.add(table);

  const dropShape = new SphereGeometry(0.055, 16, 12);
  dropShape.scale(1, 1.35, 1);
  const drops = Array.from({ length: 4 }, () => {
    const m = new Mesh(dropShape, new MeshStandardMaterial({ color: 0x2b0f05, roughness: 0.05 }));
    scene.add(m);
    return m;
  });

  // 5. The bag that matches the roast
  const { texture, paint } = bagTexture(),
    foil = new MeshStandardMaterial({ map: texture, roughness: 0.42, metalness: 0.12, envMapIntensity: 0.9 }),
    bag = new Group(),
    front = new Mesh(bagGeometry(false), foil),
    rear = new Mesh(bagGeometry(true), new MeshStandardMaterial({ color: 0x161514, roughness: 0.45 }));
  front.castShadow = rear.castShadow = front.receiveShadow = true;
  bag.add(front, rear);
  const spilled = new InstancedMesh(swarm.geometry, small, 11);
  spilled.castShadow = spilled.receiveShadow = true;
  scene.add(bag, spilled);

  const o = new Object3D(),
    gone = new Matrix4().makeScale(0, 0, 0),
    turn = new Quaternion(),
    look = new Vector3();
  let width = 1,
    height = 1;

  function resize(w: number, h: number) {
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
  }

  function aim(p: number, side: number, px: number, py: number, centred = false) {
    let i = 0;
    while (i < path.length - 2 && p > path[i + 1][0]) i++;
    const a = path[i],
      b = path[i + 1],
      t = smooth(a[0], b[0], p),
      v = (n: number) => mix(a[n], b[n], t);
    const tall = camera.aspect < 0.95,
      pour = tall && !centred ? smooth(at.ground, at.pour, p) * smooth(at.dive, at.poured, p) : 0,
      // Between a tablet and a laptop the words need part of the picture's half.
      squarish = tall || centred ? 0 : Math.max(0, 1.6 / camera.aspect - 1) * 1.5 * (v(5) / 0.21) * smooth(at.swarm, at.grind, p),
      back = 1 + v(7) * Math.max(0, 0.95 / camera.aspect - 1) * 0.75 + pour * 0.16 + squarish;
    look.set(0, v(4), 0);
    camera.position.set(v(1), v(2), v(3)).sub(look).multiplyScalar(back).add(look);
    const sway = smooth(at.taste, at.dive, p) + smooth(at.tasted, at.serve, p);
    camera.position.x += px * 0.35 * sway;
    camera.position.y -= py * 0.2 * sway;
    camera.lookAt(look);
    const dx = tall || centred ? 0 : v(5) * side,
      dy = tall && !centred ? v(6) : 0;
    camera.setViewOffset(width, height, -dx * width, -dy * height, width, height);
    sun.target.position.set(0, look.y, 0);
    sun.position.set(-3.4, look.y + 9, 5.5);
  }

  function render({ p, heat: h, time, px, py, side, centred, added = 9 }: Frame) {
    heat.value = h;
    aim(p, side, px, py, centred);

    // Bean
    const inBean = p < at.grind;
    hero.visible = inBean;
    if (inBean) {
      const drop = smooth(at.roasted, at.grind, p),
        swell = 1 + 0.16 * smooth(0.3, 0.75, h),
        crack = Math.exp(-(((h - 0.53) / 0.022) ** 2)),
        shake = crack * Math.sin(time * 71) * 0.05;
      hero.scale.setScalar(mix(1.2 * swell, 0.27, smooth(0, 0.75, drop)));
      hero.position.set(shake + drop * 0.95, drop * (BURR + 1.4) + Math.sin(time * 0.9) * 0.06 * (1 - drop), shake * 0.6);
      hero.rotation.set(
        0.3 + Math.sin(p * 31) * 0.55 + Math.sin(time * 0.5) * 0.06 - py * 0.18 + drop * 7,
        -0.42 + Math.sin(p * 17) * 0.6 + Math.sin(time * 0.35) * 0.12 + px * 0.3,
        0.5 - smooth(at.hero, at.roasted, p) * 1.25 + shake * 2 + drop * 4,
      );
    }
    const burning = smooth(0.02, 0.2, h) * smooth(at.roasted + 0.018, at.roasted - 0.004, p) * smooth(at.hero * 0.5, at.hero + 0.04, p);
    fire.position.set(0.5, -3.3, 0.5);
    fire.intensity = burning * (40 + 6 * Math.sin(time * 9) + 4 * Math.sin(time * 23)) * mix(0.35, 1, h);
    for (const { s, k, x, r } of smoke) {
      const t = (k + time * 0.11) % 1;
      s.position.set(x * 2.4 + Math.sin(time * 0.6 + k * 9) * 0.3 * t, 0.2 + t * 3.4, x * 1.4 - 0.4);
      s.scale.setScalar(0.8 + t * (2 + r));
      s.material.opacity = Math.sin(t * Math.PI) * 0.34 * smooth(0.42, 0.95, h) * burning;
      s.visible = s.material.opacity > 0.003;
    }
    const burst = (h - 0.515) / 0.24;
    flakes.visible = inBean && burst > 0 && burst < 1 && burning > 0.02;
    if (flakes.visible) {
      flake.forEach((f, i) => {
        const t = 1 - (1 - burst) ** 2.4;
        o.position.copy(f.v).multiplyScalar(0.9 + t * f.far);
        o.position.y -= burst * burst * 2.2;
        o.rotation.set(f.spin + time * 2 + t * 6, f.spin * 2 + t * 8, time);
        o.scale.set(0.45, 1.3, 1).multiplyScalar(f.size * Math.min(1, burst * 14) * (1 - smooth(0.7, 1, burst)));
        o.updateMatrix();
        flakes.setMatrixAt(i, o.matrix);
      });
      flakes.instanceMatrix.needsUpdate = true;
    }

    // Beans falling into the burrs. They arrive as a front, and leave the same way.
    const top = 4.5,
      mouth = BURR + 0.75,
      arrive = mix(top, mouth - 1, smooth(at.roasted, at.grind - 0.01, p)),
      leave = mix(top + 3, mouth - 1, smooth(at.grind + 0.02, at.ground, p));
    swarm.visible = p > at.roasted && p < at.ground;
    if (swarm.visible) {
      falling.forEach((f, i) => {
        const t = (f.k + time * 0.09 + p * 7) % 1,
          y = mix(top, mouth, t);
        if (y < arrive || y > leave) return swarm.setMatrixAt(i, gone);
        const near = smooth(mouth + 5, mouth, y),
          r = mix(f.r, 0.95 + f.r * 0.09, near),
          a = f.a + near * near * 2.4 + time * 0.1;
        o.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
        o.quaternion.copy(f.q).premultiply(turn.setFromAxisAngle(f.axis, t * 6 * f.spin));
        o.scale.setScalar(f.size * smooth(mouth, mouth + 0.35, y));
        o.updateMatrix();
        swarm.setMatrixAt(i, o.matrix);
      });
      swarm.instanceMatrix.needsUpdate = true;
    }
    grinder.visible = p > at.roasted && p < at.pour;
    turning.rotation.y = time * 1.5 + p * 60;

    // Grounds
    const out = BURR - 0.9,
      bedY = TIP + 0.95,
      first = mix(out, bedY - 1, smooth(at.grind - 0.02, at.ground + 0.02, p)),
      final = mix(out + 1, bedY - 0.5, smooth(at.ground + 0.02, at.pour + 0.01, p));
    grounds.visible = p > at.grind - 0.02 && p < at.pour + 0.01;
    const landed = smooth(at.ground, at.pour, p);
    ground.color.setRGB(mix(0.13, 0.028, smooth(0.5, 1, h)), mix(0.048, 0.012, smooth(0.5, 1, h)), mix(0.018, 0.007, smooth(0.5, 1, h)));
    (bed.material as MeshStandardMaterial).color.copy(ground.color).multiplyScalar(0.8);
    if (grounds.visible) {
      grain.forEach((g, i) => {
        const t = (g.k + time * 0.16 + p * 5) % 1,
          y = mix(out, bedY, t * (0.35 + 0.65 * t));
        if (y < first || y > final) return grounds.setMatrixAt(i, gone);
        const spread = mix(1.55 + g.r * 0.3, 0.2 + g.r * 1.15, smooth(0, 0.75, t)),
          a = g.a + time * 0.3 * (1 - t);
        // Below the rim the paper holds them in.
        const room = y < RIM ? Math.min(spread, coneAt(y - TIP) * 0.94) : spread;
        o.position.set(Math.sin(a) * room, y, Math.cos(a) * room);
        o.rotation.set(g.spin + t * 9, g.spin * 2, t * 7);
        o.scale.setScalar(g.size);
        o.updateMatrix();
        grounds.setMatrixAt(i, o.matrix);
      });
      grounds.instanceMatrix.needsUpdate = true;
    }

    // Dripper: the bed rises with the grounds, the water rises over it, then drains.
    const pouring = smooth(at.pour, at.pour + 0.012, p) * (1 - smooth(at.poured - 0.03, at.poured - 0.015, p)),
      brewed = smooth(at.pour + 0.01, at.poured, p),
      aside = smooth(at.poured + 0.004, at.dive - 0.012, p);
    brewer.visible = p > at.grind && aside < 1;
    brewer.position.x = -aside * 9 * side;
    brewer.position.y = TIP + aside * 2.4;
    brewer.rotation.z = aside * 0.25 * side;
    const pile = mix(0.35, 1.02, landed);
    bed.position.y = pile;
    crumbs.position.y = pile;
    const bedR = coneAt(pile) * 1.02;
    bed.scale.set(bedR, 1, bedR);
    crumbs.scale.set(bedR, 1, bedR);
    crumbs.visible = bed.visible = landed > 0.02;
    const level = pile + 0.02 + 0.95 * smooth(0, 0.3, brewed) * (1 - 0.8 * smooth(0.82, 1, brewed)),
      poolR = coneAt(level) * 1.045;
    slurry.visible = brewed > 0.004;
    slurry.position.y = level + 0.04;
    slurry.scale.set(poolR, 1, poolR);
    const ring = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(p * 90 + time * 0.5)),
      hitA = time * 1.5 + p * 60,
      hx = Math.cos(hitA) * ring,
      hz = Math.sin(hitA) * ring;
    kettle.visible = p > at.ground && p < at.dive;
    const off = 1 - smooth(at.ground + 0.03, at.pour, p) + smooth(at.poured - 0.02, at.poured + 0.02, p);
    const low = camera.aspect < 0.95;
    arched.visible = !low;
    flat.visible = low;
    kettle.scale.x = side;
    kettle.position.set(hx - off * 7 * side, RIM + (low ? 0.6 : 1.35) + off * 1.5, hz);
    stream.visible = pouring > 0.01;
    if (stream.visible) {
      const fall = kettle.position.y - (TIP + level);
      stream.position.copy(kettle.position);
      stream.scale.set(pouring, fall * smooth(0, 1, pouring), pouring);
      stream.rotation.y = time * 7;
    }
    ripple.uTime.value = time;
    const inCup = p > at.poured;
    ripple.uForce.value = inCup ? 0.45 * (1 - smooth(at.taste + 0.01, at.tasted, p)) + 0.1 : pouring;
    if (inCup) ripple.uHit.value.set(0, 0, 0);
    else ripple.uHit.value.set(hx / poolR, hz / poolR, 0);

    // Cup
    table.visible = p > at.ground;
    floor.material.opacity = 0.26 * smooth(at.pour - 0.02, at.pour + 0.01, p);
    // Under the flavor words the surface stays dark enough to read on.
    coffee.material.envMapIntensity = 0.85 - 0.62 * smooth(at.dive, at.taste, p) * (1 - smooth(at.tasted, at.serve - 0.03, p));
    const full = 0.25 + 1.2 * smooth(0.06, 1, brewed);
    coffee.position.y = full;
    coffee.scale.set(cupAt(full) * 0.998, 1, cupAt(full) * 0.998);
    coffee.visible = brewed > 0.05;
    handle.rotation.y = 0;
    table.rotation.y = side < 0 ? 0.5 : Math.PI - 0.5;
    drops.forEach((d, i) => {
      const t = (time * 0.9 + i / drops.length) % 1,
        from = TIP - 0.3,
        to = CUP + full;
      d.visible = brewed > 0.04 && brewed < 0.995 && aside < 0.02;
      d.position.set(0, mix(from, to, t * t), 0);
    });
    const serving = smooth(at.tasted + 0.01, at.serve, p);
    for (const { s, k, x, r } of steam) {
      const t = (k + time * 0.09) % 1;
      s.position.set(x * 0.9 + Math.sin(time * 0.5 + k * 9) * 0.25 * t, CUP + full + 0.2 + t * 2.1, x * 0.6);
      s.scale.setScalar(0.5 + t * (1.3 + r));
      s.material.opacity = Math.sin(t * Math.PI) * 0.3 * serving;
      s.visible = s.material.opacity > 0.003;
    }

    // Bag
    bag.visible = spilled.visible = serving > 0.02;
    if (bag.visible) {
      const tall = camera.aspect < 0.95,
        bx = (tall ? 1.05 : 1.75) * side;
      table.position.x = -bx * 0.9 * serving;
      for (const { s } of steam) s.position.x += table.position.x;
      // Two small hops when it goes in the cart.
      const calm = Math.exp(-added * 3.4),
        hop = Math.abs(Math.sin(added * 7.5)) * calm;
      bag.position.set(bx * 0.85, CUP + 2.02 + (1 - serving) * 5 + hop * 0.95, -1.25);
      bag.rotation.set(-0.07, -0.22 * side + px * 0.12, (1 - serving) * 0.5 * side + Math.sin(added * 15) * calm * 0.07);
      for (let i = 0; i < spilled.count; i++) {
        const a = i * 2.4;
        o.position.set(table.position.x + 1.5 * side + Math.cos(a) * (0.5 + i * 0.13), CUP + 0.13, 1.35 + Math.sin(a) * 0.45);
        o.rotation.set(-Math.PI / 2 + Math.sin(i * 5) * 0.5, Math.cos(i * 3) * 0.4, i * 1.9);
        o.scale.setScalar(0.21 * serving);
        o.updateMatrix();
        spilled.setMatrixAt(i, o.matrix);
      }
      spilled.instanceMatrix.needsUpdate = true;
    } else table.position.x = 0;
    renderer.render(scene, camera);
  }

  /** Sharpness, lowered by the page when a device cannot keep up. */
  const sharpness = (n: number) => renderer.setPixelRatio(Math.min(devicePixelRatio, n));
  sharpness(light ? 1.5 : 1.75);
  /** Compiles everything up front, then draws each part once, so nothing stalls halfway down the page. */
  async function warm(alive: () => boolean, side: number) {
    await renderer.compileAsync(scene, camera);
    for (const p of [0.25, 0.43, 0.5, 0.6, 0.68, 0.8, 1, 0]) {
      await new Promise((next) => setTimeout(next));
      if (!alive()) return;
      render({ p, heat: 0.6, time: 0, px: 0, py: 0, side });
    }
  }

  function dispose() {
    scene.traverse((x) => {
      const m = x as Mesh;
      m.geometry?.dispose();
      for (const y of [m.material].flat() as (Material | undefined)[]) y?.dispose();
    });
    texture.dispose();
    puff.dispose();
    scene.environment?.dispose();
    renderer.dispose();
  }
  return { render, resize, dispose, warm, sharpness, label: (l: Label) => paint(l), parts: { kettle, scene, camera, renderer, bag, table, spilled, steam, sun } };
}
export type RoastFilm = ReturnType<typeof createFilm>;

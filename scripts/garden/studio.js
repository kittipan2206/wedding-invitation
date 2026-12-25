// The photo studio: soft light built up from many shadowed samples (one big
// window top-left + sky all round), rendered on transparency.
import * as THREE from "three";
import * as F from "./flowers.js";
import { SHOTS, BLOOM_FRAMES, bloomShot } from "./shots.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { WAX, createSeal } from "/src/js/seal.js";

const renderer = new THREE.WebGLRenderer({ alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;
document.body.append(renderer.domElement);
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), quadScene = new THREE.Scene(); quadScene.add(quad);
const vert = "varying vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }";
const add = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: "uniform sampler2D t; uniform float w; varying vec2 u; void main(){ gl_FragColor=texture2D(t,u)*w; }", uniforms: { t: { value: null }, w: { value: 1 } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, depthTest: false, depthWrite: false, transparent: true });
// filmic-soft curve, then sRGB, premultiplied
const out = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: `uniform sampler2D t; varying vec2 u;
  vec3 s(vec3 c){ return mix(c*12.92, 1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055, step(.0031308,c)); }
  void main(){ vec4 c=texture2D(t,u); vec3 k=c.a>.001?c.rgb/c.a*1.5:vec3(0.); k=k/(1.+max(k-.68,0.)*.62); float l=dot(k,vec3(.3,.59,.11)); k=mix(vec3(l),k,1.1); k=s(clamp(k,0.,1.)); gl_FragColor=vec4(k*c.a,c.a); }`, uniforms: { t: { value: null } }, blending: THREE.NoBlending, depthTest: false });

export const petalMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.78, sheen: 0.55, sheenRoughness: 0.5, sheenColor: new THREE.Color("#fff1ee"), specularIntensity: 0.25 });
// light bleeding through thin petals: lift shade with the petal's own colour
petalMat.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*diffuseColor.rgb*.2;"); };

function shoot(scene, { w, h, view, samples = 72 }) {
  renderer.setPixelRatio(1); renderer.setSize(w, h);
  const vh = view, vw = (view * w) / h, cam = new THREE.OrthographicCamera(-vw / 2, vw / 2, vh / 2, -vh / 2, 0.1, 60); cam.position.set(0, 0, 25);
  const opt = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, colorSpace: THREE.LinearSRGBColorSpace };
  const one = new THREE.WebGLRenderTarget(w, h, { ...opt, samples: 4 }), acc = new THREE.WebGLRenderTarget(w, h, { ...opt, type: THREE.FloatType });
  const sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const R = Math.max(vw, vh) * 0.62; Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 0.1, far: 60 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012; sun.shadow.radius = 3; scene.add(sun, sun.target);
  const fill = new THREE.HemisphereLight("#fff6f2", "#e9c7c9", 0.62); scene.add(fill);
  renderer.setRenderTarget(acc); renderer.setClearColor(0, 0); renderer.clear();
  const g = 1.32471795724, a1 = 1 / g, a2 = 1 / (g * g);
  for (let i = 0; i < samples; i++) {
    const x = (0.5 + a1 * i) % 1, y = (0.5 + a2 * i) % 1, key = i % 3 !== 0; let d;
    if (key) { const r = Math.sqrt(x) * 0.42, t = y * 6.283; d = new THREE.Vector3(-0.62 + Math.cos(t) * r, 0.78 + Math.sin(t) * r, 0.95); sun.color.set("#fff0df"); sun.intensity = 2.55; }
    else { const t = y * 6.283, z = 0.25 + x * 0.75, r = Math.sqrt(1 - z * z); d = new THREE.Vector3(Math.cos(t) * r, Math.sin(t) * r, z); sun.color.set("#eef0ff"); sun.intensity = 2.1; }
    sun.position.copy(d.normalize().multiplyScalar(25));
    cam.setViewOffset(w, h, ((i * a1) % 1) - 0.5, ((i * a2) % 1) - 0.5, w, h);
    renderer.setRenderTarget(one); renderer.clear(); renderer.render(scene, cam);
    quad.material = add; add.uniforms.t.value = one.texture; add.uniforms.w.value = 1 / samples; renderer.autoClear = false; renderer.setRenderTarget(acc); renderer.render(quadScene, quadCam); renderer.autoClear = true;
  }
  quad.material = out; out.uniforms.t.value = acc.texture; renderer.setRenderTarget(null); renderer.clear(); renderer.render(quadScene, quadCam);
  one.dispose(); acc.dispose();
  scene.traverse((o) => o.geometry?.dispose());
}
// the envelope's wax seal in the envelope's own light (src/js/envelope3d.js), with its shadow
async function shootSeal(size = 420, view = 70, over = {}) {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(size, size); r.toneMapping = THREE.NeutralToneMapping;
  const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-view / 2, view / 2, view / 2, -view / 2, 0.1, 900); cam.position.z = 400;
  s.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.5; s.add(new THREE.HemisphereLight(0xfff8f0, 0xd9d2dc, 0.4));
  const key = new THREE.DirectionalLight(0xfff6ee, 1.35), glint = new THREE.PointLight(0xfff1ea, 0.8, 0, 0); key.position.set(-150, 230, 420); glint.position.set(-90, 150, 300); s.add(key, glint);
  const crest = new Path2D((await (await fetch("/")).text()).match(/id="crest" d="([^"]+)"/)[1]), blue = location.search.includes("blue");
  const seal = createSeal({ color: blue ? WAX.blue : WAX.rose, letter: (c) => c.fill(crest), ...over }); seal.rotation.z = -0.1; s.add(seal); r.render(s, cam);
  const c = Object.assign(document.createElement("canvas"), { width: size, height: size }), x = c.getContext("2d"), u = size / view;
  x.shadowColor = blue ? "rgba(35,45,70,.42)" : "rgba(78,44,44,.42)"; x.shadowBlur = 5 * u; x.shadowOffsetX = 1.2 * u; x.shadowOffsetY = 2 * u; x.drawImage(r.domElement, 0, 0);
  return c.toDataURL().split(",")[1];
}
window.SHOTS = [...Object.keys(SHOTS), "seal"]; window.BLOOM_FRAMES = BLOOM_FRAMES;
window.shoot = (name, over = {}) => { window.MARKS = null; if (name === "seal") return shootSeal(undefined, undefined, over); const s = typeof name === "number" ? bloomShot(F, THREE, petalMat, name) : SHOTS[name](F, THREE, petalMat, over); shoot(s.scene, { ...s, ...over }); window.MARKS = s.marks; return new Promise((r) => renderer.domElement.toBlob((b) => { const f = new FileReader(); f.onload = () => r(f.result.split(",")[1]); f.readAsDataURL(b); }, "image/png")); };
window.ready = true;

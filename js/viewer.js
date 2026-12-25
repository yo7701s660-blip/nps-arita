// 3Dモデルビューアー。通常は編集不要（モデルは data/site.js で指定する）
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
window.viewerReady = true;
const $ = id => document.getElementById(id);
const say = t => { $('msg').textContent = t; $('msg').hidden = !t; };

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true }); }
catch (e) { say('このブラウザーでは3D表示を利用できません。'); throw e; }
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color('#E9EFF5');
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a97a3, 2.2));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-.5, 1, .8); scene.add(sun);
const camera = new THREE.PerspectiveCamera(40, 1, .1, 1000);
const controls = new OrbitControls(camera, $('c'));
controls.enableDamping = true;

let model = null, dirty = true, radius = 1;
const redraw = () => { dirty = true; };
const size = () => [$('viewer').clientWidth || 1, $('viewer').clientHeight || 1];
function resize() {
  const [w, h] = size();
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix(); redraw();
}
let lastView = 'iso', moved = false;
controls.addEventListener('start', () => { moved = true; });
new ResizeObserver(() => { resize(); if (model && !moved) view(lastView); }).observe($('viewer'));
renderer.setAnimationLoop(() => { if (controls.update() || dirty) { dirty = false; renderer.render(scene, camera); } });

// 橋や道路の図面に合わせ、「側面」は全長が見える向き、「正面」は端から見た向きにする
function direction(name, size) {
  const alongX = size.x >= size.z;
  if (name === 'side') return alongX ? [0, .04, 1] : [-1, .04, 0];
  if (name === 'front') return alongX ? [-1, .12, 0] : [0, .12, 1];
  if (name === 'top') return alongX || camera.aspect < 1 ? [0, 1, .001] : [-.001, 1, 0];
  const near = camera.aspect < .8 ? .5 : 1; // 縦長の画面では、奥行き方向に見て大きく映す
  return alongX ? [-.75, .55, near] : [-near, .55, .75];
}
function view(name) {
  lastView = name; moved = false;
  const box = new THREE.Box3().setFromObject(model), c = box.getCenter(new THREE.Vector3());
  const d = new THREE.Vector3(...direction(name, box.getSize(new THREE.Vector3()))).normalize();
  camera.position.copy(c).add(d); camera.lookAt(c); camera.updateMatrixWorld();
  // 箱の8隅がすべて画面に収まる距離を求める
  const inv = camera.quaternion.clone().invert(), t = Math.tan(camera.fov * Math.PI / 360);
  let dist = 0;
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(c).applyQuaternion(inv);
    dist = Math.max(dist, p.z + Math.abs(p.x) / (t * camera.aspect), p.z + Math.abs(p.y) / t);
  }
  dist *= 1.1;
  camera.near = radius / 200; camera.far = dist + radius * 20; camera.updateProjectionMatrix();
  controls.minDistance = radius / 50; controls.maxDistance = dist * 4;
  camera.position.copy(c).addScaledVector(d, dist); controls.target.copy(c); controls.update(); redraw();
}
document.querySelectorAll('[data-view]').forEach(b => { b.onclick = () => { if (model) view(b.dataset.view); }; });

function buildLayers() {
  // 子が1つだけの階層は飛ばし、最初に枝分かれした階層を「工種」として扱う
  let g = model; while (g.children.length === 1 && g.children[0].children.length) g = g.children[0];
  $('layers').replaceChildren(...g.children.map((o, i) => {
    const l = document.createElement('label'), c = document.createElement('input');
    c.type = 'checkbox'; c.checked = true;
    c.onchange = () => { o.visible = c.checked; pick(null); redraw(); };
    l.append(c, o.userData.name || o.name || `部材 ${i + 1}`); return l;
  }));
}
$('layerBtn').onclick = () => {
  const open = $('layers').hidden; $('layers').hidden = !open; $('layerBtn').setAttribute('aria-expanded', String(open));
};

// 部材をタップすると名前を出して強調する
let picked = null;
function pick(mesh) {
  if (picked) { picked.o.material = picked.m; picked = null; }
  $('name').hidden = true;
  if (mesh) {
    let n = mesh; while (n && n !== model && !n.userData.name) n = n.parent;
    const parts = []; (n && n !== model ? n : mesh).traverse(o => { if (o.isMesh) parts.push(o); });
    const hi = new THREE.MeshStandardMaterial({ color: '#E0A83E', roughness: .7, side: THREE.DoubleSide });
    const old = parts.map(o => o.material); parts.forEach(o => { o.material = hi; });
    picked = { o: { set material(_) { parts.forEach((p, i) => { p.material = old[i]; }); hi.dispose(); } }, m: null };
    const label = (n && n !== model && n.userData.name) || mesh.name;
    if (label) { $('name').textContent = label; $('name').hidden = false; }
  }
  redraw();
}
let down = null;
$('c').addEventListener('pointerdown', e => { down = e.isPrimary ? [e.clientX, e.clientY] : null; });
$('c').addEventListener('pointerup', e => {
  if (!down || !model || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
  const ray = new THREE.Raycaster();
  const r = $('c').getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  const hit = ray.intersectObject(model, true).find(h => h.object.isMesh && shown(h.object));
  pick(hit ? hit.object : null);
});

const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
const loader = new GLTFLoader().setDRACOLoader(draco);
let turn = 0;
async function load(item) {
  const my = ++turn; say('3Dモデルを読み込んでいます');
  try {
    const gltf = await loader.loadAsync('models/' + encodeURIComponent(item.ファイル), e => {
      if (my === turn && e.total) say(`3Dモデルを読み込んでいます ${Math.min(100, Math.round(e.loaded / e.total * 100))}%`);
    });
    if (my !== turn) return;
    pick(null);
    if (model) { scene.remove(model); model.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => m.dispose()); } }); }
    model = gltf.scene; scene.add(model);
    // 測地座標のような大きな値でも表示が乱れないよう、原点付近へ寄せる
    const box = new THREE.Box3().setFromObject(model);
    model.position.sub(box.getCenter(new THREE.Vector3())); model.updateMatrixWorld(true);
    radius = box.getSize(new THREE.Vector3()).length() / 2 || 1;
    buildLayers(); view('iso'); say('');
  } catch (e) {
    console.error(e);
    if (my === turn) say('3Dモデルを読み込めませんでした。\nmodels フォルダと data/site.js のファイル名を確認してください。');
  }
}

const list = モデル一覧;
list.forEach((m, i) => $('model').add(new Option(m.名前, i)));
$('model').hidden = list.length < 2;
$('model').onchange = () => load(list[$('model').value]);
if (document.fullscreenEnabled) {
  $('full').hidden = false;
  $('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : $('viewer').requestFullscreen()).catch(() => {});
  document.addEventListener('fullscreenchange', () => { $('full').textContent = document.fullscreenElement ? '元に戻す' : '全画面'; });
}
resize(); load(list[0]);

// Le monde : une seule scene, neuf lieux le long d'un chemin de camera. Tout est modele ici, aucun fichier 3D a charger.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

const C = { lumiere: 0xffd9a0, action: 0xff8a2a, oeil: 0x4fe0ff, violet: 0x8e7bff }
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const doux = (a, b, x) => { x = borne((x - a) / (b - a)); return x * x * (3 - 2 * x) }
const mel = (a, b, t) => a + (b - a) * t
const alea = (g => () => (g = (g * 16807) % 2147483647) / 2147483647)(4711)

// ------- chemin de camera : [u, position, cible, decalage du sujet en part d'ecran] ; u = chapitre + avancement
// Numeros des chapitres : 4 (Orchestrer) et 8 (Et aussi) ont ete ajoutes. Les tables et scenes d'origine
// gardent leur numerotation d'avant ; neuf() la convertit, ancien() fait l'inverse pour les animations.
const neuf = v => v < 4 ? v : v < 7 ? v + 1 : v + 2
const ancien = u => u < 4 ? u : u < 5 ? 3.9999 : u < 8 ? u - 1 : u < 9 ? 6.9999 : u - 2
const OX = 27, OZ = -104, KZ = -183 // lieux ajoutes : l'atelier et le couteau
const NF = 9 // fenetres de l'immeuble : une par realisation
const Y = i => 4.2 + i * 5.2, XF = i => (i % 2 ? -1 : 1) * 3.5
const CAM = [
  [0, V(0, 2.5, 16), V(0, 2.9, 0), .24], [.42, V(.6, 2.4, 9.5), V(0, 2.8, 0), .16], [.88, V(0, 2.5, 1.2), V(0, 2.7, -12), 0],
  [1.05, V(0, 3, -8), V(0, 3.2, -34), .1], [1.32, V(-3.4, 3, -16), V(0, 3.2, -34), .22], [1.72, V(1.8, 3.6, -16.4), V(0, 3.2, -34), .22], [1.95, V(0, 3.2, -31.5), V(0, 3.2, -46), 0],
  [2.07, V(0, 3.2, -43), V(0, 3.2, -64), -.08], [2.3, V(2.6, 4.4, -47), V(0, 4.5, -64), -.21], [2.75, V(-2.6, 4.6, -46.5), V(0, 4.5, -64), -.21], [2.97, V(-5, 3.1, -63), V(-1.5, 2.8, -84), 0],
  [3.1, V(-2.4, 4.4, -74.4), V(0, 3, -90), .215], [3.45, V(-1, 4.5, -74.6), V(0, 3, -90), .225], [3.84, V(1.2, 4.6, -74.8), V(0, 3, -90), .2],
  [4.15, V(2, 11.5, -98.5), V(0, .8, -116), -.22], [4.45, V(0, 7, -98), V(0, 1.4, -116), -.235], [4.82, V(-1, 4.6, -98.5), V(0, 1.7, -116), -.235], [4.98, V(-9.5, 6, -118), V(-3, .5, -138), .05],
  [5.12, V(-9, 5, -128), V(-1, .3, -139), .18], [5.4, V(-7, 5, -138), V(1, .3, -148), .2], [5.7, V(-6.5, 5, -150), V(1, .4, -160), .2], [5.9, V(-3, 5.5, -154), V(0, 4, -176), .1],
  ...Array.from({ length: NF }, (_, i) => [6 + (i + .5) / NF, V(XF(i) * .45, Y(i) + .8, -168), V(XF(i) * .62, Y(i) + .35, -180), (i % 2 ? -1 : 1) * .13]),
  [7.03, V(0, 56, -176), V(0, 60, -200), 0], ...Array.from({ length: 5 }, (_, j) => [7.106 + .172 * j, V(0, 60, -192 - 18 * j), V(0, 60, -230 - 18 * j), 0]), [7.94, V(0, 60, -283), V(0, 60, -320), 0],
  [8.1, V(0, 60.2, -298), V(0, 60.4, -318), .14], [9, V(.8, 60.4, -301.5), V(0, 60.6, -318), .25],
].map(([u, ...x]) => [neuf(u), ...x]).concat([
  [4.12, V(OX - 3, 6, OZ + 19.6), V(OX, 3.9, OZ), -.2], [4.5, V(OX - 1, 5.8, OZ + 18.8), V(OX, 3.9, OZ), -.225], [4.87, V(OX + 2, 5.6, OZ + 18.8), V(OX, 3.9, OZ), -.225],
  [8.1, V(-1.5, 60.5, KZ + 17), V(0, 61.4, KZ), .2], [8.5, V(-.4, 61.4, KZ + 17), V(0, 61.4, KZ), .22], [8.84, V(.8, 61.6, KZ + 17), V(0, 61, KZ), .215]]).sort((a, b) => a[0] - b[0])
function lire(u) { // courbe d'Hermite, tangentes amorties : passe par chaque cle sans a-coup
  let i = 0; while (i < CAM.length - 2 && u > CAM[i + 1][0]) i++
  const a = CAM[i], b = CAM[i + 1], h = b[0] - a[0], t = borne((u - a[0]) / h), p = CAM[i - 1] || a, n = CAM[i + 2] || b
  const t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2
  const f = (A, B, P, N) => { const s = (B - A) / h, m = (q, r) => q * r <= 0 ? 0 : 2 * q * r / (q + r) // tangente harmonique : jamais de depassement
    const m0 = m(p === a ? s : (A - P) / (a[0] - p[0]), s), m1 = m(s, n === b ? s : (N - B) / (n[0] - b[0])); return h0 * A + h1 * h * m0 + h2 * B + h3 * h * m1 }
  const v = k => V(f(a[k].x, b[k].x, p[k].x, n[k].x), f(a[k].y, b[k].y, p[k].y, n[k].y), f(a[k].z, b[k].z, p[k].z, n[k].z))
  return { pos: v(1), cible: v(2), dx: f(a[3], b[3], p[3], n[3]) }
}

export function creerMonde(canvas, { calme = false } = {}) {
  const tactile = matchMedia('(pointer:coarse)').matches
  let modeste = tactile || (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4
  const rendu = new THREE.WebGLRenderer({ canvas, antialias: modeste, powerPreference: 'high-performance' })
  rendu.info.autoReset = false; rendu.toneMapping = THREE.ACESFilmicToneMapping; rendu.toneMappingExposure = 1.05
  rendu.shadowMap.enabled = !modeste; rendu.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0); scene.fog = new THREE.FogExp2(0, .017)
  const cam = new THREE.PerspectiveCamera(42, 1, .1, 260)
  const pm = new THREE.PMREMGenerator(rendu); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .22; pm.dispose()

  // ------- lumieres : nombre fixe, elles voyagent avec nous
  const cle = new THREE.DirectionalLight(0xdfeaff, 1.1); cle.castShadow = !modeste; cle.shadow.mapSize.set(1024, 1024); cle.shadow.bias = -.0006; cle.shadow.normalBias = .03
  Object.assign(cle.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 50 })
  const lA = new THREE.PointLight(C.lumiere, 200, 60, 1.7), lB = new THREE.PointLight(C.oeil, 0, 50, 1.7)
  scene.add(cle, cle.target, lA, lB, new THREE.HemisphereLight(0x5a6c86, 0x0a0806, .35))
  // [u, position A, couleur A, force A, position B, couleur B, force B, force cle]
  const L = [
    [0, V(0, 3.4, 2.6), C.lumiere, 60, V(4, 5, 6), 0x5c86c8, 20, .1], [.9, V(0, 3.4, 2.6), C.lumiere, 60, V(4, 5, 6), 0x5c86c8, 20, .1],
    [1.1, V(-6, 7, -25), C.lumiere, 150, V(7, 2, -30), C.oeil, 90, 1.2], [1.9, V(-6, 7, -25), C.lumiere, 150, V(7, 2, -30), C.oeil, 90, 1.2],
    [2.1, V(6, 7, -56), C.lumiere, 150, V(-7, 2, -62), C.violet, 130, 1.1], [2.9, V(6, 7, -56), C.lumiere, 150, V(-7, 2, -62), C.violet, 130, 1.1],
    [3.1, V(-5, 5, -84), 0xffa862, 60, V(8, 5, -90), C.oeil, 75, 1.05], [3.9, V(-5, 5, -84), 0xffa862, 60, V(8, 5, -90), C.oeil, 75, 1.05],
    [4.1, V(0, 10, -108), C.lumiere, 110, V(-9, 4, -121), C.violet, 70, .9], [4.9, V(0, 10, -108), C.lumiere, 110, V(-9, 4, -121), C.violet, 70, .9],
    [5.1, V(-3, 9, -136), C.lumiere, 85, V(6, 4, -146), C.oeil, 90, .9], [5.75, V(-3, 9, -158), C.lumiere, 85, V(5, 4, -166), C.oeil, 90, .9],
    [6, V(0, Y(0) + 1, -174), C.lumiere, 42, V(-10, Y(0) + 6, -168), 0x4a78c8, 120, .16], [6.94, V(0, Y(NF - 1) + 1, -174), C.lumiere, 42, V(-10, Y(NF - 1) + 6, -168), 0x4a78c8, 120, .16],
    [7.15, V(0, 63, -200), C.lumiere, 120, V(0, 57, -230), C.oeil, 80, .2], [7.9, V(0, 63, -280), C.lumiere, 120, V(0, 57, -300), C.oeil, 80, .2],
    [8.05, V(0, 62.5, -314.4), C.lumiere, 55, V(7, 63, -309), C.oeil, 60, .9], [9, V(0, 62.5, -314.4), C.lumiere, 55, V(7, 63, -309), C.oeil, 60, .9]].map(([u, ...x]) => [neuf(u), ...x]).concat([
    [4.1, V(OX - 5, 10, OZ + 7), C.lumiere, 110, V(OX + 8, 5, OZ + 3), C.oeil, 60, .95], [4.9, V(OX - 5, 10, OZ + 7), C.lumiere, 110, V(OX + 8, 5, OZ + 3), C.oeil, 60, .95],
    [8.1, V(-6, 67, KZ + 8), C.lumiere, 75, V(9, 58, KZ + 8), C.oeil, 45, 1.15], [8.88, V(-6, 67, KZ + 8), C.lumiere, 75, V(9, 58, KZ + 8), C.oeil, 45, 1.15]]).sort((a, b) => a[0] - b[0])
  const c1 = new THREE.Color(), c2 = new THREE.Color()

  // ------- outils
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .5, ...o })
  const lum = (color, k = 1, o = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), ...o })
  const bloc = (x, y, z, r = .06, s = 3) => new RoundedBoxGeometry(x, y, z, s, Math.min(r, x / 2.01, y / 2.01, z / 2.01))
  const mesh = (g, m, x = 0, y = 0, z = 0, ombre = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = ombre; return o }
  const toile = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t }
  const images = []
  // chaque image a un dessin de secours, visible tout de suite : un reseau lent ou coupe ne laisse jamais un ecran noir
  const secours = { 'schoolsync-mobile': [512, 1056, 'SchoolSync'], schoolsync: [832, 520, 'SchoolSync'], neutron: [832, 520, 'Neutron-Mali'], academy: [832, 520, 'SAMKO Academy'], recrutement: [832, 520, 'Recrutement'] }
  const image = n => {
    let fini, essai = 0, attente; images.push(new Promise(ok => { fini = ok })); const [L, H, nom] = secours[n]
    const t = toile(L, H, (g, w, h) => { const m = w * .08, b = (x, y, l, e, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, l, e, e / 2); g.fill() }; g.fillStyle = '#12304A'; g.fillRect(0, 0, w, h); g.fillStyle = '#F4EFE6'; g.fillRect(0, 0, w, h * .09); b(m, h * .03, w * .3, h * .03, '#12304A')
      g.font = `800 ${w * (L < H ? .135 : .095)}px ${TITRE}`; g.fillStyle = '#F4EFE6'; g.textBaseline = 'middle'; g.fillText(nom, m, h * .27, w - 2 * m); for (let i = 0; i < 4; i++) b(m, h * (.39 + i * .06), w * [.78, .7, .8, .45][i], h * .022, '#7F9BB3'); b(m, h * .7, w * .5, h * .085, '#FF8A2A') }); t.anisotropy = 8
    const charger = () => { clearTimeout(attente); const x = new Image(); x.decoding = 'async'
      x.onload = () => { removeEventListener('online', charger); t.dispose(); t.image = x; t.needsUpdate = true; rendu.initTexture(t); fini() }
      x.onerror = () => { fini(); if (essai < 6) attente = setTimeout(charger, 1500 * 2 ** essai++) }; x.src = `./img/${n}.webp` + (essai ? `?r=${essai}` : '') }
    addEventListener('online', charger); charger(); return t }
  const halo = toile(256, 256, (g, w) => { const d = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(.35, 'rgba(255,255,255,.32)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, w, w) })
  const lueur = (color, w, h, op) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: halo, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
  const lieux = Array.from({ length: 9 }, () => { const g = new THREE.Group(); scene.add(g); return g })
  const anim = [] // fonctions (u, temps, dt)

  // ------- les mots vivent dans la scene : c'est ce qui bouge qui se lit
  const TITRE = '"Bricolage Grotesque Variable", system-ui, sans-serif'
  // plaque de texte : lignes, couleur, fond (arrondi) ou rien ; la largeur suit le texte
  function mots(lignes, haut, { c = '#F4EFE6', fond = null, larg = 0, gras = 800, marge = .38, panneau = false } = {}) {
    lignes = [].concat(lignes); const px = 120, mes = document.createElement('canvas').getContext('2d'); mes.font = `${gras} ${px}px ${TITRE}`
    const lt = Math.max(...lignes.map(l => mes.measureText(l).width)), mg = fond ? px * marge : px * .08, h = px * 1.04 * lignes.length + mg * 1.5, l = larg ? Math.max(lt + mg * 2, h * larg / haut) : lt + mg * 2, e = Math.min(1, 1400 / l)
    const t = toile(Math.ceil(l * e), Math.ceil(h * e), g => { g.scale(e, e); if (fond) { g.fillStyle = fond; g.beginPath(); g.roundRect(0, 0, l, h, panneau ? 18 : Math.min(h / 2, px * .55)); g.fill() } g.font = `${gras} ${px}px ${TITRE}`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; lignes.forEach((x, i) => g.fillText(x, l / 2, h / 2 + (i - (lignes.length - 1) / 2) * px * 1.04 + px * .03)) })
    const L = larg || haut * l / h, H = larg ? larg * h / l : haut; return { t, L, H: Math.min(H, haut * 1.001), l }
  }
  const plaque = (lignes, haut, o = {}) => { const { t, L, H } = mots(lignes, haut, o), p = new THREE.Mesh(new THREE.PlaneGeometry(L, H), new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false, color: o.teinte ?? 0xe6e6e6 })); p.userData.L = L; p.renderOrder = 2; return p }
  const affiches = [], affiche = (lignes, haut, o = {}) => { const { t, L, H } = mots(lignes, haut, o), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, fog: false, depthTest: false, color: 0xe2e2e2 })); s.renderOrder = 6; s.userData = { L, H, k: 1, o: 1, tel: o.tel ?? 1.3 }; affiches.push(s); return s }
  const montrer = (s, v) => { s.visible = v > .01; const k = (portrait ? s.userData.tel : 1) * mel(.7, 1, v) * s.userData.k; s.scale.set(s.userData.L * k, s.userData.H * k, 1); s.material.opacity = Math.min(1, v * 1.3) }
  let portrait = false

  // ------- sol, etoiles, poussiere
  const relief = toile(512, 512, (g, w) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { const v = 90 + alea() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.beginPath(); g.ellipse(alea() * w, alea() * w, 1 + alea() * 7, .6 + alea() * 2, 0, 0, 7); g.fill() } }); relief.colorSpace = THREE.NoColorSpace; relief.wrapS = relief.wrapT = THREE.RepeatWrapping; relief.repeat.set(46, 80)
  const sol = mesh(new THREE.PlaneGeometry(150, 260), std(0x2a2622, { roughness: .82, bumpMap: relief, bumpScale: 2.2, envMapIntensity: .3 }), 0, 0, -90); sol.rotation.x = -Math.PI / 2; sol.castShadow = false; scene.add(sol)
  { const n = 1300, p = new Float32Array(n * 3), k = new Float32Array(n); for (let i = 0; i < n; i++) { const a = alea() * 6.283, y = alea() * 1.35 - .35, r = Math.sqrt(1 - Math.min(1, y * y)); p.set([Math.cos(a) * r * 190, y * 190, Math.sin(a) * r * 190], i * 3); k[i] = .5 + alea() * 1.7 }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 1))
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, r: { value: 1 } }, vertexShader: 'attribute float k;uniform float t,r;varying float a;void main(){a=.35+.45*abs(sin(t*k*.5+k*40.));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=k*1.5*r;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.97,.92,a*smoothstep(.5,.1,d));}' })
    const e = new THREE.Points(g, m); e.frustumCulled = false; scene.add(e); anim.push((u, t) => { e.position.copy(cam.position); m.uniforms.t.value = t; m.uniforms.r.value = rendu.getPixelRatio() }) }
  { const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = alea() * 24
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: V(0, 0, 0) }, r: { value: 1 } }, vertexShader: 'uniform float t,r;uniform vec3 c;varying float a;void main(){vec3 p=position+vec3(sin(t*.2+position.z)*.6,t*.16,cos(t*.17+position.x)*.5);p=mod(p-c,24.)-12.;vec4 v=viewMatrix*vec4(p+c,1.);a=smoothstep(12.,4.,length(p))*.5;gl_Position=projectionMatrix*v;gl_PointSize=min(7.,r*26./max(1.,-v.z));}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.85,.62,a*smoothstep(.5,.0,d));}' })
    const e = new THREE.Points(g, m); e.frustumCulled = false; scene.add(e); anim.push((u, t) => { m.uniforms.t.value = calme ? 0 : t; m.uniforms.c.value.copy(cam.position); m.uniforms.r.value = rendu.getPixelRatio() }) }

  // ------- 0 et 8 : la porte
  // ciel d'aube plutot que lumiere blanche : clair au centre, ambre sur les bords, jamais au-dessus du blanc papier
  const aube = toile(256, 432, (g, w, h) => { const a = g.createLinearGradient(0, 0, 0, h); for (const [k, c] of [[0, '#7E4A2C'], [.4, '#C47B42'], [.72, '#E9B273'], [1, '#D8955A']]) a.addColorStop(k, c); g.fillStyle = a; g.fillRect(0, 0, w, h); const r = g.createRadialGradient(w / 2, h * .74, 4, w / 2, h * .74, w * .8); r.addColorStop(0, 'rgba(255,222,170,.6)'); r.addColorStop(1, 'rgba(255,200,140,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h) })
  function porte(x, y, z, texte) {
    const g = new THREE.Group(); g.position.set(x, y, z); const b = std(0x2b2f36, { roughness: .4 }), l = 3.5, h = 5.9
    g.add(mesh(bloc(.3, h + .3, .5), b, -l / 2 - .15, h / 2 + .15, 0), mesh(bloc(.3, h + .3, .5), b, l / 2 + .15, h / 2 + .15, 0), mesh(bloc(l + .6, .3, .5), b, 0, h + .3, 0))
    const jour = mesh(new THREE.PlaneGeometry(l, h), new THREE.MeshBasicMaterial({ map: aube, fog: false, side: 2 }), 0, h / 2, -.1, false); g.add(jour); const dit = plaque(texte, 1, { c: '#3A1B0B' }), kd = Math.min(1.25, 2.9 / dit.userData.L); dit.scale.setScalar(kd); dit.position.set(0, h * .8, -.06); g.add(dit)
    const gond = new THREE.Group(); gond.position.set(l / 2, 0, .1); const v = mesh(bloc(l, h, .14), std(0x2c5c8a, { roughness: .45 }), -l / 2, h / 2, 0); gond.add(v, mesh(new THREE.SphereGeometry(.11, 20, 14), std(0xe3b25a, { metalness: 1, roughness: .25 }), -l + .35, h * .46, .16)); g.add(gond)
    const a = lueur(0xffc982, 15, 15, .3); a.position.set(0, h / 2, -.4); g.add(a)
    const s = lueur(0xffca86, 9, 19, .42); s.rotation.x = -Math.PI / 2; s.position.set(0, .03, 4.4); g.add(s)
    return { g, gond, a, s, jour, dit }
  }
  const p0 = porte(0, 0, 0, 'Entrez'); lieux[0].add(p0.g)
  let ouverture = calme ? 1 : 0; anim.push((u, t, dt) => { ouverture = borne(ouverture + dt * .55); const o = doux(0, 1, ouverture); p0.gond.rotation.y = mel(0, 1.95, o); p0.a.material.opacity = .17 * o; p0.s.material.opacity = .26 * o; p0.o = o })

  // ------- 1 : un site qui s'assemble
  { const g = lieux[1], W = 11, H = W / 1.6, nx = modeste ? 7 : 9, ny = modeste ? 5 : 6, tex = image('schoolsync'), face = new THREE.MeshBasicMaterial({ map: tex, color: 0xdddddd }), phrase = new THREE.MeshBasicMaterial({ color: 0xdddddd, map: toile(1600, 1000, (g, a, b) => { g.fillStyle = '#17324B'; g.fillRect(0, 0, a, b); g.textBaseline = 'middle'; g.fillStyle = '#F4EFE6'; g.font = `800 330px ${TITRE}`; g.textAlign = 'center'; g.fillText('Je crée', a / 2, 320, a - 120); g.fillStyle = '#FFB26B'; g.fillText('votre site', a / 2, 680, a - 120) }) }), dos = std(0x16181c, { roughness: .35 }), w = W / nx, h = H / ny, L_ = []
    const corps = new THREE.InstancedMesh(bloc(w * .985, h * .985, .22, .05), dos, nx * ny); corps.castShadow = !modeste; g.add(corps)
    const uv = [], pos = [], ind = [], aM = []
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const k = L_.length, geo = new THREE.PlaneGeometry(w * .965, h * .965), U = geo.attributes.uv; for (let q = 0; q < 4; q++) U.setXY(q, (i + U.getX(q)) / nx, 1 - (j + 1 - U.getY(q)) / ny)
      const m = new THREE.Mesh(geo, face), d2 = new THREE.Mesh(geo, phrase), a = alea() * 6.283, r = 6 + alea() * 9; g.add(m, d2)
      L_.push({ m, d2, k, tour: .5 + .12 * (i / nx) + .03 * (j / ny), fin: V((i + .5) * w - W / 2, 3.3 + H / 2 - (j + .5) * h, -34), deb: V(Math.cos(a) * r + 5, 3.5 + Math.sin(a) * r * .55, -34 + 4 + alea() * 12), rot: V(alea() * 5 - 2.5, alea() * 5 - 2.5, alea() * 3 - 1.5), r: .03 + .15 * ((i / nx) * .6 + (j / ny) * .4) + alea() * .03 })
    }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), un = V(1, 1, 1), p = V(0, 0, 0), av = V(0, 0, 0), demi = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI)
    anim.push((u, t) => { if (!g.visible) return; const s = u - 1
      for (const o of L_) { const a = 1 - doux(o.r, o.r + .17, s), b = Math.pow(doux(.82, 1, s), 1.5), v = doux(o.tour, o.tour + .09, s); const f = calme ? 0 : Math.sin(t * .9 + o.k) * .06
        p.copy(o.fin).lerp(o.deb, a); p.y += f * (1 + a * 4); p.z += Math.sin(t * .5 + o.fin.x * .7) * .07 * (1 - a) * (calme ? 0 : 1)
        const d = Math.max(.4, Math.hypot(o.fin.x, o.fin.y - 3.3)); p.x += o.fin.x / d * b * 9; p.y += (o.fin.y - 3.3) / d * b * 7; p.z += b * 3
        p.z += Math.sin(v * Math.PI) * 1.1; e.set(o.rot.x * (a + b * .5), o.rot.y * (a + b * .5) + (1 - v) * Math.PI, o.rot.z * (a + b * .4)); q.setFromEuler(e); corps.setMatrixAt(o.k, M.compose(p, q, un)); av.set(0, 0, .115).applyQuaternion(q); o.m.position.copy(p).add(av); o.m.quaternion.copy(q); o.d2.position.copy(p).sub(av); o.d2.quaternion.copy(q).multiply(demi) }
      corps.instanceMatrix.needsUpdate = true }); corps.frustumCulled = false }

  // ------- 2 : le telephone en quatre couches
  { const g = new THREE.Group(); g.position.set(0, 3.2, -64); lieux[2].add(g); const l = 3.2, h = 6.6, K = []
    const couche = f => { const c = new THREE.Group(); f(c); g.add(c); K.push(c); return c }
    couche(c => { c.add(mesh(bloc(l, h, .12, .34, 5), std(0x0b0c0f, { roughness: .12, metalness: .3 })));
      const m = l - .22, n = h - .22, r = .3, s = new THREE.Shape(); s.moveTo(-m / 2 + r, -n / 2); s.lineTo(m / 2 - r, -n / 2); s.quadraticCurveTo(m / 2, -n / 2, m / 2, -n / 2 + r); s.lineTo(m / 2, n / 2 - r); s.quadraticCurveTo(m / 2, n / 2, m / 2 - r, n / 2); s.lineTo(-m / 2 + r, n / 2); s.quadraticCurveTo(-m / 2, n / 2, -m / 2, n / 2 - r); s.lineTo(-m / 2, -n / 2 + r); s.quadraticCurveTo(-m / 2, -n / 2, -m / 2 + r, -n / 2)
      const geo = new THREE.ShapeGeometry(s, 8), P = geo.attributes.position, U = geo.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / m + .5, P.getY(i) / n + .5)
      c.add(mesh(geo, new THREE.MeshBasicMaterial({ map: image('schoolsync-mobile'), color: 0xe4e4e4 }), 0, 0, .066, false)) })
    couche(c => { // la logique : une carte electronique dont les pistes s'allument
      const t = toile(512, 1056, (x, w, hh) => { x.fillStyle = '#101418'; x.fillRect(0, 0, w, hh); x.lineWidth = 5; x.lineCap = 'round'; for (let i = 0; i < 46; i++) { x.strokeStyle = ['#FF8A2A', '#7a3f12', '#7a3f12', '#FFD9A0'][i % 4]; let a = 30 + alea() * 450, b = 40 + alea() * 960; x.beginPath(); x.moveTo(a, b); for (let q = 0; q < 3; q++) { if (alea() < .5) a = borne(a + alea() * 300 - 150, 20, 490); else b = borne(b + alea() * 300 - 150, 20, 1030); x.lineTo(a, b) } x.stroke(); x.beginPath(); x.arc(a, b, 9, 0, 7); x.stroke() } })
      c.add(mesh(bloc(l - .1, h - .1, .1, .3, 4), std(0x14181c))); c.add(mesh(new THREE.PlaneGeometry(l - .5, h - .5), new THREE.MeshBasicMaterial({ map: t }), 0, 0, .06, false)); c.add(mesh(bloc(1.25, 1.25, .22), std(0x1d2126, { roughness: .3, metalness: .6 }), 0, .7, .12)); c.add(mesh(bloc(.78, .78, .06), lum(C.action, 1.35), 0, .7, .24, false)) })
    couche(c => { // les donnees : des lignes rangees
      c.add(mesh(bloc(l - .1, h - .1, .1, .3, 4), std(0x15131f))); const m1 = std(0x5e4fc0, { roughness: .35 }), m2 = lum(C.violet, 1.15); for (let j = 0; j < 9; j++) for (let i = 0; i < 3; i++) { const f = alea() < .22; c.add(mesh(bloc(.82, .46, .16), f ? m2 : m1, (i - 1) * .94, 2.6 - j * .65, .1, !f)) } })
    couche(c => { // le serveur
      c.add(mesh(bloc(l, h, .3, .34, 5), std(0x2b2f36, { roughness: .35, metalness: .5 }))); for (let j = 0; j < 6; j++) { c.add(mesh(bloc(l - .5, .82, .14), std(0x15171a, { roughness: .4 }), 0, 2.5 - j, .18)); for (let i = 0; i < 4; i++) c.add(mesh(new THREE.SphereGeometry(.055, 10, 8), lum(i === j % 4 ? 0x52e08a : C.lumiere, 1.5), -1.05 + i * .22, 2.5 - j, .27, false)) } })
    const noms = [['Ce que vous touchez', '#4FE0FF'], ['Ce qui réfléchit', '#FF9A4A'], ['Ce qui garde tout', '#A894FF'], ['Ce qui relie tout', '#FFD9A0']].map(([x, c]) => { const a = affiche(x, .95, { fond: c, c: '#0b0c0e', tel: 1.25 }); a.position.y = 4.35; g.add(a); return a })
    anim.push((u, t, dt) => { if (!lieux[2].visible) return; const s = u - 2, n = Math.floor((s - .2) / .14), e = doux(.08, .24, s) * (1 - doux(.8, .96, s)), f = calme ? 0 : 1
      g.rotation.set(-.08 * e, mel(-.35, -.82, e) + Math.sin(t * .5) * .05 * f + doux(.78, 1, s) * 1.2, .03 * Math.sin(t * .6) * f); g.position.y = 3.6 + Math.sin(t * .8) * .08 * f
      K.forEach((c, i) => { c.position.z = (1.5 - i) * mel(.13, 2.05, e); const la = i === n || i === 3 && n > 3; c.userData.v = (c.userData.v || 0) + ((la ? 1 : 0) - (c.userData.v || 0)) * Math.min(1, dt * 7 || 1); const v = c.userData.v * e; c.position.y = f * Math.sin(t * .9 + i * 1.1) * .07 * e + v * .55; c.scale.setScalar(1 + v * .05); montrer(noms[i], v); noms[i].position.set(0, 4.35 + v * .4, c.position.z * .55) }) }) }

  // ------- 3 et 8 : le robot
  function robot() {
    const g = new THREE.Group(), bl = std(0xdde3e8, { roughness: .32 }), no = std(0x07090c, { roughness: .1, metalness: .2 }), gr = std(0x59636d, { roughness: .38, metalness: .6 }), or = std(0xff8a2a, { roughness: .35 }), oe = lum(C.oeil, 1.9)
    const tete = new THREE.Group(); tete.position.y = 3.35; tete.add(mesh(bloc(2.5, 1.7, 1.6, .55, 6), bl), mesh(bloc(2, 1.12, .2, .1, 4), no, 0, 0, .74))
    for (const s of [-1, 1]) { const o = mesh(new THREE.CylinderGeometry(.33, .33, .3, 32), or, s * 1.34, 0, 0); o.rotation.z = Math.PI / 2; tete.add(o) }
    const yeux = [-1, 1].map(s => { const o = mesh(new THREE.SphereGeometry(.21, 24, 18), oe, s * .44, 0, .85, false); o.scale.set(.82, 1.15, .22); tete.add(o); return o })
    const an = mesh(new THREE.SphereGeometry(.12, 18, 14), lum(C.action, 1.9), 0, 1.24, 0, false); tete.add(mesh(new THREE.CylinderGeometry(.035, .035, .4, 10), gr, 0, 1.02, 0), an)
    const corps = new THREE.Group(); corps.position.y = 1.62; corps.add(mesh(bloc(1.75, 1.7, 1.15, .42, 6), bl), mesh(bloc(.62, .62, .1, .16, 4), no, 0, .1, .57), mesh(new THREE.TorusGeometry(.17, .045, 12, 32), lum(C.action, 1.6), 0, .1, .64, false), mesh(new THREE.CylinderGeometry(.28, .28, .3, 24), gr, 0, .95, 0))
    const bras = [-1, 1].map(s => { const b = new THREE.Group(); b.position.set(s * 1.02, .52, 0); b.add(mesh(new THREE.SphereGeometry(.24, 20, 16), gr), mesh(new THREE.CapsuleGeometry(.15, .75, 6, 16), bl, 0, -.6, 0), mesh(new THREE.SphereGeometry(.25, 20, 16), or, 0, -1.18, 0)); b.rotation.z = s * .18; corps.add(b); return b })
    const jambes = [-1, 1].map(s => { const j = new THREE.Group(); j.position.set(s * .45, .8, 0); j.add(mesh(new THREE.CapsuleGeometry(.17, .28, 6, 14), gr, 0, -.2, 0), mesh(bloc(.66, .38, .95, .17, 4), bl, 0, -.6, .1)); g.add(j); return j })
    g.add(corps, tete); let saut = 0, cl = 2; const v = { g, tete, saute() { saut = 1 } }
    v.vit = (t, dt, rx, ry, salue = 0) => { const f = calme ? 0 : 1; saut = Math.max(0, saut - dt * 1.15); const s = saut > 0 ? Math.sin((1 - saut) * Math.PI) : 0, r = Math.sin(t * 1.7) * f
      tete.rotation.y += (rx - tete.rotation.y) * Math.min(1, dt * 6); tete.rotation.x += (ry - tete.rotation.x) * Math.min(1, dt * 6); tete.rotation.z = Math.sin(saut * 18) * .13 * saut
      g.position.y = v.y + s * 1.25; corps.scale.y = 1 + r * .012; tete.position.y = 3.35 + r * .035 + s * .12; cl -= dt; if (cl < -.14) cl = 1.6 + alea() * 3.4; const c = cl < 0 && f ? .08 : 1
      yeux.forEach(o => { o.scale.y = 1.15 * c * (saut > 0 ? .45 : 1); o.position.x = Math.sign(o.position.x) * .44 + tete.rotation.y * .16; o.position.y = -tete.rotation.x * .22 })
      bras[0].rotation.z = -.18 - s * 2.3; bras[1].rotation.z = .18 + s * 2.3 + salue * (2.5 + Math.sin(t * 6) * .3 * f); jambes.forEach((j, i) => { j.rotation.x = s * (i ? .4 : -.4) }); an.scale.setScalar(1 + .25 * Math.abs(r)) }
    v.y = 0; return v
  }
  // petits agents : un seul maillage chacun (pieces fusionnees, couleurs par sommet), plus les yeux
  const mPetit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4 })
  const fusion = l => mergeGeometries(l.map(([g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0]) => { g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }))
  const cyl = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n), H2 = Math.PI / 2
  const objets = [ // ce que chaque agent tient, pose devant lui
    [[bloc(.5, .86, .09, .08), 0x14161a], [bloc(.42, .72, .02, .02), 0xffffff, 0, 0, .05], [new THREE.SphereGeometry(.1, 14, 10), 0xf2456f, -.065, .1, .06], [new THREE.SphereGeometry(.1, 14, 10), 0xf2456f, .065, .1, .06], [new THREE.ConeGeometry(.15, .2, 18), 0xf2456f, 0, -.04, .06, Math.PI], [bloc(.28, .05, .02, .01), 0x9aa4ae, 0, -.24, .06]],
    [[new THREE.TorusGeometry(.32, .07, 12, 32), 0x2b3138, 0, .16], [cyl(.28, .28, .03, 32), 0xbdf1ff, 0, .16, 0, H2], [cyl(.065, .065, .5), 0xff8a2a, 0, -.38]],
    [[bloc(.95, .64, .08, .05), 0xf7f2e6], [bloc(.56, .045, .02, .01), 0xb0822a, -.22, .1, .05, 0, 0, -.62], [bloc(.56, .045, .02, .01), 0xb0822a, .22, .1, .05, 0, 0, .62]],
    [[bloc(.68, .92, .05, .04), 0xffffff], [new THREE.SphereGeometry(.11, 16, 12), 0x7a5cff, -.15, .24, .03], ...[0, 1, 2, 3].map(i => [bloc(i % 2 ? .34 : .46, .05, .02, .01), 0x9aa4ae, i % 2 ? -.06 : 0, -i * .12, .035]), [bloc(.2, .05, .02, .01), 0x55606b, .16, .26, .035]],
    [[bloc(.98, .7, .1, .04), 0xe08a2e, 0, 0, -.03], [bloc(.38, .16, .1, .04), 0xe08a2e, -.26, .4, -.03], [bloc(.84, .62, .02, .01), 0xffffff, .02, .1, .03], [bloc(.98, .56, .05, .04), 0xffa84f, 0, -.07, .07]],
    [[new THREE.SphereGeometry(.26, 22, 16), 0xffc447, 0, .16], [cyl(.26, .4, .34), 0xffc447, 0, 0], [cyl(.45, .45, .07), 0xe0a22c, 0, -.18], [new THREE.SphereGeometry(.09, 14, 10), 0x8a5a12, 0, -.26], [new THREE.SphereGeometry(.07, 12, 8), 0xe0a22c, 0, .45]]]
  const TA = [0xff7fa2, 0x4fe0ff, 0xffc447, 0xa894ff, 0xff9a4a, 0x5fe39a], NOMS = ['Community manager', 'Recherche', 'Secrétaire', 'Recrutement', 'Appels d’offres', 'Surveillance']
  const PAROLES = ['Je prépare vos posts', 'Je cherche, je résume', 'Je trie vos courriels', 'Je lis tous les CV', 'Je monte vos dossiers', 'Je veille sur vos sites']
  const bulle = (k, c) => { const X = 1400, Yy = 430, t = toile(X, Yy, g => { g.fillStyle = '#F4EFE6'; g.beginPath(); g.roundRect(0, 0, X, 350, 90); g.fill(); const q = X * (.5 + [-.3, -.18, -.06, .06, .18, .3][k]); g.beginPath(); g.moveTo(q - 55, 340); g.lineTo(q + 55, 340); g.lineTo(q + [-40, -20, -8, 8, 20, 40][k], 428); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 78px ${TITRE}`; const l = g.measureText(NOMS[k]).width + 90; g.fillStyle = c; g.beginPath(); g.roundRect((X - l) / 2, 34, l, 108, 54); g.fill(); g.fillStyle = '#0b0c0e'; g.fillText(NOMS[k], X / 2, 91); g.font = `800 132px ${TITRE}`; g.fillText(PAROLES[k], X / 2, 246, X - 90) })
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, fog: false, color: 0xe2e2e2 })); s.renderOrder = 6; s.userData = { L: 7, H: 7 * Yy / X, k: 1, tel: 1.12 }; return s }
  function petit(k, tenu = true) {
    const g = new THREE.Group(), a = TA[k], B = 0xe4e9ed, N = 0x090b0e, l = [[bloc(1.1, .8, .78, .27, 4), B, 0, 1.62], [bloc(.88, .54, .1, .05, 3), N, 0, 1.62, .36], [cyl(.16, .16, .14), a, -.59, 1.62, 0, 0, 0, H2], [cyl(.16, .16, .14), a, .59, 1.62, 0, 0, 0, H2], [cyl(.02, .02, .2, 8), 0x59636d, 0, 2.1], [new THREE.SphereGeometry(.07, 14, 10), a, 0, 2.24], [bloc(.82, .74, .56, .22, 4), a, 0, .82], [cyl(.13, .13, .2), 0x59636d, 0, 1.22],
      [bloc(.3, .36, .4, .1), B, -.22, .2, .04], [bloc(.3, .36, .4, .1), B, .22, .2, .04], [new THREE.SphereGeometry(.14, 16, 12), B, -.5, .78, .22], [new THREE.SphereGeometry(.14, 16, 12), B, .5, .78, .22]]
    if (tenu) for (const [q, c, x = 0, y = 0, z = 0, ...rot] of objets[k]) l.push([q.clone(), c, x, y + .8, z + .52, ...rot])
    g.add(mesh(fusion(l), mPetit)); const oe = lum(C.oeil, 1.6), y = [-1, 1].map(s => { const o = mesh(new THREE.SphereGeometry(.095, 16, 12), oe, s * .2, 1.62, .415, false); o.scale.set(.85, 1.15, .25); g.add(o); return o }); g.userData = { k, yeux: y }; return g }
  const r3 = robot(); r3.g.position.set(0, 0, -92.2); lieux[3].add(r3.g)
  const equipe = TA.map((c, k) => { const a = mel(-1.22, 1.22, k / 5), g = petit(k), R = 4.25; g.position.set(Math.sin(a) * R, .1, -91.4 + Math.cos(a) * R * .82); g.rotation.y = Math.sin(a) * .3; const d = mesh(cyl(.92, 1, .12, 48), std(0x1b1e23, { roughness: .3 }), g.position.x, .05, g.position.z), n = mesh(new THREE.TorusGeometry(.95, .025, 8, 60), lum(c, 1.25), g.position.x, .12, g.position.z, false); n.rotation.x = H2; const e = bulle(k, '#' + new THREE.Color(c).getHexString()); lieux[3].add(g, d, n, e); return { g, n, e, v: 0, z: g.position.z, x: g.position.x } })
  let actif = 0
  anim.push((u, t, dt) => { if (!lieux[3].visible) return; actif = Math.min(5, Math.max(0, Math.floor((u - 3.1) / .125))); equipe.forEach((o, k) => { const la = k === actif && u > 3.05, f = calme ? 0 : 1; o.v += ((la ? 1 : 0) - o.v) * Math.min(1, dt * 6); o.g.position.y = .12 + Math.abs(Math.sin(t * 3.4)) * .2 * o.v * f + Math.sin(t * 1.5 + k) * .015 * f; o.g.position.z = o.z + o.v * .7; o.g.scale.setScalar(1 + o.v * .3); o.g.rotation.y = Math.sin(o.x / 4.25) * .3 * (1 - o.v) + Math.sin(t * 2.2) * .12 * o.v * f; o.n.scale.setScalar(1 + o.v * .32); o.n.position.z = o.z + o.v * .7; const c = f && (t * .8 + k * 1.7) % 4 < .12 ? .1 : 1; o.g.userData.yeux.forEach(y => { y.scale.y = 1.15 * c }); o.e.position.set(borne(o.x, -1.3, 1.3) * .8, 5.95 + o.v * .3, -91); montrer(o.e, la ? o.v : o.v * o.v * .4) }) })
  { const socle = mesh(new THREE.CylinderGeometry(2.1, 2.3, .22, 64), std(0x17191d, { roughness: .3 }), 0, .02, -92.2), an = mesh(new THREE.TorusGeometry(2.15, .03, 8, 90), lum(C.oeil, 1.4), 0, .15, -92.2, false); an.rotation.x = Math.PI / 2; lieux[3].add(socle, an); r3.y = .13 }

  // ------- nouveau 4 : l'atelier. Un projet dessine, puis construit par six agents relies, sous controle
  const gA = new THREE.Group(); gA.position.set(OX, 0, OZ); scene.add(gA)
  { const g = gA, W = 5.2, Hh = 3.5, cy = 4.2, trait = new THREE.LineBasicMaterial({ color: 0x4f9fe8, transparent: true }), plan = mesh(bloc(W + .3, Hh + .3, .16, .16, 4), std(0x0c2036, { roughness: .35 }), 0, cy, 0); g.add(plan)
    const Q = [[0, 1.45, 4.9, .34, 0xf4efe6], [-1.85, -.22, 1.2, 2.7, 0x2c5c8a], [.05, .62, 2.2, 1.02, 0xff8a2a], [1.85, .62, 1.2, 1.02, 0x4fe0ff], [-.62, -.62, .86, 1.1, 0xa894ff], [.45, -.62, .86, 1.1, 0x5fe39a], [1.85, -.62, 1.2, 1.1, 0xffc447], [.63, -1.42, 3.64, .3, 0xf4efe6]]
    const pieces = Q.map(([x, y, w, h, c], i) => { const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, .02)), trait); e.position.set(x, cy + y, .12); g.add(e); const p = mesh(bloc(w, h, .26, .07), std(c, { roughness: .35 })); g.add(p); return { p, e, fin: V(x, cy + y, .24), i } })
    const ecrits = [['Je cadre', 'votre besoin'], ['Je dessine', 'le plan'], ['J’écris', 'les consignes']].map(x => { const p = plaque(x, 2.5, { c: '#F4EFE6' }); p.scale.setScalar(Math.min(1, 4.7 / p.userData.L)); p.position.set(0, cy, .3); g.add(p); return p })
    const NB = ['Votre projet', 'Données', 'Le code', 'Les tests', 'Design', 'Textes', 'Sécurité', 'Tout est relié']; pieces.forEach((o, i) => { const [, , a, b] = Q[i], p = plaque(NB[i], Math.min(b * .8, .56), { c: i === 1 ? '#F4EFE6' : '#0b0c0e' }); p.scale.setScalar(Math.min(1, a * .88 / p.userData.L)); p.position.z = .15; o.p.add(p) })
    const valide = affiche('Validé par un humain', .92, { fond: '#5FE39A', c: '#0b0c0e', tel: 1.2 }); valide.position.set(0, 1.55, 5.4); g.add(valide)
    const table = mesh(cyl(7.1, 7.4, .22, 90), std(0x15181c, { roughness: .35 }), 0, .02, 0), bord = mesh(new THREE.TorusGeometry(7.15, .03, 8, 130), lum(C.lumiere, 1), 0, .15, 0, false); bord.rotation.x = H2; g.add(table, bord)
    const N = 6, ag = [], P = 5; const points = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), N * P * 2); points.frustumCulled = false; g.add(points)
    const fil = (a, b, c) => { const m = a.clone().lerp(b, .5); m.y += 1.1; const q = new THREE.QuadraticBezierCurve3(a, m, b); const o = mesh(new THREE.TubeGeometry(q, 26, .022, 6), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0 }), 0, 0, 0, false); g.add(o); return { q, o } }
    for (let k = 0; k < N; k++) { const a = (k / N + 1 / 12) * 6.2832, x = Math.sin(a) * 5.7, z = Math.cos(a) * 4.4, r = petit(k, false); r.scale.setScalar(1.05); r.position.set(x, .13, z); r.rotation.y = -Math.sign(x) * (z > 1 ? .75 : .35); g.add(r); ag.push({ r, x, z, f: fil(V(x, 2.6, z), V(Math.sign(x) * 2.3 * Math.min(1, Math.abs(x) / 3), cy + (k % 3 - 1) * .9, .1), TA[k]) }) }
    // les outils du quotidien, en couronne haute : messagerie, discussion, agenda, base, fichiers, tableau
    const J = [[[bloc(1.05, .74, .12), 0xf7f2e6], [bloc(.6, .05, .02, .01), 0xb0822a, -.24, .1, .07, 0, 0, -.6], [bloc(.6, .05, .02, .01), 0xb0822a, .24, .1, .07, 0, 0, .6]], [[bloc(1, .74, .14, .2), 0x5fe39a], [new THREE.ConeGeometry(.16, .34, 4), 0x5fe39a, -.28, -.46, 0, Math.PI], ...[-1, 0, 1].map(i => [new THREE.SphereGeometry(.075, 12, 8), 0x0b3a22, i * .24, 0, .08])],
      [[bloc(.95, .9, .12), 0xf7f2e6], [bloc(.95, .24, .13, .05), 0xff5a4a, 0, .34, .01], ...[0, 1, 2, 3, 4, 5].map(i => [bloc(.17, .15, .02, .02), i === 4 ? 0xff8a2a : 0xb7c0c8, (i % 3 - 1) * .27, i < 3 ? .06 : -.2, .07])], [0, 1, 2].map(i => [cyl(.46, .46, .26, 32), [0x8e7bff, 0xa894ff, 0xc3b6ff][i], 0, (i - 1) * .32]),
      [[bloc(1.05, .74, .14), 0xffa84f], [bloc(.42, .18, .14), 0xffa84f, -.26, .42]], [[bloc(1.1, .84, .12), 0x1b2d42], ...[.24, .42, .34, .56].map((v, i) => [bloc(.14, v, .04, .02), [0x4fe0ff, 0xff8a2a][i % 2], -.33 + i * .22, -.32 + v / 2, .08])]]
    const outils = J.map((l, k) => { const a = mel(-1.15, 1.15, k / 5), o = mesh(fusion(l), mPetit); o.position.set(Math.sin(a) * 6.1, 7.2 + Math.cos(a) * 1.5 - 1.1, -1.2); g.add(o); return { o, y: o.position.y, f: fil(o.position.clone(), V(Math.sin(a) * 2, cy + Hh / 2 + .1, 0), 0x9fc6ea) } })
    const sceau = new THREE.Group(); sceau.add(mesh(cyl(.72, .72, .2, 48), std(0x2fbf71, { roughness: .3 }))); sceau.children[0].rotation.x = H2; const c1b = mesh(bloc(.16, .4, .08), std(0xffffff), -.2, -.08, .13), c2b = mesh(bloc(.16, .72, .08), std(0xffffff), .13, .04, .13); c1b.rotation.z = .8; c2b.rotation.z = -.7; sceau.add(c1b, c2b); sceau.position.set(2.75, cy - 1.75, .7); g.add(sceau)
    const M = new THREE.Matrix4(), pt = V(0, 0, 0), col = new THREE.Color(); for (let i = 0; i < N * P * 2; i++) points.setColorAt(i, col.set(i < N * P ? TA[i / P | 0] : 0xcfe6ff).multiplyScalar(1.3))
    // [cadrer, concevoir, consignes, repartir, relier, controler] : 0,1 a 0,85 du chapitre, un huitieme chacun
    gA.anime = (s, t) => { const f = calme ? 0 : 1, e = i => doux(.1 + i * .125, .2 + i * .125, s), consigne = e(2), tr = borne((s - .47) / .15), rel = e(4), fin = e(5)
      plan.scale.setScalar(mel(.02, 1, doux(.02, .14, s))); trait.opacity = e(1) * (1 - fin * .7); pieces.forEach(o => { o.e.visible = e(1) > .02; o.e.scale.setScalar(mel(1.5, 1, doux(.21 + o.i * .012, .27 + o.i * .012, s))); const a = ag[o.i % N], v = doux(o.i * .085, o.i * .085 + .4, tr); o.p.visible = v > .001; o.p.position.set(mel(a.x, o.fin.x, v), mel(2.4, o.fin.y, v) + Math.sin(v * Math.PI) * 1.3, mel(a.z, o.fin.z, v)); o.p.scale.setScalar(mel(.12, 1, v)); o.p.rotation.set((1 - v) * 3, (1 - v) * 4, 0) })
      const et = Math.floor((s - .1) / .125); ecrits.forEach((p, i) => { p.userData.v = (p.userData.v || 0) + ((s > .06 && Math.max(0, et) === i ? 1 : 0) - (p.userData.v || 0)) * .14; p.material.opacity = p.userData.v; p.visible = p.userData.v > .01; p.position.y = cy + (1 - p.userData.v) * -.25 }); trait.opacity *= et < 3 ? .55 : 1; montrer(valide, fin)
      ag.forEach((o, k) => { o.r.position.y = .13 + (Math.abs(Math.sin(t * 3 + k)) * .16 * consigne * (1 - fin) + Math.sin(t * 1.4 + k) * .015) * f; o.f.o.material.opacity = consigne * .75; o.r.userData.yeux.forEach(y => { y.scale.y = 1.15 * (f && (t * .9 + k * 1.3) % 4 < .12 ? .1 : 1) }) })
      outils.forEach((o, k) => { const v = doux(.6 + k * .012, .68 + k * .012, s); o.o.visible = v > .01; o.o.scale.setScalar(Math.max(.01, v)); o.o.position.y = o.y; o.o.rotation.y = Math.sin(t * .8 + k) * .22 * f; o.f.o.material.opacity = rel * .5 })
      for (let i = 0; i < N * P * 2; i++) { const b = i < N * P, L2 = b ? ag[i / P | 0].f : outils[(i - N * P) / P | 0].f; let q = (t * (b ? .34 : .26) + (i % P) / P + (i / P | 0) * .13) % 1; if (b && s < .47) q = 1 - q; L2.q.getPoint(calme ? (i % P + .5) / P : q, pt); const k = (b ? consigne : rel) * Math.sin(q * Math.PI); points.setMatrixAt(i, M.makeScale(k, k, k).setPosition(pt)) } points.instanceMatrix.needsUpdate = true
      sceau.visible = fin > .01; sceau.scale.setScalar(Math.max(.01, fin * (1 + .35 * Math.sin(fin * Math.PI)))); sceau.rotation.z = (1 - fin) * -1.5; g.rotation.y = Math.sin(t * .3) * .05 * f } }

  // ------- nouveau 8 : le couteau suisse, une lame par competence
  const gK = new THREE.Group(); gK.position.set(0, 61, KZ); scene.add(gK)
  { const acier = std(0x8e99a3, { metalness: .25, roughness: .62 }), stade = (l, h, e, b = .1) => { const s = new THREE.Shape(), r = h / 2, a = l / 2 - r; s.moveTo(-a, -r); s.lineTo(a, -r); s.absarc(a, 0, r, -H2, H2); s.lineTo(-a, r); s.absarc(-a, 0, r, H2, H2 * 3); const q = new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 24 }); q.translate(0, 0, -e / 2); return q }
    const bouclier = () => { const s = new THREE.Shape(); s.moveTo(0, .62); s.quadraticCurveTo(.25, .46, .5, .44); s.lineTo(.5, .02); s.quadraticCurveTo(.44, -.42, 0, -.66); s.quadraticCurveTo(-.44, -.42, -.5, .02); s.lineTo(-.5, .44); s.quadraticCurveTo(-.25, .46, 0, .62); const q = new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelSize: .06, bevelThickness: .06, bevelSegments: 3 }); q.translate(0, 0, -.07); return q }
    const corps = new THREE.Group(), rouge = std(0xd8432b, { roughness: .28 }); for (const s of [-1, 1]) { corps.add(mesh(stade(6, 1.5, .16, .12), rouge, 0, 0, s * .72)); corps.add(mesh(stade(6.05, 1.55, .04, .02), acier, 0, 0, s * .52)) } for (const x of [-2.25, 2.25]) { const p = mesh(cyl(.13, .13, 1.95), acier, x, 0, 0); p.rotation.x = H2; corps.add(p) }
    const ecr = ['Design', 'Dépannage', 'Images 3D', 'Vidéo', 'Tests', 'Sécurité', 'Serveurs', 'Formation', 'Tout-en-un'].map(x => { const p = plaque(x, 1.18, { c: '#FFF3DC' }); p.scale.setScalar(Math.min(1, 3.9 / p.userData.L)); p.position.set(0, 0, .96); corps.add(p); return p }); gK.add(corps)
    const tetes = [ // chaque tete dit la competence sans mot
      [[cyl(.2, .2, .9, 6), 0xff7fa2, 0, 0, 0], [new THREE.ConeGeometry(.2, .4, 6), 0xf3dcb8, 0, .65], [new THREE.ConeGeometry(.075, .15, 6), 0x14161a, 0, .79], [cyl(.21, .21, .14, 6), 0xdfe5ea, 0, -.5]],
      [[new THREE.TorusGeometry(.34, .13, 12, 28, 4.6), 0xffc447, 0, .3, 0, 0, 0, 2.4], [bloc(.24, .5, .22, .05), 0xffc447, 0, -.22]],
      [[bloc(.78, .78, .78, .06), 0xff8a2a, 0, .2, 0, .55, .75, 0]],
      [[bloc(1.15, .84, .2, .16), 0xff5a4a, 0, .2], [new THREE.ConeGeometry(.24, .4, 3), 0xffffff, .03, .2, .1, 0, 0, -H2]],
      [[new THREE.TorusGeometry(.4, .09, 12, 36), 0x4fe0ff, 0, .3], [cyl(.34, .34, .04, 32), 0xd9f8ff, 0, .3, 0, H2], [cyl(.08, .08, .3), 0x4fe0ff, 0, -.24]],
      [[bouclier(), 0x5fe39a, 0, .22], [bloc(.11, .26, .06, .02), 0x0b3a22, -.13, .2, .17, 0, 0, .8], [bloc(.11, .48, .06, .02), 0x0b3a22, .09, .28, .17, 0, 0, -.7]],
      [0, 1, 2].flatMap(i => [[bloc(.98, .3, .5, .06), 0xa894ff, 0, i * .36 - .1], [new THREE.SphereGeometry(.05, 10, 8), 0x35ff9a, -.32, i * .36 - .1, .26], [bloc(.34, .06, .02, .01), 0x2a2148, .2, i * .36 - .1, .26]]),
      [[bloc(1.2, .82, .1, .05), 0xffd9a0, 0, .25], [bloc(1.04, .66, .03, .02), 0x1b2d42, 0, .25, .06], ...[.2, .34, .5].map((v, i) => [bloc(.15, v, .03, .02), 0xff8a2a, -.28 + i * .27, .02 + v / 2, .08])]]
    const lames = tetes.map((l, i) => { const p = new THREE.Group(), s = i < 4 ? -1 : 1, k = i % 4; p.position.set(s * 2.25, 0, (k - 1.5) * .24); const L = [2.7, 3.15, 3.15, 2.7][k], b = mesh(stade(L, .5, .08, .03), acier, 0, L / 2 - .1, 0); b.rotation.z = H2; const t = mesh(fusion(l), mPetit, 0, L + .32, 0); p.add(b, t); gK.add(p); return { p, t, s, f: s * [-28, 12, 52, 146][k] / 57.3 * -1, repos: s * H2, i } })
    gK.anime = (s, t) => { const f = calme ? 0 : 1, part = doux(.88, 1, s), nk = s > .74 ? 8 : Math.floor((s - .1) / .07 - .4); ecr.forEach((p, i) => { p.userData.v = (p.userData.v || 0) + ((Math.min(8, Math.max(0, nk)) === i ? 1 : 0) - (p.userData.v || 0)) * .2; p.material.opacity = p.userData.v; p.visible = p.userData.v > .01 }); lames.forEach(o => { const v = doux(.1 + o.i * .07, .22 + o.i * .07, s), r = v + Math.sin(v * Math.PI) * .1; o.p.rotation.z = mel(o.repos, o.f, r); o.t.visible = v > .02; o.t.scale.setScalar(Math.max(.01, v)); o.t.rotation.y = Math.sin(t * .9 + o.i) * .3 * f })
      gK.position.y = 61 + Math.sin(t * .7) * .12 * f + part * 13; gK.rotation.set(-.1 + Math.sin(t * .5) * .03 * f, mel(-.5, .28, s) + part * 2, Math.sin(t * .4) * .03 * f + .06) } }

  // ------- 4 : le zootrope, seize poses figees qui s'animent quand le plateau avance d'un cran
  { const g = new THREE.Group(); g.position.set(0, 1.1, -116); lieux[4].add(g); const N = 16, plat = new THREE.Group(); g.add(plat)
    plat.add(mesh(new THREE.CylinderGeometry(6.5, 6.5, .35, 96), std(0x24272d, { roughness: .32, metalness: .3 }), 0, 0, 0), mesh(new THREE.CylinderGeometry(4.35, 4.35, .7, 96), std(0x1b1e23, { roughness: .32, metalness: .3 }), 0, .2, 0), mesh(new THREE.CylinderGeometry(2.3, 2.3, 1.3, 96), std(0x24272d, { roughness: .32, metalness: .3 }), 0, .4, 0))
    for (const [r, y] of [[6.5, .18], [4.35, .55], [2.3, 1.05]]) { const o = mesh(new THREE.TorusGeometry(r, .035, 8, 120), lum(C.lumiere, 1.1), 0, y, 0, false); o.rotation.x = Math.PI / 2; plat.add(o) }
    g.add(mesh(new THREE.CylinderGeometry(1.2, 2, 1.2, 48), std(0x101215), 0, -.6, 0))
    const M = new THREE.Matrix4(), B = new THREE.Matrix4(), A = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
    const base = (k, r, y) => B.makeRotationY(k / N * 6.2832).multiply(A.makeTranslation(0, y, r)), piece = (im, i, x, y, z, rx, ry, rz, sx, sy, sz) => im.setMatrixAt(i, M.copy(B).multiply(A.compose(V(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), V(sx, sy, sz))))
    const inst = (geo, mat, n) => { const o = new THREE.InstancedMesh(geo, mat, n); o.castShadow = o.receiveShadow = !modeste; plat.add(o); return o }
    // couronne du bas : une balle qui rebondit et s'ecrase
    const balles = inst(new THREE.SphereGeometry(.5, 28, 20), std(0xff8a2a, { roughness: .3 }), N)
    // milieu : un coureur, six morceaux
    const cor = inst(new THREE.CapsuleGeometry(.5, 1, 6, 14), std(0xf1ece2, { roughness: .45 }), N * 5), tet = inst(new THREE.SphereGeometry(.21, 20, 16), std(0x4fe0ff, { roughness: .25 }), N)
    // sommet : une fleur qui s'ouvre et se referme
    const pet = inst(new THREE.SphereGeometry(.5, 16, 12), std(0x8e7bff, { roughness: .35 }), N * 5), coe = inst(new THREE.SphereGeometry(.12, 14, 10), std(0xffd9a0, { roughness: .3 }), N)
    for (let k = 0; k < N; k++) { const f = k / N, a = f * 6.2832
      base(k, 5.45, .18); const s = Math.abs(Math.sin(a)), ec = s < .22 ? mel(.55, 1, s / .22) : mel(1, 1.12, s); piece(balles, k, 0, .5 * ec + s * 1.75, 0, 0, 0, 0, 1 / Math.sqrt(ec), ec, 1 / Math.sqrt(ec))
      base(k, 3.35, .55); const y = .92 + Math.abs(Math.sin(a)) * .16, b = Math.sin(a) * .95
      piece(cor, k * 5, 0, y + .28, 0, 0, 0, -.16, .36, .34, .3); tet.setMatrixAt(k, M.copy(B).multiply(A.makeTranslation(.11, y + .86, 0)))
      const memb = (n, ang, yy, l, ep) => piece(cor, k * 5 + n, Math.sin(ang) * l * .5, yy - Math.cos(ang) * l * .5, n % 2 ? .13 : -.13, 0, 0, ang, ep, l * .5, ep)
      memb(1, b, y, .8, .17); memb(2, -b, y, .8, .17); memb(3, -b * .95, y + .52, .62, .13); memb(4, b * .95, y + .52, .62, .13)
      base(k, 1.45, 1.05); const o = .5 - .5 * Math.cos(a); coe.setMatrixAt(k, M.copy(B).multiply(A.makeTranslation(0, .34 + o * .2, 0)))
      for (let n = 0; n < 5; n++) { const d = n / 5 * 6.2832, i = mel(.15, 1.25, o); const m2 = new THREE.Matrix4().makeRotationY(d).multiply(new THREE.Matrix4().makeRotationX(i)).multiply(new THREE.Matrix4().compose(V(0, .24, 0), new THREE.Quaternion(), V(.24, .52, .1))); pet.setMatrixAt(k * 5 + n, M.copy(B).multiply(A.makeTranslation(0, .3 + o * .2, 0)).multiply(m2)) } }
    { const t = toile(2048, 170, (x, a, b) => { x.fillStyle = '#15181c'; x.fillRect(0, 0, a, b); x.fillStyle = '#FFD9A0'; x.font = `800 128px ${TITRE}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Je donne vie à vos idées', a / 2, b / 2 + 4, a - 160); x.fillStyle = '#FF8A2A'; x.beginPath(); x.arc(24, b / 2, 18, 0, 7); x.fill() }); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 3
      const b = mesh(new THREE.CylinderGeometry(6.62, 6.62, 1.16, 128, 1, true), new THREE.MeshBasicMaterial({ map: t, color: 0xdedede }), 0, -.42, 0, false); g.add(b); anim.push((u, tt) => { if (g.parent.visible) t.offset.x = calme ? .33 : (.33 - tt * .018) % 1 }) }
    let ang = 0, cran = 0, reste = 0; anim.push((u, t, dt) => { if (!g.visible || calme) return; const s = u - 4
      if (s > .44) { reste += dt; while (reste > 1 / 12) { reste -= 1 / 12; cran++ } ang = cran / N * 6.2832; plat.rotation.y = ang } else { ang += dt * mel(.35, 1.5, doux(.1, .4, s)); cran = Math.round(ang / 6.2832 * N); plat.rotation.y = ang } }) }

  // ------- 5 : les dominos, et l'interrupteur qui allume l'immeuble
  let allume = 0
  { const g = lieux[5], N = modeste ? 92 : 104, pts = [], pas = []; const f = s => V(Math.sin(s * 11.5) * mel(5, 2.2, s), 0, mel(-131, -171, s)); let acc = 0, av = f(0); pts.push(av.clone()); for (let i = 1; i <= 4000; i++) { const p = f(i / 4000); acc += p.distanceTo(av); av = p; pas.push(acc) }
    const D = acc / N; let j = 1; pas.forEach((a, i) => { if (a >= D * j && pts.length < N) { pts.push(f((i + 1) / 4000)); j++ } })
    const H = 1.55, geo = bloc(.86, H, .2, .06); geo.translate(0, H / 2, -.1); const im = new THREE.InstancedMesh(geo, std(0xffffff, { roughness: .32 }), pts.length); im.castShadow = im.receiveShadow = !modeste; im.frustumCulled = false; g.add(im)
    const teintes = [0x2fa8ff, 0x35d0c0, 0xffc447, 0xff8038, 0xf2557f, 0x9b6bff].map(c => new THREE.Color(c)); const cc = new THREE.Color(), cap = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; return Math.atan2(b.x - a.x, b.z - a.z) })
    pts.forEach((_, i) => { const k = i / pts.length * 5, n = k | 0; im.setColorAt(i, cc.copy(teintes[n]).lerp(teintes[n + 1], k - n)) })
    const bouton = mesh(new THREE.CylinderGeometry(1.1, 1.1, .5, 48), std(0xff5a2a, { roughness: .3, emissive: 0xff4a10, emissiveIntensity: .5 }), 0, 1.25, -172.6), pied = mesh(bloc(3, 2.6, .8, .2), std(0x24272d, { roughness: .4 }), 0, 1.25, -173.2); bouton.rotation.x = Math.PI / 2; g.add(bouton, pied)
    const vp = V(0, 0, 0), recit = [['Une vente est notée', .16, '#4FE0FF'], ['Le reçu part seul', .36, '#5FE39A'], ['Le stock se met à jour', .56, '#FFC447'], ['Le patron est prévenu', .76, '#FF9A4A']].map(([x, k, c]) => { const a = affiche(x, 1.05, { fond: c, c: '#0b0c0e', tel: 1.15 }), i = Math.round(k * N); g.add(a); return { a, i, v: 0, p: pts[Math.min(i, pts.length - 1)] } })
    anim.push((u, t, dt) => { if (!g.visible) return; const s = u - 5, fr = doux(.02, .1, s) * 3 + borne((s - .08) / .72) * (N + 4); recit.forEach((o, k) => { const la = fr > o.i && (k === 3 ? s < .97 : fr < recit[k + 1].i); o.v += ((la ? 1 : 0) - o.v) * Math.min(1, dt * 7); if (o.v < .01) { o.a.visible = false; return }
      vp.copy(pts[Math.min(pts.length - 1, fr | 0)]); vp.y = 3.1 + o.v * .5; const z = vp.distanceTo(cam.position); vp.project(cam); vp.x = portrait ? borne(vp.x, -.12, .1) : borne(vp.x, .3, .56); vp.y = borne(vp.y, -.3, portrait ? .72 : .66); vp.z = .5; vp.unproject(cam).sub(cam.position).setLength(Math.min(z, 17)).add(cam.position); o.a.position.copy(vp); o.a.userData.k = Math.min(z, 17) / 15; montrer(o.a, o.v) }) })
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), un = V(1, 1, 1), lim = Math.acos(borne(.2 / D)); let der = -1
    anim.push((u, t, dt) => { const s = u - 5, front = doux(.02, .1, s) * 3 + borne((s - .08) / .72) * (N + 4); allume += ((front > N ? 1 : 0) - allume) * Math.min(1, dt * 1.6); if (Math.abs(front - der) < .001) return; der = front
      for (let i = 0; i < pts.length; i++) { const a = borne((front - i) / 5); e.set(Math.pow(a, 1.7) * Math.min(1.13, lim), cap[i], 0); im.setMatrixAt(i, M.compose(pts[i], q.setFromEuler(e), un)) } im.instanceMatrix.needsUpdate = true; bouton.position.z = -172.6 - .3 * doux(N - 1, N + 1, front) }) }

  // ------- 6 : l'immeuble, une grande fenetre par realisation
  { const g = lieux[6], HB = 54, LB = 34; const br = toile(512, 512, (x, w) => { x.fillStyle = '#2b2320'; x.fillRect(0, 0, w, w); for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const v = 52 + alea() * 28; x.fillStyle = `rgb(${v * 1.5 | 0},${v * .92 | 0},${v * .74 | 0})`; x.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28) } }); br.wrapS = br.wrapT = THREE.RepeatWrapping; br.repeat.set(LB / 5.2, HB / 5.2)
    g.add(mesh(new THREE.BoxGeometry(LB, HB, 6), std(0xffffff, { map: br, bumpMap: br, bumpScale: 1.4, roughness: .92 }), 0, HB / 2, -183.05)); g.add(mesh(bloc(LB + 1.2, .8, 7, .1), std(0x4a4540), 0, HB + .3, -183))
    const cadre = std(0xb9b0a2, { roughness: .6 }), pt = []; for (let y = 3.4; y < HB - 2; y += 2.8) for (let x = -15; x <= 15; x += 3) { let ok = true; for (let i = 0; i < NF; i++) if (Math.abs(x - XF(i)) < 4.6 && Math.abs(y - Y(i)) < 3 || (x * XF(i) < 0 || Math.abs(x) < .5) && Math.abs(y - Y(i)) < 2.3 && Math.abs(x) < 11) ok = false; if (ok) pt.push([x, y]) }
    const vit = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.3, 1.7), new THREE.MeshBasicMaterial({ color: 0xffffff }), pt.length), ca = new THREE.InstancedMesh(new THREE.BoxGeometry(1.56, 1.96, .1), cadre, pt.length), ap = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, .14, .5), cadre, pt.length), M = new THREE.Matrix4()
    const teint = pt.map(([x, y], i) => { ca.setMatrixAt(i, M.makeTranslation(x, y, -180.02)); vit.setMatrixAt(i, M.makeTranslation(x, y, -179.96)); ap.setMatrixAt(i, M.makeTranslation(x, y - 1.03, -179.85)); vit.setColorAt(i, c1.set(0x0a1220)); return { s: alea(), c: new THREE.Color(alea() < .24 ? 0x5f94d8 : alea() < .5 ? 0xffc078 : 0xffdca6).multiplyScalar(.3 + alea() * .55) } }); g.add(ca, vit, ap)
    const nuit = new THREE.Color(0x0a1220); let va = -1
    const dessin = f => toile(832, 520, (x, w, h) => { const d = x.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#FFE9C2'); d.addColorStop(1, '#FFC985'); x.fillStyle = d; x.fillRect(0, 0, w, h); x.lineJoin = x.lineCap = 'round'; f(x, w, h) })
    const carre = (x, a, b, c, d, r, f) => { x.fillStyle = f; x.beginPath(); x.roundRect(a, b, c, d, r); x.fill() }
    const vues = [image('schoolsync'), image('neutron'), image('academy'), dessin(x => { x.fillStyle = '#0E2A47'; x.fillRect(0, 0, 832, 520); for (const [a, b, g] of [[470, 74, .1], [450, 62, .05]]) { x.save(); x.translate(a + 130, b + 190); x.rotate(g); carre(x, -140, -180, 280, 370, 10, '#D9E3EC'); x.restore() } carre(x, 440, 60, 290, 390, 10, '#fff'); carre(x, 470, 92, 160, 18, 6, '#14202B'); for (let i = 0; i < 9; i++) carre(x, 470, 134 + i * 27, [230, 210, 224, 150][i % 4], 9, 4, '#C3CDD6'); carre(x, 470, 392, 104, 30, 8, '#FF8A2A')
        for (let i = 0; i < 5; i++) { const y = 92 + i * 78, f = i < 4; if (i < 4) carre(x, 116, y + 20, 6, 60, 3, i < 3 ? '#3CCB7F' : '#3E5C7A'); x.fillStyle = f ? '#3CCB7F' : '#FFD9A0'; x.beginPath(); x.arc(119, y, 24, 0, 7); x.fill(); if (f) { x.strokeStyle = '#0E2A47'; x.lineWidth = 7; x.beginPath(); x.moveTo(108, y); x.lineTo(116, y + 9); x.lineTo(131, y - 9); x.stroke() } carre(x, 166, y - 10, [190, 150, 210, 170, 130][i], 20, 8, f ? '#E8EEF4' : '#FFD9A0') } }), image('recrutement'),
      dessin(x => { carre(x, 250, 40, 330, 440, 14, '#fff'); for (let i = 0; i < 7; i++) carre(x, 290, 90 + i * 28, i % 3 ? 250 : 160, 10, 5, '#B9A98E'); for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const c = (i < 3 && (j < 3 || j > 5)) || (i > 5 && j < 3); if (c ? !((i % 6 === 1 || i === 7) && (j === 1 || j === 7)) || true : alea() < .5) { x.fillStyle = '#14202B'; if (c || alea() < .75) x.fillRect(290 + i * 13, 320 + j * 13, 13, 13) } } x.strokeStyle = '#1E8A4C'; x.lineWidth = 16; x.beginPath(); x.arc(505, 385, 52, 0, 7); x.stroke(); x.beginPath(); x.moveTo(480, 386); x.lineTo(499, 405); x.lineTo(532, 366); x.stroke() }),
      dessin(x => { for (let i = 0; i < 3; i++) { x.save(); x.translate(190 + i * 226, 250); x.rotate((i - 1) * .07); x.strokeStyle = '#2C5C8A'; x.lineWidth = 12; x.beginPath(); x.moveTo(-40, -290); x.lineTo(0, -130); x.lineTo(40, -290); x.stroke(); carre(x, -92, -130, 184, 270, 18, '#fff'); x.fillStyle = ['#FF8A2A', '#2C5C8A', '#1E8A4C'][i]; x.beginPath(); x.arc(0, -45, 40, 0, 7); x.fill(); carre(x, -55, 30, 110, 16, 8, '#14202B'); carre(x, -38, 62, 76, 12, 6, '#B9A98E'); x.restore() } }),
      dessin((x, w, h) => { x.fillStyle = '#17304A'; x.fillRect(0, 0, w, h); x.fillStyle = '#FFF1CF'; x.beginPath(); x.arc(650, 120, 48, 0, 7); x.fill(); for (let i = 0; i < 50; i++) x.fillRect(alea() * w, alea() * 250, 3, 3); x.fillStyle = '#0D1C2B'; x.fillRect(0, 390, w, 130); for (const [a, s, c] of [[210, 1, '#FF8A2A'], [470, 1.25, '#FFB765']]) { x.fillStyle = c; x.beginPath(); x.moveTo(a, 400 - 200 * s); x.lineTo(a + 150 * s, 400); x.lineTo(a - 150 * s, 400); x.fill(); x.fillStyle = '#FFF1CF'; x.beginPath(); x.moveTo(a, 400 - 120 * s); x.lineTo(a + 42 * s, 400); x.lineTo(a - 42 * s, 400); x.fill() } }),
      dessin(x => { x.fillStyle = '#F7EBD2'; x.fillRect(0, 0, 832, 520); x.strokeStyle = '#E2CFA8'; x.lineWidth = 2; for (let i = 0; i < 832; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 520); x.moveTo(0, i); x.lineTo(832, i); x.stroke() } x.fillStyle = 'rgba(44,92,138,.16)'; x.strokeStyle = '#2C5C8A'; x.lineWidth = 7; x.beginPath(); x.moveTo(330, 70); x.quadraticCurveTo(416, 150, 502, 70); x.lineTo(740, 120); x.lineTo(720, 330); x.lineTo(560, 330); x.lineTo(590, 480); x.lineTo(242, 480); x.lineTo(272, 330); x.lineTo(112, 330); x.lineTo(92, 120); x.closePath(); x.fill(); x.stroke(); x.setLineDash([14, 14]); x.strokeStyle = '#FF7A1A'; x.lineWidth = 4; x.beginPath(); x.moveTo(416, 112); x.lineTo(416, 480); x.moveTo(272, 330); x.lineTo(560, 330); x.stroke() })]
    const ENS = ['Gérer une école', 'Présenter une entreprise', 'Apprendre en ligne', 'Répondre aux appels d’offres', 'Recruter plus vite', 'Prouver un vrai document', 'Accueillir 141 personnes', 'Piloter un campement', 'Tailler un grand boubou']
    const ecr = vues.map((t, i) => { const x = XF(i), y = Y(i), l = 6.4, h = 4, m = new THREE.MeshBasicMaterial({ map: t, color: 0x111111 }); g.add(mesh(new THREE.PlaneGeometry(l, h), m, x, y, -179.9, false)); for (const [w, hh, a, b] of [[l + .5, .25, 0, h / 2 + .12], [.25, h + .1, -l / 2 - .12, 0], [.25, h + .1, l / 2 + .12, 0]]) g.add(mesh(bloc(w, hh, .4, .04), cadre, x + a, y + b, -179.85)); g.add(mesh(bloc(l + 1.4, .26, 1.1, .05), cadre, x, y - h / 2 - .13, -179.6)); const en = plaque(ENS[i], 1.02, { fond: '#14181C', c: '#FFD9A0', larg: 0, panneau: true }), ke = Math.min(1, 5.9 / en.userData.L); en.scale.setScalar(ke); en.position.set(x, y + h / 2 + .8, -179.5); g.add(en); const o = lueur(0xffb867, 15, 11, 0); o.position.set(x, y, -179.94); g.add(o); return { m, o, en } })
    // un chat sur le premier appui, des plantes ailleurs
    { const n = std(0xd9803a, { roughness: .8 }), c = new THREE.Group(); c.position.set(XF(0) + 3.35, Y(0) - 2, -179.35); const co = mesh(new THREE.SphereGeometry(.34, 24, 18), n, 0, .42, 0); co.scale.set(.85, 1.3, .85); const t = mesh(new THREE.SphereGeometry(.24, 24, 18), n, 0, .98, .06); c.add(co, t); for (const s of [-1, 1]) c.add(mesh(new THREE.ConeGeometry(.09, .2, 12), n, s * .13, 1.2, .06))
      const q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(.1, .1, .1), V(.38, -.05, .34), V(.34, -.5, .42), V(.5, -.95, .4)]), 24, .055, 10), n); c.add(q); g.add(c); anim.push((u, t2) => { if (g.visible && !calme) { q.rotation.z = Math.sin(t2 * 1.3) * .14; t.rotation.z = Math.sin(t2 * .7) * .1 } })
      const v = std(0x3c8a4c, { roughness: .6 }), po = std(0xb3552f, { roughness: .7 }); for (const i of [1, 3, 4, 6]) { const p = new THREE.Group(); p.position.set(XF(i) + (i % 2 ? -3.3 : 3.3), Y(i) - 2, -179.4); p.add(mesh(new THREE.CylinderGeometry(.26, .19, .42, 20), po, 0, .21, 0)); for (let k = 0; k < 7; k++) { const f = mesh(new THREE.ConeGeometry(.07, .9 + alea() * .5, 7), v, 0, .8, 0); f.rotation.set((alea() - .5) * .9, 0, (k - 3) * .2); p.add(f) } g.add(p) } }
    anim.push((u, t) => { if (!g.visible) return; if (Math.abs(allume - va) > .004) { va = allume; teint.forEach((o, i) => vit.setColorAt(i, c1.copy(nuit).lerp(o.c, doux(o.s * .7, o.s * .7 + .3, allume)))); vit.instanceColor.needsUpdate = true }
      const k = (u - 6) * NF - .5; ecr.forEach((o, i) => { const f = u > 5.9 ? 1 - doux(.35, .85, Math.abs(k - i)) : 0, b = allume * mel(.25, .74, f); o.m.color.setScalar(.04 + b); o.en.material.color.setScalar(.12 + allume * mel(.35, .8, f)); o.o.material.opacity = allume * mel(.04, .15, f) }) }) }

  // ------- 7 : cinq portiques de lumiere, un par etape
  { const g = lieux[7], cs = [0x2fa8ff, 0x4fe0ff, 0xffd9a0, 0xffa862, 0xff8a2a]; const ETA = ['Bac', 'DUT', 'Licence', ['Assistant', 'IT'], ['Chef du', 'département IT']], P = cs.map((c, i) => { const a = new THREE.Group(); a.position.set(0, 60, -204 - i * 18); const L2 = 5.2 + i * .5, H2 = 6.2 + i * .7, m = lum(c, 1.5, { fog: false }), n = std(0x1a1d22, { roughness: .3 }); for (const [w, h, x, y] of [[.16, H2, -L2 / 2, 0], [.16, H2, L2 / 2, 0], [L2 + .16, .16, 0, H2 / 2], [L2 + .16, .16, 0, -H2 / 2]]) { a.add(mesh(bloc(w, h, .16, .06), m, x, y, 0, false)); a.add(mesh(bloc(w + .24, h + .24, .1, .06), n, x, y, -.14, false)) } const o = lueur(c, 17, 17, .16); o.position.z = -.3; a.add(o); const mo = plaque(ETA[i], 1.9, { c: '#F4EFE6', fond: 'rgba(5,7,10,.86)', panneau: true }); mo.scale.setScalar(Math.min(1, (L2 - .7) / mo.userData.L)); mo.position.z = .2; a.add(mo); a.userData.mo = mo; g.add(a); return a })
    anim.push((u, t) => { if (g.visible) P.forEach((a, i) => { const d = cam.position.z - a.position.z; a.userData.mo.material.opacity = doux(3.5, 7, d) * (1 - doux(15, 19, d)); a.userData.mo.visible = d > 3; a.rotation.z = calme ? 0 : Math.sin(t * .25 + i * .9) * .07 + (i - 2) * .04 ; a.userData.mo.rotation.z = -a.rotation.z * .8 }) }) }

  // ------- 8 : la derniere porte, le robot salue
  const p8 = porte(0, 57, -318, ['Votre', 'projet']); lieux[8].add(p8.g); const r8 = robot(); r8.g.position.set(-3.3, 57, -315.6); r8.g.rotation.y = .3; r8.g.scale.setScalar(.92); r8.y = 57.02; lieux[8].add(r8.g)
  { const d = mesh(new THREE.CylinderGeometry(9, 8.4, .7, 80), std(0x2a2622, { roughness: .8, bumpMap: relief, bumpScale: 1 }), 0, 56.65, -315); lieux[8].add(d); const o = mesh(new THREE.TorusGeometry(9, .035, 8, 140), lum(C.lumiere, 1.1), 0, 56.98, -315, false); o.rotation.x = Math.PI / 2; lieux[8].add(o); const dit8 = affiche('On en parle ?', .95, { fond: '#F4EFE6', c: '#0b0c0e', tel: 1.1 }); lieux[8].add(dit8); anim.push(u => { p8.gond.rotation.y = mel(.25, 1.95, doux(8, 8.35, u)); if (lieux[8].visible) { dit8.position.set(r8.g.position.x + (portrait ? .5 : .1), 62.5, r8.g.position.z + .4); montrer(dit8, doux(8.2, 8.4, u)) } }) }

  // ------- rendu
  let compo, eclatDoux
  if (!modeste) { compo = new EffectComposer(rendu, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); compo.addPass(new RenderPass(scene, cam)); eclatDoux = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .6, .97); compo.addPass(eclatDoux); compo.addPass(new OutputPass()) }
  let W = 1, H = 1, ratio = 1, plafond = modeste ? 1.6 : 2
  function taille() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; portrait = W < H; ratio = Math.min(devicePixelRatio || 1, plafond); rendu.setPixelRatio(ratio); rendu.setSize(W, H, false); if (compo) { compo.setPixelRatio(ratio); compo.setSize(W, H) } cam.aspect = W / H; cam.fov = portrait ? Math.min(78, 2 * Math.atan(Math.tan(.36) / cam.aspect) * 57.2958) : 42; cam.updateProjectionMatrix() }
  taille(); addEventListener('resize', taille)

  let us = null, t = 0, lent = 0, img = 0; const souris = { x: 0, y: 0 }, vis = V(0, 0, 0)
  function image_(u, dt) {
    dt = Math.min(dt, .05); t += dt
    if (us === null || calme) us = u; const ec = u - us; us = Math.abs(ec) > 2.2 ? u - Math.sign(ec) * .5 : us + ec * (1 - Math.exp(-dt * 5.2))
    const un = us, v = lire(un), uo = ancien(un), marge = [.02, .02, .02, .02, .02, .02, 1.02, .25, .35]
    gA.visible = un > 3.86 && un < 5.14; gK.visible = un > 7.86 && un < 9.1; if (gA.visible) gA.anime(un - 4, t); if (gK.visible) gK.anime(un - 8, t)
    lieux.forEach((l, i) => { l.visible = !(un > 4.2 && un < 4.88 || un > 8.12 && un < 8.86 && i !== 6 || i === 4 && un < 4.86) && uo > i - Math.max(.32, marge[i]) && uo < i + 1.12 }); sol.visible = uo < 6.5
    if (portrait && un > 4 && un < 5) v.pos.z -= 1; if (portrait && un > 8 && un < 9) v.pos.z += 4 * doux(8, 8.1, un) * (1 - doux(8.9, 9, un)); if (portrait && un > 3 && un < 4) v.pos.z += .5 * doux(3, 3.1, un)
    if (portrait) { // ecran etroit : on recentre le sujet au lieu de le laisser sortir du cadre
      const f = doux(5.88, 6.03, uo) * (1 - doux(6.97, 7, uo)), d = doux(5, 5.12, uo) * (1 - doux(5.8, 5.95, uo)); v.pos.x *= mel(1, 2.1, f) * mel(1, .55, d); v.cible.x = mel(v.cible.x, v.cible.x * 1.61, f) - 1.2 * d; v.pos.y += 3 * d }
    if (uo > 7.5) r8.g.position.set(portrait ? -1.5 : -3.3, r8.g.position.y, portrait ? -313.2 : -315.6)
    cam.position.copy(v.pos); if (!calme) { cam.position.x += souris.x * .35 + Math.sin(t * .4) * .05; cam.position.y += -souris.y * .2 + Math.sin(t * .53) * .04 }
    cam.lookAt(v.cible); const dx = portrait ? 0 : v.dx, dy = portrait ? (un > 9 && un < 10.03 ? .03 : H < 740 ? .215 : .17) : 0; cam.setViewOffset(W, H, -dx * W, dy * H, W, H)
    // lumieres
    let i = 0; while (i < L.length - 2 && un > L[i + 1][0]) i++; const a = L[i], b = L[i + 1], k = doux(a[0], b[0], un), li = borne((un - a[0]) / (b[0] - a[0]))
    lA.position.lerpVectors(a[1], b[1], li); lA.color.copy(c1.set(a[2])).lerp(c2.set(b[2]), k); lA.intensity = mel(a[3], b[3], k); lB.position.lerpVectors(a[4], b[4], li); lB.color.copy(c1.set(a[5])).lerp(c2.set(b[5]), k); lB.intensity = mel(a[6], b[6], k)
    if (uo < 1) lA.intensity *= mel(.15, 1, p0.o || 0); if (uo > 5.7 && uo < 7) lA.intensity *= mel(.35, 1, allume); cle.intensity = mel(a[7], b[7], k)
    cle.target.position.copy(v.cible); cle.position.copy(v.cible).add(vis.set(-7, 14, 11))
    const rx = borne(souris.x * .75, -.8, .8), ry = borne(souris.y * .38, -.35, .35)
    if (lieux[3].visible) r3.vit(t, dt, rx + (uo - 3.55) * -.25, ry); if (lieux[8].visible) r8.vit(t, dt, rx * .6, ry, doux(8.1, 8.35, uo))
    for (const f of anim) f(uo, t, dt)
    rendu.info.reset(); compo ? compo.render() : rendu.render(scene, cam)
    return un
  }
  // chaque lieu est dessine une fois, cache, avant l'ouverture : aucun a-coup au premier passage
  const pret = (async () => {
    const pause = () => new Promise(ok => setTimeout(ok)); await Promise.race([Promise.all(images), new Promise(ok => setTimeout(ok, 6000))])
    for (const u of [.2, 1.2, 2.4, 3.4, 4.8, 5.3, 6.2, 6.7, 7.1, 7.5, 7.9, 8.7, 9.2, 9.95, 10.5]) { us = u; image_(u, 0); await pause() }
    us = null; t = 0; ouverture = calme ? 1 : 0; allume = 0 })()
  // qualite qui s'adapte a la machine : on baisse la finesse avant de perdre la fluidite
  function mesurer(ms) { if (++img < 40) return; lent = lent * .95 + ms * .05; if (lent > 27 && img > 90) { img = 40; lent = 16; if (plafond > 1.05) { plafond = Math.max(1, plafond - .35); taille() } else if (compo) { compo.dispose(); compo = null; rendu.shadowMap.enabled = false; cle.castShadow = false; taille() } } }
  const rayon = new THREE.Raycaster(), pt2 = new THREE.Vector2()
  return { image: image_, mesurer, pret, souris, etat: () => ({ us, appels: rendu.info.render.calls, triangles: rendu.info.render.triangles, ratio, bloom: !!compo, allume }),
    touche(x, y) { if (!lieux[3].visible && !lieux[8].visible) return -1; pt2.set(x / W * 2 - 1, 1 - y / H * 2); rayon.setFromCamera(pt2, cam)
      for (const r of [r3, r8]) if (r.g.parent.visible && rayon.intersectObject(r.g, true).length) r.saute()
      return lieux[3].visible ? equipe.findIndex(o => rayon.intersectObject(o.g, true).length) : -1 }, aller(u) { us = u } }
}

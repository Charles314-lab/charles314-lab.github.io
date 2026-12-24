import './style.css'
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const racine = document.documentElement, sections = $$('main>section'), pans = sections.map(s => $('.panneau', s)), liens = $$('.chapitres a')
const calme = matchMedia('(prefers-reduced-motion:reduce)').matches
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), doux = (a, b, x) => { x = borne((x - a) / (b - a)); return x * x * (3 - 2 * x) }

// titres decoupes en lettres ; le lecteur d'ecran lit le mot entier
for (const h of $$('h1 .mot, .titre:not(.petit)')) {
  const mots = h.textContent.replace(/\u00ad/g, '').split(' '), casse = h.innerHTML.includes('\u00ad') || h.innerHTML.includes('&shy;'); let i = h.classList.contains('mot') ? $$('h1 .mot').indexOf(h) * 5 : 0
  const lu = document.createElement('span'); lu.className = 'lu'; lu.textContent = mots.join(' '); h.textContent = ''
  const vu = document.createElement('span'); vu.setAttribute('aria-hidden', 'true')
  mots.forEach((m, k) => { const parts = casse && m.length > 10 ? [m.slice(0, 6) + '-', m.slice(6)] : [m]; parts.forEach((p, n) => { const w = document.createElement('span'); w.className = 'm'; for (const c of p) { const l = document.createElement('span'); l.className = 'l'; l.style.setProperty('--i', i++); l.textContent = c; w.append(l) } vu.append(w); if (n < parts.length - 1) vu.append(document.createElement('br')) }); if (k < mots.length - 1) vu.append(' ') })
  h.append(lu, vu)
}

let monde = null, simple = false, haut = [], tour = 0, avant = 0
const mode = $('#mode'), moi = $('#moi'), eclat = $('#eclat')
function mesures() { const vh = innerHeight; if (!simple) sections.forEach(s => { s.style.height = s.dataset.h * (innerWidth < 821 ? .92 : 1) + 'svh' }); haut = sections.map(s => ({ y: s.offsetTop, h: s.offsetHeight })); const d = haut.at(-1); d.h = Math.max(1, d.h - vh) }
function avance() { const y = scrollY; let i = haut.length - 1; while (i > 0 && y < haut[i].y) i--; return Math.min(sections.length, i + borne((y - haut[i].y) / haut[i].h)) }
const aller = (i, t, net) => { const s = haut[i]; scrollTo({ top: s.y + s.h * t + 1, behavior: calme || net ? 'instant' : 'smooth' }) }
const arret = i => [0, .42, .45, .24, .2, .3, .35, .0625, .5, .1, .6][i]

function habiller(u) {
  const n = Math.min(10, Math.floor(u))
  pans.forEach((p, i) => { const l = u - i; let o = i === 0 ? 1 - doux(.2, .46, l) : i === 10 ? doux(.08, .3, l) : doux(.08, .17, l) * (1 - (i === 3 || i === 4 ? doux(.87, .95, l) : doux(.76, .86, l))); if (i === 7 || i === 9) o = doux(0, .03, l) * (1 - doux(.965, .995, l)); p.style.setProperty('--o', o.toFixed(3)); p.classList.toggle('actif', o > .35) })
  racine.classList.toggle('entre', u > .6)
  // on franchit la porte : la lumiere remplit l'ecran, puis se retire
  eclat.style.opacity = (doux(.76, .93, u) * (1 - doux(.95, 1.09, u))).toFixed(3)
  liens.forEach((a, i) => { const ici = i === n; a.classList.toggle('ici', ici); ici ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current') })
  if (u < 1) for (const [k, v] of [['--po', 1 - doux(.16, .34, u)], ['--ps', 1 + u * 1.3], ['--px', `calc(${(monde.souris.x * -14).toFixed(1)}px - ${(u * 46).toFixed(2)}vw)`], ['--py', (monde.souris.y * -6 + u * 90).toFixed(1) + 'px']]) moi.style.setProperty(k, v)
  const pas = (i, sel) => { const k = Math.min(5, Math.max(0, Math.floor((u - i - .1) / .125))); $$(sel).forEach((l, n) => { l.classList.toggle('la', n === k); l.classList.toggle('fait', n < k) }) }
  if (n === 3) pas(3, '.agents li'); if (n === 4) pas(4, '.etapes li')
  $$('.lames li').forEach((l, i) => l.classList.toggle('vu', u - 8 > .14 + i * .07))
  $$('.couches li').forEach((l, i) => l.classList.toggle('vu', u - 2 > .2 + i * .14))
  pans[5].classList.toggle('anime', u - 5 > .46)
  for (const [i, N] of [[7, 9], [9, 5]]) { const k = i === 9 ? (u - 9 - .02) / .86 * N - .5 : (u - 7) * N - .5; $$('article', pans[i]).forEach((a, j) => { const d = k - j, v = 1 - doux(.3, .52, Math.abs(d)); a.style.setProperty('--a', v.toFixed(3)); a.style.setProperty('--y', (-d * 90).toFixed(1) + 'px'); a.classList.toggle('la', v > .5) }) }
}
function boucle(ms) {
  if (simple || !monde) { tour = 0; return } tour = requestAnimationFrame(boucle); if (document.hidden) { avant = ms; return }
  const dt = (ms - avant) || 16; avant = ms; habiller(monde.image(avance(), dt / 1000)); monde.mesurer(dt)
}
function choisir(v, retenir) { const u = haut.length && !simple ? avance() : 0; simple = v; racine.classList.toggle('simple', v); mode.setAttribute('aria-pressed', v); mode.textContent = v ? 'Version immersive' : 'Version simple'; sections.forEach(s => { s.style.height = '' }); mesures()
  if (retenir) scrollTo({ top: v ? sections[Math.min(10, Math.floor(u))].offsetTop - 60 : 0 }); if (!v) demarrer() }
async function demarrer() {
  if (!monde) { try { const [{ creerMonde }] = await Promise.all([import('./monde.js'), Promise.race([document.fonts.load('800 120px "Bricolage Grotesque Variable"', 'Éé'), new Promise(ok => setTimeout(ok, 3000))])]); monde = creerMonde($('#monde'), { calme }); await monde.pret } catch (e) { console.warn('3D indisponible, version simple affichée', e); monde = null; choisir(true); mode.hidden = true; return } }
  racine.classList.add('pret'); versAncre(); if (!tour) { avant = performance.now(); tour = requestAnimationFrame(boucle) }
}

mode.addEventListener('click', () => choisir(!simple, true))
addEventListener('resize', mesures); document.fonts?.ready.then(mesures)
addEventListener('pointermove', e => { if (monde) { monde.souris.x = e.clientX / innerWidth * 2 - 1; monde.souris.y = e.clientY / innerHeight * 2 - 1 } }, { passive: true })
addEventListener('click', e => { if (simple || !monde || e.target.closest('a,button,summary,details,dialog')) return; const k = monde.touche(e.clientX, e.clientY); if (k >= 0) aller(3, .1625 + k * .125) })
for (const [i, sel] of [[3, '.agents button'], [4, '.etapes button']]) $$(sel).forEach((b, k) => b.addEventListener('click', () => { if (!simple) aller(i, .1625 + k * .125) }))
function versAncre() { if (simple) return; const i = sections.findIndex(s => '#' + s.id === location.hash); if (i >= 0) requestAnimationFrame(() => aller(i, arret(i), true)) }
addEventListener('hashchange', versAncre)
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || simple) return; const i = sections.findIndex(s => '#' + s.id === a.getAttribute('href')); if (i < 0) return; e.preventDefault(); aller(i, arret(i)); if (a.classList.contains('evite') || a.classList.contains('petit-bouton')) $('a,button', pans[i])?.focus({ preventScroll: true }) })
$('#legal-ouvre').addEventListener('click', () => $('#legal').showModal())
// au clavier, la scene suit l'element atteint
document.addEventListener('focusin', e => { if (simple || !e.target.matches(':focus-visible')) return; const s = e.target.closest('main>section'); if (!s) return; const i = sections.indexOf(s), a = e.target.closest('article'); let t = arret(i); const li = e.target.closest('.agents li,.etapes li'); if (li) t = .1625 + [...li.parentNode.children].indexOf(li) * .125; if (a) { const l = $$('article', s), j = l.indexOf(a); t = (j + .5) / l.length } if (Math.abs(avance() - i - t) > .06) aller(i, t, true) })

let gl = false; try { gl = !!document.createElement('canvas').getContext('webgl2') } catch { /* pas de 3D */ }
mesures(); $$('.agents li:first-child,.etapes li:first-child').forEach(l => l.classList.add('la')); pans[0].style.setProperty('--o', 1)
requestAnimationFrame(() => requestAnimationFrame(() => pans[0].classList.add('actif')))
if (!gl || navigator.connection?.saveData) { choisir(true); if (!gl) mode.hidden = true } else demarrer()
if (import.meta.env.DEV) window.__cv = { voir(u) { const i = Math.min(10, Math.floor(u)); scrollTo(0, haut[i].y + haut[i].h * (u - i)); monde.aller(u) }, etat: () => monde.etat(), avance }

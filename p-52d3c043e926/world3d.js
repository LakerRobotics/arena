// The hall: open space without walls, an endless row of fields along an aisle, the robot garage, doors to other years, glowing pads, and the people.
import { THREE, Puppet, robotPuppet, farField } from "./puppet.js"
import { YEARS, title } from "./years.js"
const sr = window.World.sceneRenderer, scene = sr.scene, coarse = matchMedia("(pointer: coarse)").matches
// Two groups. root: the field someone is at, always in the middle of the world, because Synthesis' physics is there; it lies along x, blue drivers at +x, red at -x.
// hall: everything else. In the aisle it stands still. At field k it moves, so that field k comes to the middle.
export const root = new THREE.Group(), hall = new THREE.Group(); scene.add(root, hall)
export const STEP = 19, AISLE = 19.5 // metres from one field to the next (towards -z), and where the aisle runs
export const LAND = { x: AISLE, z: 9.4, h: Math.PI }, ENTRY = { x: AISLE + 0.5, z: 0, h: -Math.PI / 2 } // where people arrive in the hall, and at a field
const Y0 = YEARS[window.lakerYear] // a page shows one year
export const SPOTS = Object.fromEntries(["blue", "red"].flatMap(a => [1, 2, 3].map(s => { const red = a === "red", side = red ? -Y0.blue : Y0.blue, i = red && !Y0.turned ? 3 - s : s - 1, k = red && Y0.turned ? -1 : 1, [x, z] = Y0.start[i]; return [a + s, { seat: a + s, alliance: a, station: s, side, x: side * x, z: k * z, yaw: ((Y0.facing === "home" ? side : -side) * Math.PI) / 2, eye: [side * Y0.eyes[0], Y0.eyes[1], k * Y0.stand[i]], label: `${a.toUpperCase()} ${s}` }] })))
// the human players stand behind the substation, which is at the far end from their own drivers
if (Y0.human) for (const a of ["blue", "red"]) SPOTS[a + "human"] = { seat: a + "human", alliance: a, human: true, ...(() => { const h = Y0.human, side = (a === "red" ? -Y0.blue : Y0.blue) * h.side, k = a === "red" && Y0.turned ? -1 : 1; return { side, x: side * h.x, z: k * h.z, eye: [side * h.eye[0], h.eye[1], k * h.z] } })(), label: a.toUpperCase() + " HUMAN PLAYER" }
export const TABLE = { x: 0, z: 5 } // the referees' table
export const COLORS = { blue: 0x1f6fe0, red: 0xe03434, manager: 0xf2b632, team: 0x7ee0cf, audience: 0x9b6bff }
const hex = c => "#" + c.toString(16).padStart(6, "0")
const mat = (color, more) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...more }), glow = (color, opacity = 0.8) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false })
const add = (geo, material, x, y, z, to = root) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); to.add(m); return m }

// ---------- signs ----------
export class Sign { // a canvas picture on a board (flat) or always facing the viewer (sprite)
    constructor(w, h, { px = 160, sprite = false } = {}) {
        this.c = document.createElement("canvas"); this.c.width = w * px; this.c.height = h * px; this.g = this.c.getContext("2d"); this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4
        if (sprite) { this.o = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.t, transparent: true, depthWrite: false })); this.o.scale.set(w, h, 1); this.o.renderOrder = 5 }
        else this.o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.t, transparent: true }))
    }
    draw(key, f) { if (this.key === key) return; this.key = key; this.g.clearRect(0, 0, this.c.width, this.c.height); f(this.g, this.c.width, this.c.height); this.t.needsUpdate = true }
    dispose() { this.o.removeFromParent(); this.t.dispose(); this.o.material.dispose(); if (this.o.isMesh) this.o.geometry.dispose() }
}
export const FONT = "system-ui, 'Segoe UI', sans-serif"
const round = (g, x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill() }
export function line(g, text, x, y, size, { color = "#fff", weight = 700, align = "center", max } = {}) { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = "middle"; if (max && g.measureText(text).width > max) { g.font = `${weight} ${(size * max) / g.measureText(text).width}px ${FONT}` } g.fillText(text, x, y) }
const plate = (a, b, color) => (g, W, H) => { round(g, 0, 0, W, H, H * 0.14, color); line(g, a, W / 2, b ? H * 0.37 : H / 2, H * (b ? 0.44 : 0.55), { max: W * 0.92 }); if (b) line(g, b, W / 2, H * 0.77, H * 0.25, { weight: 600, color: "#eef4f9", max: W * 0.92 }) }
const board = (w, h, x, y, z, turn, to, px = 110) => { const s = new Sign(w, h, { px }); s.o.position.set(x, y, z); s.o.rotation.y = turn; to.add(s.o); return s }

// ---------- glowing pads ----------
const disc = (color, r, to) => { const g = new THREE.Group(), a = add(new THREE.CircleGeometry(r, 40), glow(color, 0.28), 0, 0, 0, g), b = add(new THREE.RingGeometry(r * 0.84, r, 40), glow(color, 0.95), 0, 0.005, 0, g), c = add(new THREE.CylinderGeometry(r, r, 1.5, 40, 1, true), glow(color, 0.13), 0, 0.75, 0, g); a.rotation.x = b.rotation.x = -Math.PI / 2; g.beam = c; to.add(g); return g }
export class Spot {
    constructor(x, z, r, color, text, sub = "", to = root) { this.x = x; this.z = z; this.r = r; this.g = disc(color, r, to); this.g.position.set(x, 0.035, z); this.color = hex(color); this.sign = new Sign(1.9, 0.62, { sprite: true, px: 120 }); this.sign.o.position.set(x, 1.95, z); to.add(this.sign.o); this.say(text, sub); this.on = true }
    say(text, sub = "") { this.sign.draw(text + "|" + sub, (g, W, H) => { round(g, 0, 0, W, H, 18, this.color + "e0"); line(g, text, W / 2, sub ? H * 0.36 : H / 2, H * (sub ? 0.42 : 0.52), { max: W * 0.92 }); if (sub) line(g, sub, W / 2, H * 0.76, H * 0.24, { weight: 500, max: W * 0.92 }) }) }
    set on(v) { this._on = v; this.g.visible = this.sign.o.visible = v } get on() { return this._on }
    inside(x, z) { return this._on && Math.hypot(x - this.x, z - this.z) < this.r }
    pulse(t) { if (this._on) this.g.beam.material.opacity = 0.11 + 0.07 * Math.sin(t * 3) }
    dispose() { this.g.removeFromParent(); this.sign.dispose() }
}

// ---------- open space ----------
const SKY = 0x1b3358, ground = new THREE.Group(); scene.add(ground)
{
    for (const o of scene.children) if (o.isMesh && ((o.geometry.type === "BoxGeometry" && o.geometry.parameters.width === 15) || o.geometry.type === "SphereGeometry")) o.visible = false // Synthesis' own floor with the Autodesk logo, and its sky
    scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 45, 215); const day = new THREE.HemisphereLight(0xcfe0ff, 0x3a4a63, 1.1); scene.add(day)
    const floor = add(new THREE.PlaneGeometry(900, 900), new THREE.MeshLambertMaterial({ color: 0x2c4468 }), 0, -0.06, 0, ground); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true
    const grid = new THREE.GridHelper(900, 225, 0x8fc2ff, 0x8fc2ff); grid.material.transparent = true; grid.material.opacity = 0.13; grid.material.depthWrite = false; grid.position.y = -0.045; ground.add(grid)
    const strip = (w, x, c, o) => { const m = add(new THREE.PlaneGeometry(w, 900), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false }), x, -0.04, 0, ground); m.rotation.x = -Math.PI / 2; m.renderOrder = 1 }
    strip(6.5, AISLE, 0x7fc0ff, 0.12); for (const s of [-1, 1]) strip(0.1, AISLE + s * 3.25, 0xa8dcff, 0.8)
}

// ---------- the endless row of fields ----------
/** Several boxes as one shape, each with its colour: the frame, the lamps and the stands around a field. */
function shape(boxes) {
    const pos = [], nor = [], col = [], idx = [], c = new THREE.Color()
    for (const [w, h, d, x, y, z, color] of boxes) { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), first = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); c.setHex(color); for (let i = 0; i < 24; i++) col.push(c.r, c.g, c.b); idx.push(...Array.from(g.index.array, i => i + first)) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g
}
const POST = [11.9, 5.35], ROWS = [0, 1, 2, 3], BENCH = k => [5.95 + k * 0.85, 0.42 + k * 0.42] // a stand: its distance from the middle, and the height of the seat
const frame = [], dark = 0x55616e
for (const x of [-POST[0], POST[0]]) { for (const z of [-POST[1], POST[1]]) frame.push([0.28, 7, 0.28, x, 3.5, z, dark]); frame.push([0.28, 0.28, 10.9, x, 7, 0, dark]) }
for (const z of [-POST[1], POST[1]]) { frame.push([24, 0.28, 0.28, 0, 7, z, dark]); for (let x = -9; x <= 9; x += 3) frame.push([0.34, 0.16, 0.34, x, 6.8, z, 0xfff6dc]) }
const STAND = { [-1]: ROWS, 1: [2, 3] }, rowAt = (s, k) => [BENCH(k)[0], BENCH(s > 0 ? k - 2 : k)[1]] // on the side of the referees' table the first two rows are missing, so both sides take the same space
for (const s of [-1, 1]) for (const k of STAND[s]) { const [z, y] = rowAt(s, k); frame.push([10, y, 0.85, 0, y / 2 - 0.02, s * z, 0x2c3a50], [9.8, 0.07, 0.42, 0, y + 0.03, s * z, 0x3d6db4]) }
// the referees' table along the field, as at a real event: a cloth to the floor, chairs, two screens. The game manager sits in the middle.
frame.push([7.6, 0.74, 0.62, TABLE.x, 0.37, TABLE.z, 0x17304a], [7.8, 0.05, 0.78, TABLE.x, 0.765, TABLE.z, 0xdfe6ee]); for (const x of [-2.9, -1.45, 0, 1.45, 2.9]) frame.push([0.46, 0.06, 0.46, TABLE.x + x, 0.46, TABLE.z + 0.8, 0x2b3643], [0.46, 0.5, 0.06, TABLE.x + x, 0.75, TABLE.z + 1.04, 0x2b3643], [0.06, 0.44, 0.06, TABLE.x + x, 0.22, TABLE.z + 0.8, 0x2b3643])
for (const x of [-1.9, 1.9]) frame.push([0.5, 0.32, 0.03, TABLE.x + x, 0.97, TABLE.z - 0.12, 0x0b1118], [0.5, 0.03, 0.34, TABLE.x + x, 0.81, TABLE.z + 0.06, 0x2b3643])
frame.push([0.25, 2.7, 7.6, -POST[0] + 0.1, 5.35, 0, 0x0b1118])
const lamp = []; for (const s of [-1, 1]) for (let x = -9; x <= 9; x += 6) lamp.push([x, s])
const BAYS = coarse ? 7 : 13, AHEAD = coarse ? 4 : 10, one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(1e-4, 1e-4, 1e-4), flat = new THREE.Quaternion(), M4 = new THREE.Matrix4(), V3 = new THREE.Vector3()
const many = (geo, material, n = BAYS) => { const m = new THREE.InstancedMesh(geo, material, n); m.frustumCulled = false; hall.add(m); return m }
const frames = many(shape(frame), new THREE.MeshLambertMaterial({ vertexColors: true })), beams = many(new THREE.ConeGeometry(1.7, 6.8, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.045, depthWrite: false, side: THREE.DoubleSide }), BAYS * lamp.length)
const bodies = many(new THREE.CapsuleGeometry(0.2, 0.6, 3, 10), new THREE.MeshLambertMaterial(), 160), heads = many(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshLambertMaterial({ color: 0xe0ac69 }), 160)
const NEAR = Y0.blue > 0 ? "blue" : "red" // whose drivers stand next to the aisle
const names = (() => { const s = new Sign(6.1, 0.55, { px: 90 }); s.draw("x", (g, W, H) => [1, 2, 3].map(n => SPOTS[NEAR + n]).sort((p, q) => q.eye[2] - p.eye[2]).forEach((p, j) => { const i = j + 1; round(g, W * (i - 0.97) / 3, 0, W * 0.94 / 3, H, 10, NEAR === "blue" ? "#1a58b8" : "#b3282d"); line(g, p.label, W * (i - 0.5) / 3, H / 2, H * 0.68) })); return many(s.o.geometry.clone().rotateY(Math.PI / 2).translate(9.1, 0.62, SPOTS[NEAR + 2].eye[2]), new THREE.MeshBasicMaterial({ map: s.t, transparent: true })) })() // on the back of the blue drivers' wall
let far = null, farYear = null
// Top scores: a placard beside the lane in front of every field, turned toward people who drive up, and a big board over the lane, straight ahead on arrival.
const PLACARD = [4.9, 2.76, POST[0] + 1.3, 2.35, 7.6], drawTop = { f: null } // width, height, x, y, z from the middle of its field
export const setTop = f => { drawTop.f = f }
const placardFrame = (w, h, y, legs) => new THREE.Mesh(shape([[w + 0.16, h + 0.16, 0.08, 0, y, -0.06, 0x1b2533], ...legs.map(x => [0.14, y, 0.14, x, y / 2, -0.12, 0x55616e])]), new THREE.MeshLambertMaterial({ vertexColors: true }))
class Bay { // one place in the row; it is given another number when the visitor moves on
    constructor(i) {
        this.i = i; this.g = new THREE.Group(); hall.add(this.g); this.slot = null
        this.over = board(8.4, 1.75, POST[0] + 0.2, 8.1, 0, Math.PI / 2, this.g); this.side = board(4.2, 1.5, POST[0] + 0.7, 6.1, POST[1] + 0.2, 0.3, this.g, 90)
        this.screen = board(7.2, 2.4, -POST[0] + 0.25, 5.35, 0, Math.PI / 2, this.g); this.back = board(6, 2, POST[0] - 0.2, 8.05, 0, -Math.PI / 2, this.g, 90)
        const p = (this.placard = new THREE.Group()), [w, h, x, y, z] = PLACARD; p.position.set(x, 0, z); p.rotation.y = 0.28; this.g.add(p); p.add(placardFrame(w, h, y, [-w * 0.42, w * 0.42])); this.top = board(w, h, 0, y, 0, 0, p, coarse ? 120 : 170); this.top.o.userData.top = true
        this.pad = new Spot(0, 0, 1.15, 0x19c6a8, "JOIN GAME", "", hall); this.pad.sign.o.scale.set(2.5, 0.82, 1)
    }
    put(slot) { this.slot = slot; const z = -slot * STEP; this.g.position.z = z; Object.assign(this.pad, { x: POST[0] + 2.6, z, slot }); this.pad.g.position.set(this.pad.x, 0.03, z); this.pad.sign.o.position.set(this.pad.x, 2.15, z) }
}
const bays = Array.from({ length: BAYS }, (_, i) => new Bay(i))
const arch = new THREE.Group(); arch.position.set(AISLE, 0, -5.5); hall.add(arch); { arch.add(placardFrame(9.6, 3.9, 5.9, [-4.7, 4.7])) }
const bigTop = board(9.6, 3.9, 0, 5.9, 0, 0, arch, coarse ? 100 : 150); bigTop.o.userData.top = true
export const topPad = new Spot(AISLE + 4.6, -2.6, 0.95, 0xf2b632, "TOP SCORES", "see the whole list", hall); topPad.top = true
const ray = new THREE.Raycaster(), rayAt = new THREE.Vector2()
/** Did a click or tap at this place of the picture hit a placard? */
export const hitsTop = (x, y, camera) => { if (at !== null) return false; ray.setFromCamera(rayAt.set(x, y), camera); return ray.intersectObjects([bigTop.o, ...bays.filter(b => b.placard.visible).map(b => b.top.o)], false)[0]?.distance < 45 }
/** For tests: the text key of the placard at this place in the row. */
export const placardAt = slot => { const b = bays.find(b => b.slot === slot); return b?.placard.visible ? b.top.key : null }
/** Big screen of a field: clock and score. */
export function drawScreen({ title, clock, red, blue, small = "" }, signs = null) {
    for (const s of signs ?? (at === null ? [] : bays.filter(b => b.slot === at).flatMap(b => [b.screen, b.back]))) s.draw([title, clock, red, blue, small].join("|"), (g, W, H) => { round(g, 0, 0, W, H, 18, "#0b1220"); line(g, title, W / 2, H * 0.16, H * 0.16, { color: "#cfe0ee", max: W * 0.95 }); round(g, W * 0.02, H * 0.31, W * 0.3, H * 0.62, 20, "#b3282d"); round(g, W * 0.68, H * 0.31, W * 0.3, H * 0.62, 20, "#1a58b8"); line(g, String(red ?? "–"), W * 0.17, H * 0.63, H * 0.4, { max: W * 0.27 }); line(g, String(blue ?? "–"), W * 0.83, H * 0.63, H * 0.4, { max: W * 0.27 }); line(g, clock, W / 2, H * (small ? 0.54 : 0.63), H * 0.27, { max: W * 0.33 }); if (small) line(g, small, W / 2, H * 0.82, H * 0.11, { weight: 600, color: "#9fb4c8", max: W * 0.33 }) })
}
export let nextFree = 0 // the first field nobody uses; the ones after it are not open yet
export let at = null, near = 0 // at: the field someone is at, or null in the aisle. near: the field next to them
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`
let rowKey = ""
/** Draw the row as it is now. list: the fields in use, from the server. past: finished games of this year, oldest first; they stand behind the arrival place. */
export function row(z, { year, list, past, full, times, now, inside = null, real }) {
    at = inside; near = inside ?? Math.max(-past.length, Math.round(-z / STEP)); hall.position.z = inside === null ? 0 : inside * STEP; ground.position.z = Math.round((inside === null ? z : 0) / 4) * 4
    if (real) { real.group.position.z = (inside === null ? -near : 0) * STEP; real.group.updateMatrixWorld(); }
    if (farYear !== year) { farYear = year; if (far) { far.removeFromParent(); far.geometry.dispose(); far = null } rowKey = ""; farField(year).then(g => { if (farYear === year) { far = many(g, new THREE.MeshLambertMaterial({ color: 0x8c8c8c, vertexColors: true, flatShading: true, side: THREE.DoubleSide })); rowKey = "" } }, e => console.warn(e)) }
    nextFree = 0; while (list.some(f => f.slot === nextFree)) nextFree++
    const Y = title(year), used = new Map(list.map(f => [f.slot, f])), from = Math.max(-past.length, near - (BAYS - AHEAD - 1)), want = new Set(Array.from({ length: BAYS }, (_, i) => from + i)), free = bays.filter(b => !want.has(b.slot) || !want.delete(b.slot))
    for (const s of want) free.pop()?.put(s)
    arch.visible = inside === null; topPad.on = inside === null; if (arch.visible) drawTop.f?.(bigTop, null)
    for (const b of bays) {
        const s = b.slot, f = used.get(s), g = s < 0 ? past.at(s) : null, n = f?.drivers ?? 0; let state, color, pad, sub, c, scr
        if (g) { state = `GAME ${g.n}  ·  FINAL`; color = "#5b3a94"; c = 0x9b6bff; pad = "WATCH REPLAY"; sub = `red ${g.red}, blue ${g.blue}`; scr = { title: `${Y}  ·  GAME ${g.n}`, clock: "FINAL", red: g.red, blue: g.blue, small: g.stopped ? "stopped early" : new Date(g.at).toLocaleDateString() } }
        else if (f?.game) { const t = (now - f.game.startAt) / 1000, left = t < 0 ? times[0] : t < times[0] ? times[0] - t : Math.min(times[2], times[0] + times[1] + times[2] - t), over = f.phase === "result" || f.phase === "ending"; state = over ? `GAME ${f.game.n}  ·  FINAL` : `GAME ${f.game.n}  ·  LIVE`; color = "#b3282d"; c = 0xe03434; pad = "WATCH LIVE"; sub = `red ${f.game.red}, blue ${f.game.blue}`; scr = { title: `${Y}  ·  GAME ${f.game.n}`, clock: over ? "FINAL" : fmt(Math.ceil(Math.max(0, left))), red: f.game.red, blue: f.game.blue, small: over ? "" : t < 0 ? "starting" : "live now" } }
        else if (!f && s > nextFree) { state = `FIELD ${s + 1}  ·  NOT OPEN YET`; color = "#3a4654"; c = 0x5d6b7a; pad = "NOT OPEN YET"; sub = `field ${nextFree + 1} is next`; scr = { title: `${Y}  ·  FIELD ${s + 1}`, clock: "–", small: "not open yet" } }
        else { const busy = f && f.people; const need = 6 - n; state = busy ? "GAME FORMING" : `FIELD ${s + 1}  ·  OPEN`; color = busy ? "#0d8f7f" : "#2f5b8f"; c = busy ? 0x19c6a8 : 0x5fa8ff; pad = !busy && full ? "ALL FIELDS IN USE" : "JOIN GAME"; sub = busy ? (need ? `${need} more driver${need > 1 ? "s" : ""} needed` : "all 6 drivers are there") : full ? "join one that is forming" : "start a new game"; scr = { title: busy ? "GAME FORMING" : `${Y}  ·  FIELD ${s + 1}`, clock: `${n} / 6`, small: busy && need ? `${need} more needed` : "drivers" }; b.forming = busy } if (f?.game || g || !f) b.forming = false
        b.over.draw(Y + state + sub, b.forming ? plate(state, `${Y}  ·  field ${s + 1}  ·  ${sub}`, color) : plate(Y, `${state}  ·  ${sub}`, color)); b.side.draw(Y + state + sub, b.forming ? plate(state, sub, color) : plate(Y, state, color)); if (s !== at) drawScreen(scr, [b.screen]); b.back.o.visible = s === at
        if (b.c !== c) { b.c = c; b.pad.color = hex(c); b.pad.sign.key = null; b.pad.g.children.forEach(m => m.material.color.setHex(c)) } b.pad.say(pad, sub); b.placard.visible = at !== s && (g || !b.pad.closed) && !(s > nextFree && !f); if (b.placard.visible) drawTop.f?.(b.top, g?.n ?? null); b.pad.on = at === null; b.pad.game = g?.n ?? null; b.pad.closed = !g && !f && s > nextFree; b.pad.enter = g || b.pad.closed ? null : s
    }
    const key = [near, inside, !!far, bays.map(b => b.slot), list.map(f => [f.slot, f.seats, f.watching])].join("|"); if (key === rowKey) return; rowKey = key
    let k = 0, p = 0; const col = new THREE.Color()
    const human = (x, y, z, c) => { if (p >= 160) return; bodies.setMatrixAt(p, M4.makeTranslation(x, y, z)); bodies.setColorAt(p, col.setHex(c)); heads.setMatrixAt(p++, M4.makeTranslation(x, y + 0.68, z)) }
    bays.forEach((b, i) => {
        const z = -b.slot * STEP, f = used.get(b.slot); frames.setMatrixAt(i, M4.makeTranslation(0, 0, z)); names.setMatrixAt(i, M4); far?.setMatrixAt(i, M4.compose(V3.set(0, 0, z), flat, b.slot === near && real ? none : one))
        for (const [x, s] of lamp) beams.setMatrixAt(k++, M4.makeTranslation(x, 3.4, z + s * 4.2)); if (!f || b.slot === at) return
        for (const s of f.seats) if (SPOTS[s]) human(SPOTS[s].side * 10.6, 0.85, z + SPOTS[s].z, COLORS[SPOTS[s].alliance]); for (let w = 0; w < Math.min(f.watching, 40); w++) { const [x, y, sz] = benchSeat(w); human(x, y + 0.45, z + sz, SHIRT[w % SHIRT.length]) }
    }); bodies.count = heads.count = p; for (const m of [frames, names, beams, far, bodies, heads]) if (m) m.instanceMatrix.needsUpdate = true; if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true
}
const SHIRT = [0x23a07a, 0xf2b632, 0x7b52c7, 0xe07a34, 0x3f7fe0, 0xdfe6ee]
/** Place number w in the stands: x, height of the seat, z. */
export const benchSeat = w => { const s = w % 3 === 1 ? 1 : -1, k = s > 0 ? Math.floor(w / 3) % 16 : (w - Math.floor((w + 1) / 3)) % 32, [z, y] = rowAt(s, STAND[s][k >> 3]); return [((k % 8) - 3.5) * 1.15, y, s * z] } // two in the big stand, then one in the small one

// ---------- the pads in front of a field, once someone has gone in ----------
const ROW = [["audience", "AUDIENCE", "take a seat"], ["manager", "GAME MANAGER", "runs the match"], null, ["bluehuman", "BLUE HUMAN PLAYER", "gives out pieces"], ["blue1", "BLUE 1"], ["blue2", "BLUE 2"], ["blue3", "BLUE 3"], null, ["red1", "RED 1"], ["red2", "RED 2"], ["red3", "RED 3"], ["redhuman", "RED HUMAN PLAYER", "gives out pieces"]]
export const spots = {}; { let d = -9.6; for (const s of ROW) { if (s && /human/.test(s[0]) && !Y0.human) continue; if (!s) { d += 0.7; continue } spots[s[0]] = new Spot(POST[0] + 1.6 + d * d * 0.02, -d, 0.72, COLORS[s[0]] ?? COLORS[SPOTS[s[0]].alliance], s[1], s[2] ?? "drive"); spots[s[0]].sign.o.scale.set(1.72, 0.56, 1); d += 1.85 } }
export const exit = new Spot(AISLE + 5, 0, 0.95, 0x9fb4c8, "EXIT FIELD", "back to the other games"); exit.leave = true
for (const s of [...Object.values(spots), exit]) s.on = false

// ---------- right of the aisle: the robot garage, then the doors to the other years ----------
const wall = new THREE.Group(); wall.position.set(AISLE + 16, 0, -15); wall.rotation.y = -0.8; hall.add(wall); wall.updateMatrixWorld(true)
const local = (x, z) => V3.set(x, 0, z).applyMatrix4(wall.matrix).toArray(); wall.updateMatrix()
const GX = -9.4, GW = 9.6, GD = 8.4 // the garage: middle, width, depth
{
    const w = 0x1b2533, back = 0x35535e, m = add(shape([
        [2, 5.2, 0.5, GX - GW / 2 + 0.6, 2.6, 0, w], [2, 5.2, 0.5, GX + GW / 2 - 0.6, 2.6, 0, w], [GW + 0.8, 1.5, 0.6, GX, 5.4, 0, w], ...[0, 1, 2, 3].map(i => [GW - 2.8, 0.2, 0.12, GX, 4.55 - i * 0.24, 0.1, 0x9aa7b4]),
        [GW, 5, 0.2, GX, 2.5, -GD, back], [0.2, 5, GD, GX - GW / 2, 2.5, -GD / 2, back], [0.2, 5, GD, GX + GW / 2, 2.5, -GD / 2, back], [GW, 0.2, GD, GX, 5, -GD / 2, 0x22323a], [GW - 0.4, 0.1, GD, GX, -0.04, -GD / 2, 0x2c7d72],
    ]), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a2a30 }), 0, 0, 0, wall); m.castShadow = false
    const light = new THREE.MeshBasicMaterial({ color: 0x5ff0d8, fog: false }); for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.12, 4.2, 0.16), light, GX + s * (GW / 2 - 1.45), 2.1, 0.3, wall); add(new THREE.BoxGeometry(GW - 2.8, 0.12, 0.16), light, GX, 4.2, 0.3, wall)
    board(7, 1.3, GX, 5.45, 0.34, 0, wall).draw("x", plate("ROBOT GARAGE", "drive in: pick a robot or bring your own", "#0d8f7f"))
    const c = board(7, 0.8, GX, 6.75, 0.34, 0, wall); c.draw("x", (g, W, H) => { round(g, 0, 0, W, H, 20, "#101a24"); line(g, "Robot physics: Synthesis, open source by Autodesk. Unofficial, not endorsed.", W / 2, H / 2, H * 0.3, { weight: 500, color: "#c9d6e2", max: W * 0.94 }) })
}
let doors = []
/** The doors to the other years; closed ones say so. */
export function portals(year, open) {
    for (const d of doors) { d.g.removeFromParent(); d.sign.dispose(); d.spot?.dispose(); d.map.dispose() }
    doors = Object.keys(YEARS).map(Number).filter(y => y !== year).sort((a, b) => b - a).map((y, i) => {
        const Y = YEARS[y], ok = open.includes(y), x = -1.6 + i * 4.8, g = new THREE.Group(); g.position.x = x; wall.add(g); const w = 0x1b2533
        add(shape([[0.7, 5.2, 0.6, -1.9, 2.6, 0, w], [0.7, 5.2, 0.6, 1.9, 2.6, 0, w], [4.5, 1.2, 0.6, 0, 5.3, 0, w], [3.2, 0.7, 0.5, 0, 4.4, 0, w]]), new THREE.MeshLambertMaterial({ vertexColors: true }), 0, 0, 0, g)
        const light = new THREE.MeshBasicMaterial({ color: ok ? Y.color : 0x55616e, fog: false }); for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.14, 4, 0.2), light, s * 1.5, 2, 0.32, g); add(new THREE.BoxGeometry(3.1, 0.14, 0.2), light, 0, 4, 0.32, g)
        const cv = document.createElement("canvas"); cv.width = cv.height = 256; const q = cv.getContext("2d"), l = q.createRadialGradient(128, 128, 5, 128, 128, 165); l.addColorStop(0, ok ? "#ffffff" : "#4a5a6e"); l.addColorStop(0.25, ok ? hex(Y.color) : "#26364a"); l.addColorStop(1, "#0a0f1a"); q.fillStyle = l; q.fillRect(0, 0, 256, 256); q.strokeStyle = ok ? "#ffffff66" : "#ffffff18"; q.lineWidth = 3
        for (let k = 0; k < 7; k++) { q.beginPath(); for (let a = 0; a < 6.3; a += 0.1) { const R = 20 + k * 17 + Math.sin(a * 5 + k) * 5; q[a ? "lineTo" : "moveTo"](128 + Math.cos(a) * R, 128 + Math.sin(a) * R) } q.stroke() }
        const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.center.set(0.5, 0.5); add(new THREE.PlaneGeometry(3, 4), new THREE.MeshBasicMaterial({ map, fog: false }), 0, 2, 0.1, g)
        const sign = board(4.3, 1.3, 0, 5.35, 0.36, 0, g); sign.draw("x", plate(`${y} ${Y.name}`, ok ? "drive through to play" : "coming soon", ok ? Y.dark : "#3a4757"))
        let spot = null; if (ok) { const [sx, , sz] = local(x, 1.5); spot = new Spot(sx, sz, 1.15, Y.color, `${y} ${Y.name}`, "go to these games", hall); spot.year = y }
        return { g, sign, spot, map, ok }
    })
}

// ---------- robots to borrow, on stands in the garage, and a desk for your own ----------
export let pads = []; const stands = []; let shelfRun = 0
export async function shelf(loaners) {
    const run = ++shelfRun; for (const p of pads) p.dispose(); pads = []; for (const s of stands.splice(0)) { s.p?.dispose(); s.foot.removeFromParent() }
    const gap = Math.min(2.1, (GW - 1.6) / loaners.length)
    loaners.forEach(async ([label, id, sub], i) => {
        const lx = GX + (i - (loaners.length - 1) / 2) * gap, [x, , z] = local(lx, -GD + 1.5), [px, , pz] = local(lx, -GD + 3.6), pad = new Spot(px, pz, 0.72, 0x27b39b, label, sub, hall); pad.robot = id; pads.push(pad)
        const s = { foot: add(new THREE.CylinderGeometry(0.85, 0.95, 0.5, 28), mat(0x2d3f50), x, 0.25, z, hall), x, z, i }; stands.push(s)
        try { const p = await robotPuppet(id); if (run !== shelfRun) return p.dispose(); hall.add(p.group); s.p = p } catch (e) { console.warn("shelf", label, e) }
    })
    const [x, , z] = local(GX + 3.1, -2.2), own = new Spot(x, z, 0.95, 0xf28c28, "YOUR OWN ROBOT", "from ChatGPT or a file", hall); own.dialog = "robots"; pads.push(own)
}
/** Every pad that can be used in the aisle. */
export const allPads = () => [topPad, ...bays.map(b => b.pad), ...pads, ...doors.map(d => d.spot).filter(Boolean)]
// ---------- people ----------
const label = (name, team, alliance, thumb) => { const s = new Sign(1.7, 0.42, { sprite: true, px: 130 }); s.set = (name, team, alliance, thumb) => s.draw([name, team, alliance, thumb].join("|"), (g, W, H) => { round(g, 0, 0, W, H, 20, alliance === "red" ? "#a92424e6" : alliance === "blue" ? "#1a58b8e6" : alliance === "manager" ? "#9a6b00e6" : "#17324ae6"); line(g, (thumb ? "👍 " : "") + name + (team ? `  ${team}` : ""), W / 2, H / 2, H * 0.52, { max: W * 0.92 }) }); s.set(name, team, alliance, thumb); return s }
/** Someone else's robot (or your own) in the arena, with a name above it. */
export class Visitor {
    x = LAND.x; z = LAND.z; h = LAND.h; to = null
    constructor(mine) { this.mine = mine; this.tag = label("", "", "", false); root.add(this.tag.o) }
    async robot(id) {
        if (this.id === id) return; this.id = id
        try { const p = await robotPuppet(id); if (this.id !== id || this.gone) return p.dispose(); this.puppet?.dispose(); this.puppet = p.ghost(this.mine ? 0.8 : 0.45); root.add(p.group); this.place() } catch (e) { console.warn("robot", id, e); if (this.id === id) this.id = null }
    }
    place() { this.puppet?.stand(this.x, this.z, this.h); this.tag.o.position.set(this.x, (this.puppet?.size.y ?? 0.8) + 0.45, this.z) }
    follow(dt) { if (!this.to) return; const a = 1 - Math.exp(-dt * 9), far = Math.hypot(this.to[0] - this.x, this.to[1] - this.z) > 4; this.x += (this.to[0] - this.x) * (far ? 1 : a); this.z += (this.to[1] - this.z) * (far ? 1 : a); this.h += Math.atan2(Math.sin(this.to[2] - this.h), Math.cos(this.to[2] - this.h)) * (far ? 1 : a); this.place() }
    set visible(v) { if (this.puppet) this.puppet.group.visible = v; this.tag.o.visible = v }
    dispose() { this.gone = true; this.puppet?.dispose(); this.tag.dispose() }
}
/** The figure at a driver station: a person, in the alliance's colour, with a thumb up when ready. */
export class Figure {
    constructor(seat) {
        const s = SPOTS[seat], g = (this.g = new THREE.Group()), color = COLORS[s ? s.alliance : "manager"]
        this.alliance = s?.alliance ?? "manager"; add(new THREE.CapsuleGeometry(0.24, 0.62, 4, 12), mat(color), 0, 1.08, 0, g); add(new THREE.SphereGeometry(0.17, 16, 12), mat(0xe0ac69), 0, 1.78, 0, g)
        for (const x of [-0.12, 0.12]) add(new THREE.CapsuleGeometry(0.09, 0.55, 3, 8), mat(0x223044), x, 0.38, 0, g)
        this.arms = [-1, 1].map(k => { const a = new THREE.Group(); a.position.set(0.3 * k, 1.42, 0); add(new THREE.CapsuleGeometry(0.07, 0.42, 3, 8), mat(color), 0, -0.24, 0, a); g.add(a); return a })
        const hand = (this.thumb = new THREE.Group()); add(new THREE.SphereGeometry(0.1, 10, 8), mat(0xe0ac69), 0, 0, 0, hand); add(new THREE.CapsuleGeometry(0.035, 0.13, 3, 8), mat(0xe0ac69), 0, 0.14, 0, hand); hand.position.set(0, -0.55, 0); this.arms[1].add(hand)
        const [x, z, turn] = s ? [s.side * 10.6, s.z, (-s.side * Math.PI) / 2] : [TABLE.x, TABLE.z + 0.8, Math.PI], low = s ? 0 : -0.3; g.position.set(x, low, z); g.rotation.y = turn; root.add(g) // the game manager sits
        this.tag = label("", "", this.alliance, false); this.tag.o.position.set(x, 2.35 + low, z); root.add(this.tag.o)
    }
    show(p) { this.tag.set(p.name + (p.online ? "" : " (away)"), p.team, this.alliance, p.ready); this.arms[0].rotation.x = -1.1; this.arms[1].rotation.x = p.ready ? -2.4 : -1.1; this.thumb.rotation.x = p.ready ? 2.4 : 0; this.thumb.visible = p.ready }
    set visible(v) { this.g.visible = v; this.tag.o.visible = v }
    dispose() { this.g.removeFromParent(); this.tag.dispose() }
}
/** Someone in the audience, on a bench. */
export class Watcher {
    constructor(w) { const [x, y, z] = benchSeat(w), g = (this.g = new THREE.Group()); g.position.set(x, y, z); add(new THREE.CapsuleGeometry(0.2, 0.32, 4, 12), mat(SHIRT[w % SHIRT.length]), 0, 0.36, 0, g); add(new THREE.SphereGeometry(0.15, 16, 12), mat(0xe0ac69), 0, 0.85, 0, g); root.add(g); this.tag = label("", "", "", false); this.tag.o.position.set(x, y + 1.35, z); this.tag.o.scale.multiplyScalar(0.7); root.add(this.tag.o); this.alliance = "" }
    show(p) { this.tag.set(p.name, p.team, "", false) }
    set visible(v) { this.g.visible = v; this.tag.o.visible = v }
    dispose() { this.g.removeFromParent(); this.tag.dispose() }
}
export function animate(t) {
    if (at === null) for (const s of stands) s.p?.stand(s.x, s.z, t * 0.5 + s.i, 0.5); for (const d of doors) if (d.ok) d.map.rotation = t * 0.35
    for (const s of [...Object.values(spots), exit, ...allPads()]) s.pulse(t)
}

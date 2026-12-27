// What counts in 2024, 2025 and 2026. Synthesis' own scoring zones are left out of those fields, because they miss much of the game (coral on the reef, the
// hub that switches off, higher points in the first seconds). 2023 still uses Synthesis' zones. Only the host's computer runs this; the others get the score.
// Points as in FIRST's score tables. Not in here: climbing, the trap, ranking points, and human players throwing.
// Everything is a plain calculation on positions, so rules-test.mjs can check it without a browser.
const other = a => (a === "red" ? "blue" : "red"), cap = a => a[0].toUpperCase() + a.slice(1)

// ---------- where things are, in metres from the middle of the field ----------
const S26 = { blue: 1, red: -1 }, S25 = { blue: -1, red: 1 }, S24 = { blue: 1, red: -1 } // which end belongs to whom
export const HUB = { x: 3.65, half: 0.56, low: 0.2, top: 1.72, exit: 2.85, exitY: 0.8 }
export const REEF = { x: 4.285, r: 1.1 }
export const LEVELS = [[1.45, 4], [1.0, 3], [0.7, 2], [0.4, 1]] // height of the middle of the coral, level
/** Where Synthesis stands each field: the difference between the field file and the world. */
export const HOME = { 2023: [0, 0.108, -0.099], 2024: [0, 0, -0.305], 2025: [0, 0.038, 0], 2026: [0, -4.004, -4.098] }
/** Spare pieces outside the field, that the human players' stations give out. */
export const SPARES = {
    2024: ["blue", "red"].flatMap(a => Array.from({ length: 10 }, (_, i) => ({ type: "Note", at: [-S24[a] * (8.95 + (i % 4) * 0.42), 0.03, -2.4 - Math.floor(i / 4) * 0.42] }))),
    2025: ["blue", "red"].flatMap(a => Array.from({ length: 24 }, (_, i) => ({ type: "CORAL", at: [S25[a] * (9.2 + Math.floor(i / 12) * 0.42), 0.32, -2.2 + (i % 12) * 0.4] }))),
}
SPARES[2026] = ["blue", "red"].flatMap(a => Array.from({ length: 24 }, (_, i) => ({ type: "2026 Fuel", at: [S26[a] * (9.3 + Math.floor(i / 8) * 0.17), 0.08, S26[a] * -(2.7 + (i % 8) * 0.17)] }))) // 24 at each outpost, as in the real game
export const OUTPOST = { x: 7.75, z: -3.35 }
/** 2026: the human player sends five through the chute: into a robot of the alliance that waits there, or onto the floor. */
export function sendFuel(pieces, robots, alliance) {
    const s = S26[alliance], at = [s * OUTPOST.x, 0.5, s * OUTPOST.z], list = Object.entries(pieces).filter(([, q]) => !q.held && stashed(q.p) && q.p[0] * s > 0).slice(0, 5); if (!list.length) return { why: "There is no fuel left at this outpost.", move: [] }
    const r = robots.find(r => r.alliance === alliance && r.room && r.take && dist(r.p, at) < 1.4), c = r ? r.take : at; return { move: list.map(([id], i) => ({ id, to: [c[0] - s * (i % 2) * 0.1, Math.max(0.1, c[1]) + i * 0.17, c[2] + ((i % 3) - 1) * 0.1], v: r ? null : [-s * 1.2, 0, (i - 2) * 0.2] })), left: Object.values(pieces).filter(q => !q.held && stashed(q.p) && q.p[0] * s > 0).length - list.length }
}
/** Stations: a robot of that alliance that comes near and has room gets a piece. */
export const STATIONS = {
    2024: ["blue", "red"].map(a => ({ alliance: a, type: "Note", at: [-S24[a] * 7.4, 0.8, -3.45], reach: 1.25 })),
    2025: ["blue", "red"].flatMap(a => [-1, 1].map(s => ({ alliance: a, type: "CORAL", at: [S25[a] * 7.75, 1.0, s * 3.25], reach: 1.25 }))),
}
const dist = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]), stashed = p => Math.abs(p[0]) > 8.8 && p[1] < 0.6

class Rules {
    constructor(year, [auto, pause, teleop], extra = "") { Object.assign(this, { year, T1: auto, T2: auto + pause, T3: auto + pause + teleop, extra }); this.fed = new Map(); this.done = new Set() }
    get auto() { return this.t < this.T2 } // what falls in just after the first period still counts for it
    once(name) { return !this.done.has(name) && !!this.done.add(name) }
    /** t: seconds since the start. pieces: { id: { p, v, type, held } }. robots: [{ alliance, p, room, take: where it takes pieces in }]. Gives { score: [{ alliance, points, why }], move: [{ id, to, v }] } */
    step(t, pieces, robots) {
        this.t = t; this.pieces = pieces; this.robots = robots; this.score = []; this.move = []; if (t < 0) return this
        if (t >= this.T1 && this.once("auto over")) this.autoOver?.()
        this.count(); if (t < this.T3) this.feed(); if (t >= this.T3 && this.once("over")) this.over?.(); return this
    }
    /** Another computer takes over in the middle of a match: what lies there has been counted already. */
    adopt(t, pieces, robots) { if (t >= this.T1) this.done.add("auto over"); if (t >= this.T3) this.done.add("over"); this.t = t; this.pieces = pieces; this.robots = robots; this.score = []; this.move = []; this.have?.() }
    give(alliance, points, why) { this.score.push({ alliance, points, why: `${cap(alliance)}: ${why}` }) }
    /** Out of the field again, to the end of that alliance's shelf of spares. */
    stash(id, alliance, side) { this.stashAt = (this.stashAt ?? 0) + 1; this.move.push({ id, to: [side * (9 + (this.stashAt % 4) * 0.42), 0.3, -2.4 + (this.stashAt % 9) * 0.45] }) }
    feed() {
        for (const [i, s] of (STATIONS[this.year] ?? []).entries()) {
            if (this.t - (this.fed.get(i) ?? -9) < 1.5) continue; const list = Object.entries(this.pieces), r = this.robots.find(r => r.alliance === s.alliance && r.room && dist(r.p, s.at) < s.reach)
            if (!r || list.some(([, q]) => !q.held && !stashed(q.p) && dist(q.p, r.p) < 0.9)) continue // one at a time
            const side = Math.sign(s.at[0]), next = list.find(([, q]) => q.type.startsWith(s.type) && !q.held && stashed(q.p) && Math.sign(q.p[0]) === side); if (!next) continue
            this.fed.set(i, this.t); this.move.push({ id: next[0], to: r.take && dist(r.take, r.p) < 1 && r.take[1] > -0.1 && r.take[1] < 2 ? [r.take[0], Math.max(0.12, r.take[1] + 0.06), r.take[2]] : s.at }) // handed to where the robot takes pieces in; the driver has to hold "pick up"
        }
    }
    banner() { return "" }
}

class Rebuilt extends Rules { // 2026
    constructor(...a) { super(...a); this.sum = { red: 0, blue: 0 }; this.n = 0 }
    get first() { return /^first:(red|blue)$/.exec(this.extra)?.[1] ?? null } // whose hub is off in the first shift: the alliance that got more in the first period
    autoOver() { this.wait = true }
    /** Is this alliance's hub on? late: with the three seconds after switching off in which fuel still counts */
    active(alliance, t, late = 0) { const on = t => { const left = this.T3 - t; if (t < this.T2 || left > 130 || left <= 30) return true; const shift = Math.floor((130 - left) / 25); return this.first === null || (shift % 2 === 0 ? this.first !== alliance : this.first === alliance) }; return on(t) || (late > 0 && on(t - late)) }
    count() {
        for (const [id, q] of Object.entries(this.pieces)) {
            const [x, y, z] = q.p, side = Math.sign(x); if (q.held || Math.abs(Math.abs(x) - HUB.x) > HUB.half || Math.abs(z) > HUB.half || y > HUB.top || y < HUB.low) continue
            const a = side === S26.blue ? "blue" : "red", n = this.n++; if (this.t < this.T3 + 3 && this.active(a, this.t, 3)) { if (this.auto) this.sum[a]++; this.give(a, 1, "fuel in the hub") }
            this.move.push({ id, to: [side * HUB.exit, HUB.exitY + (n % 2) * 0.17, ((n % 5) - 2) * 0.2], v: [-side * (1.2 + (n % 3) * 0.5), 0, ((n % 7) - 3) * 0.25] })
        }
        if (this.t >= this.T2 && this.wait) { this.wait = false; const { red, blue } = this.sum; this.extra = "first:" + (red > blue || (red === blue && Math.floor(this.n) % 2) ? "red" : "blue") }
    }
    have() { this.wait = false }
    banner(t, alliance) {
        if (t < this.T2 || t >= this.T3) return ""; const left = this.T3 - t, on = this.active(alliance, t), next = left > 130 ? 130 : left > 30 ? 130 - 25 * (Math.floor((130 - left) / 25) + 1) : 0, s = Math.ceil(left - next)
        if (left <= 30) return "Both hubs are ON"; if (left > 130) return `Both hubs are ON. ${this.first ? `${cap(this.first)}'s goes off` : "One goes off"} in ${s} s`; return on ? `Your hub is ON for ${s} s` : `Your hub is OFF: collect fuel, or defend. On in ${s} s`
    }
}

class Reefscape extends Rules { // 2025
    constructor(...a) { super(...a); this.on = new Map(); this.seen = new Map() } // on: piece -> what it earned; it is taken away when the piece comes off again
    place(q) {
        const [x, y, z] = q.p, a = x * S25.blue > 0 ? "blue" : "red"
        if (/CORAL/.test(q.type)) { if (Math.hypot(Math.abs(x) - REEF.x, z) > REEF.r) return null; const l = LEVELS.find(([h]) => y >= h)?.[1]; return l ? { a, key: "L" + l, points: (this.auto ? [3, 4, 6, 7] : [2, 3, 4, 5])[l - 1], why: `coral on level ${l}` } : null }
        if (Math.abs(x) < 0.62 && y > 1.85 && Math.abs(Math.abs(z) - 2.02) < 1.9) return { a: z < 0 ? "blue" : "red", key: "net", points: 4, why: "algae in the net" }
        if (Math.abs(Math.abs(x) - 2.66) < 0.55 && Math.abs(z) > 4.12 && y > 0.1 && y < 0.95) return { a: x < 0 ? "blue" : "red", key: "processor", points: 6, why: "algae in the processor", take: true }
        return null
    }
    count() {
        for (const [id, q] of Object.entries(this.pieces)) {
            const now = q.held ? null : this.place(q), had = this.on.get(id)
            if (now?.take) { this.give(now.a, now.points, now.why); this.on.delete(id); this.stash(id, now.a, Math.sign(q.p[0])); continue }
            if (had) { if (now?.key !== had.key && q.v < 1.5) { const k = (this.seen.get(id) ?? 0) + 1; this.seen.set(id, k); if (k >= 3) { this.on.delete(id); this.seen.delete(id); this.give(had.a, -had.points, had.why.replace(/ (on|in) .*/, " came off")) } } else this.seen.delete(id); continue }
            if (!now || q.v > 0.35) { this.seen.delete(id); continue } const k = (this.seen.get(id) ?? 0) + 1; this.seen.set(id, k); if (k >= 5) { this.seen.delete(id); this.on.set(id, now); this.give(now.a, now.points, now.why) } // half a second at rest
        }
    }
    have() { for (const [id, q] of Object.entries(this.pieces)) { const p = q.held ? null : this.place(q); if (p && !p.take) this.on.set(id, p) } }
    autoOver() { for (const r of this.robots) if (Math.abs(r.p[0]) > 1.8) this.give(r.alliance, 3, "left the starting line") }
    over() { for (const r of this.robots) if (Math.abs(r.p[0]) < 1 && r.p[2] * (r.alliance === "blue" ? -1 : 1) > 0.1 && r.p[2] * (r.alliance === "blue" ? -1 : 1) < 3.9) this.give(r.alliance, 2, "parked under the barge") }
}

class Crescendo extends Rules { // 2024
    constructor(...a) { super(...a); this.bank = { red: 0, blue: 0 } }
    get amp() { const m = /^amp:(red|blue):([\d.]+)$/.exec(this.extra); return m ? { a: m[1], until: +m[2] } : null }
    count() {
        for (const [id, q] of Object.entries(this.pieces)) {
            const [x, y, z] = q.p, a = x * S24.blue > 0 ? "blue" : "red", X = Math.abs(x); if (q.held) continue
            if (X > 7.85 && X < 8.8 && y > 1.7 && y < 2.8 && Math.abs(z - 1.14) < 0.65) {
                const boost = this.amp?.a === a && this.t < this.amp.until && !this.auto; this.give(a, this.auto ? 5 : boost ? 5 : 2, boost ? "note in the amplified speaker" : "note in the speaker"); if (boost && ++this.used >= 4) this.extra = ""; this.stash(id, a, -Math.sign(x))
            } else if (Math.abs(X - 6.43) < 0.42 && z > 3.82 && y > 0.3 && y < 1.2) { this.give(a, this.auto ? 2 : 1, "note in the amp"); this.bank[a]++; this.stash(id, a, -Math.sign(x)) }
        }
        if (this.amp && this.t > this.amp.until) this.extra = ""
        if (!this.auto && !this.amp) for (const a of ["red", "blue"]) if (this.bank[a] >= 2 && !this.amp) { this.bank[a] -= 2; this.used = 0; this.extra = `amp:${a}:${(this.t + 10).toFixed(1)}` } // the human player would press the button at once
    }
    autoOver() { for (const r of this.robots) if (Math.abs(r.p[0]) < 5.9) this.give(r.alliance, 2, "left the starting zone") }
    over() { for (const r of this.robots) if (dist(r.p, [(r.alliance === "blue" ? S24.blue : S24.red) * 3.5, 0, -0.3]) < 1.3) this.give(r.alliance, 1, "parked under the stage") }
    banner(t) { const m = this.amp; return m && t < m.until ? `${cap(m.a)}'s speaker is amplified: 5 points a note, ${Math.ceil(m.until - t)} s` : "" }
}
const KINDS = { 2026: Rebuilt, 2025: Reefscape, 2024: Crescendo }
/** The rules of a year, or null when Synthesis counts by itself. extra: a word that every computer gets, such as whose hub went off first. */
export const rulesFor = (year, times, extra) => (KINDS[year] ? new KINDS[year](year, times, extra) : null)

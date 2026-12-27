// What counts in each year. Synthesis' own scoring zones are left out of the fields, because they miss much of the game (the rows of the grid, coral on the reef,
// the hub that switches off, higher points in the first seconds). Only the host's computer runs this; the others get the score.
// Points as in FIRST's score tables. Not in here: climbing, the charge station, the trap, ranking points, and human players throwing.
// Everything is a plain calculation on positions, so rules-test.mjs can check it without a browser.
const other = a => (a === "red" ? "blue" : "red"), cap = a => a[0].toUpperCase() + a.slice(1)

// Every score also says which robot it goes to: the last one of that alliance that held or pushed the piece. See Rules.credit.
// ---------- where things are, in metres from the middle of the field ----------
const S26 = { blue: 1, red: -1 }, S25 = { blue: -1, red: 1 }, S24 = { blue: 1, red: -1 }, S23 = { blue: 1, red: -1 } // which end belongs to whom
export const HUB = { x: 3.65, half: 0.56, low: 0.2, top: 1.72, exit: 2.85, exitY: 0.8 }
export const REEF = { x: 4.285, r: 1.1 }
export const LEVELS = [[1.45, 4], [1.0, 3], [0.7, 2], [0.4, 1]] // height of the middle of the coral, level
/** 2023: a grid. Nine columns along z, the same for both alliances; heights and distances of the poles and shelves. */
export const GRID = { z: k => -1.354 + (k - 4) * 0.5588, cube: k => k % 3 === 1, bottom: [6.9, 7.5], poles: [{ row: "top", x: 7.9, y: 1.28 }, { row: "middle", x: 7.47, y: 0.97 }], shelves: [{ row: "top", x: [7.68, 8.2], y: [0.96, 1.3] }, { row: "middle", x: [7.23, 7.68], y: [0.66, 0.95] }] }
export const SEATED = 0.188 // the middle of a cone that sits on a pole is this far under the pole's top
const inCommunity = (a, [x, , z]) => { const X = x * S23[a]; return (X > 4.93 && X < 8.3 && z > -3.98 && z < 1.36) || (X > 3.45 && X <= 4.93 && z > -3.98 && z < -0.1) }
const corners = ([x, y, z], h) => [[x - h, y, z - h], [x + h, y, z - h], [x - h, y, z + h], [x + h, y, z + h]]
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
/** 2024 and 2025: the human player gives one piece: into a robot of the alliance that waits at the station, or onto the floor in front of it. side: which end of the wall (z), when there are two stations. */
export function handOut(year, pieces, robots, alliance, side) {
    const list = Object.entries(pieces), s = STATIONS[year].find(s => s.alliance === alliance && (!side || Math.sign(s.at[2]) === side)), end = Math.sign(s.at[0]), word = year === 2024 ? "note" : "coral"
    const next = list.find(([, q]) => q.type.startsWith(s.type) && !q.held && stashed(q.p) && Math.sign(q.p[0]) === end); if (!next) return { why: `There is no ${word} left at this station.`, move: [] }
    const r = robots.find(r => r.alliance === alliance && r.room && r.take && dist(r.p, s.at) < s.reach + 0.25); if (r) return { move: [{ id: next[0], to: inHand(r) ?? s.at }] }
    const at = [s.at[0] - end * 0.75, 0.6, s.at[2] - Math.sign(s.at[2]) * 0.6]; if (list.filter(([, q]) => q.type.startsWith(s.type) && !q.held && !stashed(q.p) && dist(q.p, at) < 0.85).length >= 2) return { why: `Two pieces are already waiting there.`, move: [] }
    return { move: [{ id: next[0], to: at, v: [-end * 0.8, 0, -Math.sign(s.at[2]) * 0.6] }] }
}
/** Where a robot that waits at a station gets the piece: at the place where it takes pieces in. */
const inHand = r => r.take && dist(r.take, r.p) < 1 && r.take[1] > -0.1 && r.take[1] < 2 ? [r.take[0], Math.max(0.12, r.take[1] + 0.06), r.take[2]] : null
/** Stations: a robot of that alliance that comes near and has room gets a piece. */
export const STATIONS = {
    2024: ["blue", "red"].map(a => ({ alliance: a, type: "Note", at: [-S24[a] * 7.4, 0.8, -3.45], reach: 1.25 })),
    2025: ["blue", "red"].flatMap(a => [-1, 1].map(s => ({ alliance: a, type: "CORAL", at: [S25[a] * 7.75, 1.0, s * 3.25], reach: 1.25 }))),
}
const dist = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]), side = seat => (seat.startsWith("red") ? "red" : "blue"), stashed = p => Math.abs(p[0]) > 8.8 && p[1] < 0.6

class Rules {
    constructor(year, [auto, pause, teleop], extra = "") { Object.assign(this, { year, T1: auto, T2: auto + pause, T3: auto + pause + teleop, extra }); this.fed = new Map(); this.done = new Set(); this.manned = new Set(); this.who = new Map() } // manned: alliances with a person in the human player's place. That person does by hand what otherwise goes by itself.
    get auto() { return this.t < this.T2 } // what falls in just after the first period still counts for it
    once(name) { return !this.done.has(name) && !!this.done.add(name) }
    /** t: seconds since the start. pieces: { id: { p, v, type, held: seat of the robot that holds it, by: seat of the last robot that touched it } }. robots: [{ alliance, seat, p, room, take: where it takes pieces in }]. Gives { score: [{ alliance, points, why, by: seat or null, kind }], move: [{ id, to, v }] } */
    step(t, pieces, robots) {
        this.t = t; this.pieces = pieces; this.robots = robots; this.score = []; this.move = []; if (t < 0) return this
        this.follow(); if (t >= this.T1 && this.once("auto over")) this.autoOver?.()
        this.count(); if (t < this.T3) this.feed(); if (t >= this.T3 && this.once("over")) this.over?.(); for (const m of this.move) if (!m.rest) { this.who.delete(m.id); m.forget = true } return this
    }
    /** Remember for every piece the last robot of each alliance that held or pushed it. Taken by an opponent: it is no longer the work of the ones before. */
    follow() {
        for (const [id, q] of Object.entries(this.pieces)) {
            if (typeof q.held === "string") { this.who.set(id, { [side(q.held)]: q.held }); continue }
            if (!q.by) continue; const w = this.who.get(id) ?? {}; if (w[side(q.by)] !== q.by) this.who.set(id, { ...w, [side(q.by)]: q.by })
        }
    }
    /** Which robot of this alliance gets the points for this piece? null: nobody, such as a piece thrown by a person, or put in by the opponents. */
    credit(id, alliance) { return this.who.get(id)?.[alliance] ?? null }
    /** Another computer takes over in the middle of a match: what lies there has been counted already. */
    adopt(t, pieces, robots) { if (t >= this.T1) this.done.add("auto over"); if (t >= this.T3) this.done.add("over"); this.t = t; this.pieces = pieces; this.robots = robots; this.score = []; this.move = []; this.have?.() }
    give(alliance, points, why, by = null, kind = "") { this.score.push({ alliance, points, why: `${cap(alliance)}: ${why}`, by, kind }) }
    /** Out of the field again, to the end of that alliance's shelf of spares. */
    stash(id, alliance, side) { this.stashAt = (this.stashAt ?? 0) + 1; this.move.push({ id, to: [side * (9 + (this.stashAt % 4) * 0.42), 0.3, -2.4 + (this.stashAt % 9) * 0.45] }) }
    feed() {
        for (const [i, s] of (STATIONS[this.year] ?? []).entries()) {
            if (this.manned.has(s.alliance)) continue
            if (this.t - (this.fed.get(i) ?? -9) < 1.5) continue; const list = Object.entries(this.pieces), r = this.robots.find(r => r.alliance === s.alliance && r.room && dist(r.p, s.at) < s.reach)
            if (!r || list.some(([, q]) => !q.held && !stashed(q.p) && dist(q.p, r.p) < 0.9)) continue // one at a time
            const side = Math.sign(s.at[0]), next = list.find(([, q]) => q.type.startsWith(s.type) && !q.held && stashed(q.p) && Math.sign(q.p[0]) === side); if (!next) continue
            this.fed.set(i, this.t); this.move.push({ id: next[0], to: inHand(r) ?? s.at }) // handed to where the robot takes pieces in; the driver has to hold "pick up"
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
            const a = side === S26.blue ? "blue" : "red", n = this.n++; if (this.t < this.T3 + 3 && this.active(a, this.t, 3)) { if (this.auto) this.sum[a]++; this.give(a, 1, "fuel in the hub", this.credit(id, a), "fuel") }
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
            if (now?.take) { this.give(now.a, now.points, now.why, this.credit(id, now.a), now.key); this.on.delete(id); this.stash(id, now.a, Math.sign(q.p[0])); continue }
            if (had) { if (now?.key !== had.key && q.v < 1.5) { const k = (this.seen.get(id) ?? 0) + 1; this.seen.set(id, k); if (k >= 3) { this.on.delete(id); this.seen.delete(id); this.give(had.a, -had.points, had.why.replace(/ (on|in) .*/, " came off"), had.by, had.key) } } else this.seen.delete(id); continue }
            if (!now || q.v > 0.35) { this.seen.delete(id); continue } const k = (this.seen.get(id) ?? 0) + 1; this.seen.set(id, k); if (k >= 5) { this.seen.delete(id); now.by = this.credit(id, now.a); this.on.set(id, now); this.give(now.a, now.points, now.why, now.by, now.key) } // half a second at rest
        }
    }
    have() { for (const [id, q] of Object.entries(this.pieces)) { const p = q.held ? null : this.place(q); if (p && !p.take) this.on.set(id, { ...p, by: null }) } }
    autoOver() { for (const r of this.robots) if (Math.abs(r.p[0]) > 1.8) this.give(r.alliance, 3, "left the starting line", r.seat, "leave") }
    over() { for (const r of this.robots) if (Math.abs(r.p[0]) < 1 && r.p[2] * (r.alliance === "blue" ? -1 : 1) > 0.1 && r.p[2] * (r.alliance === "blue" ? -1 : 1) < 3.9) this.give(r.alliance, 2, "parked under the barge", r.seat, "park") }
}

class Crescendo extends Rules { // 2024
    constructor(...a) { super(...a); this.bank = { red: 0, blue: 0 }; this.used = { red: 0, blue: 0 } }
    /** Until when each speaker is amplified. The word is "amp:<red>:<blue>", in seconds of the match; 0 is off. */
    get amp() { const m = /^amp:([\d.]+):([\d.]+)$/.exec(this.extra); return { red: +(m?.[1] ?? 0), blue: +(m?.[2] ?? 0) } }
    setAmp(a, until) { const m = { ...this.amp, [a]: until }; this.extra = m.red || m.blue ? `amp:${m.red}:${m.blue}` : "" }
    /** The amplifier's button. */
    amplify(a) {
        if (this.t < this.T2 || this.t >= this.T3) return "Only while the drivers play."
        if (this.amp[a] > this.t) return "Your speaker is amplified already."; if (this.bank[a] < 2) return `Two notes in the amp are needed. There ${this.bank[a] === 1 ? "is one" : "are none"}.`
        this.bank[a] -= 2; this.used[a] = 0; this.setAmp(a, +(this.t + 10).toFixed(1)); return null
    }
    count() {
        for (const [id, q] of Object.entries(this.pieces)) {
            const [x, y, z] = q.p, a = x * S24.blue > 0 ? "blue" : "red", X = Math.abs(x); if (q.held) continue
            if (X > 7.85 && X < 8.8 && y > 1.7 && y < 2.8 && Math.abs(z - 1.14) < 0.65) {
                const boost = this.t < this.amp[a] && !this.auto; this.give(a, this.auto ? 5 : boost ? 5 : 2, boost ? "note in the amplified speaker" : "note in the speaker", this.credit(id, a), "speaker"); if (boost && ++this.used[a] >= 4) this.setAmp(a, 0); this.stash(id, a, -Math.sign(x))
            } else if (Math.abs(X - 6.43) < 0.42 && z > 3.82 && y > 0.3 && y < 1.2) { this.bank[a] = Math.min(2, this.bank[a] + 1); this.give(a, this.auto ? 2 : 1, this.manned.has(a) && this.bank[a] === 2 ? "note in the amp. The amplifier is ready" : "note in the amp", this.credit(id, a), "amp"); this.stash(id, a, -Math.sign(x)) }
        }
        for (const a of ["red", "blue"]) { if (this.amp[a] && this.t > this.amp[a]) this.setAmp(a, 0); if (!this.auto && !this.manned.has(a) && this.bank[a] >= 2 && !this.amp[a]) this.amplify(a) } // without a human player it goes on by itself
    }
    autoOver() { for (const r of this.robots) if (Math.abs(r.p[0]) < 5.9) this.give(r.alliance, 2, "left the starting zone", r.seat, "leave") }
    over() { for (const r of this.robots) if (dist(r.p, [(r.alliance === "blue" ? S24.blue : S24.red) * 3.5, 0, -0.3]) < 1.3) this.give(r.alliance, 1, "parked under the stage", r.seat, "park") }
    banner(t) { return ["red", "blue"].filter(a => t < this.amp[a]).map(a => `${cap(a)}'s speaker is amplified: 5 points a note, ${Math.ceil(this.amp[a] - t)} s`).join(". ") }
}

class ChargedUp extends Rules { // 2023
    constructor(...a) { super(...a); this.on = new Map(); this.seen = new Map(); this.sat = new Map(); this.first = new Map(); this.links = { redtop: [], redmiddle: [], redbottom: [], bluetop: [], bluemiddle: [], bluebottom: [] } } // first: node -> what a piece got there in the first period
    /** The place in the grid where this piece lies, or null. */
    place(q) {
        const [x, y, z] = q.p, a = x * S23.blue > 0 ? "blue" : "red", X = Math.abs(x), k = Math.round((z - GRID.z(0)) / 0.5588), cone = /Cone/.test(q.type); if (k < 0 || k > 8 || X < 6.8) return null
        const node = row => ({ a, row, k, key: a + row + k })
        if (cone && !GRID.cube(k)) { const p = GRID.poles.find(p => Math.hypot(X - p.x, z - GRID.z(k)) < 0.1 && Math.abs(y - (p.y - SEATED)) < 0.08); if (p) return node(p.row) }
        if (!cone && GRID.cube(k)) { const s = GRID.shelves.find(s => X > s.x[0] && X < s.x[1] && y > s.y[0] && y < s.y[1]); if (s) return node(s.row) }
        return X > GRID.bottom[0] && X < GRID.bottom[1] && y < 0.52 ? node("bottom") : null
    }
    /** A cone that is let go over a pole slides down over it. */
    seat(id, q) {
        const [x, y, z] = q.p, X = Math.abs(x), k = Math.round((z - GRID.z(0)) / 0.5588), p = q.held || k < 0 || k > 8 || GRID.cube(k) || q.v > 3 ? null : GRID.poles.find(p => Math.hypot(X - p.x, z - GRID.z(k)) < 0.1 && y > p.y - 0.3 && y < p.y + 0.2)
        if (!p) { this.sat.delete(id); return } const to = [Math.sign(x) * p.x, p.y - SEATED, GRID.z(k)], off = Math.hypot(...to.map((v, i) => v - q.p[i])), since = this.sat.get(id)
        if (off < 0.015 && q.v < 0.05) { this.sat.set(id, since ?? this.t); return }
        if (since !== undefined && this.t - since > 1.5 && this.robots.some(r => dist(r.p, q.p) < 1.4)) return // a robot pushes it off, or takes it
        if (Object.entries(this.pieces).some(([o, u]) => o !== id && !u.held && Math.hypot(...to.map((v, i) => v - u.p[i])) < 0.12)) return // there is a cone already
        this.sat.set(id, since ?? this.t); this.move.push({ id, to, rest: true }); q.p = to; q.v = 0
    }
    values(row) { return { bottom: [3, 2], middle: [4, 3], top: [6, 5] }[row][this.auto ? 0 : 1] }
    count() {
        if (this.t > this.T3 + 3.3) return; let changed = null
        for (const [id, q] of Object.entries(this.pieces)) {
            if (/Cone/.test(q.type)) this.seat(id, q); const now = q.held ? null : this.place(q), had = this.on.get(id)
            if (had) { if (now?.key !== had.key && (q.held || q.v < 1.5)) { const n = (this.seen.get(id) ?? 0) + 1; this.seen.set(id, n); if (n >= 3) { this.on.delete(id); this.seen.delete(id); this.give(had.a, -had.points, `${had.word} came off`, had.by, had.row); changed = had } } else this.seen.delete(id); continue }
            if (!now || q.v > 0.35 || [...this.on.values()].some(o => o.key === now.key)) { this.seen.delete(id); continue } // one piece for each node
            const n = (this.seen.get(id) ?? 0) + 1; this.seen.set(id, n); if (n < 5) continue; this.seen.delete(id)
            const points = this.first.get(now.key) ?? this.values(now.row), word = /Cone/.test(q.type) ? "cone" : "cube", by = this.credit(id, now.a); if (this.auto) this.first.set(now.key, points) // knocked off and put back: still worth what it was in the first period
            changed = { ...now, points, word, by }; this.on.set(id, changed); this.give(now.a, points, `${word} in the ${now.row} row`, by, now.row); this.link(changed)
        }
        if (changed) for (const a of ["red", "blue"]) for (const row of ["top", "middle", "bottom"]) this.link({ a, row, by: null })
    }
    /** Three next to each other in one row: a link. Each piece is part of one link only. */
    link({ a, row, by }) {
        const full = new Set([...this.on.values()].filter(o => o.a === a && o.row === row).map(o => o.k)), have = this.links[a + row]; let n = 0; for (let k = 0; k < 7; k++) if (full.has(k) && full.has(k + 1) && full.has(k + 2)) { n++; k += 2 }
        while (have.length < n) { have.push(by); this.give(a, 5, `a link in the ${row} row`, by, "link") } while (have.length > n) this.give(a, -5, "a link is broken", have.pop(), "link")
    }
    have() {
        for (const [id, q] of Object.entries(this.pieces)) { const p = q.held ? null : this.place(q); if (p && ![...this.on.values()].some(o => o.key === p.key)) this.on.set(id, { ...p, points: this.values(p.row), word: /Cone/.test(q.type) ? "cone" : "cube", by: null }) }
        const s = this.score; for (const key of Object.keys(this.links)) { const [, a, row] = /^(red|blue)(.*)$/.exec(key); this.link({ a, row, by: null }) } this.score = s.filter(x => x.kind !== "link"); for (const r of this.robots) if (this.left(r)) this.done.add("left " + r.seat)
    }
    left(r) { return corners(r.p, 0.45).every(c => !inCommunity(r.alliance, c)) }
    step(t, pieces, robots) {
        super.step(t, pieces, robots); if (t < 0 || t >= this.T1 + 0.2) return this
        for (const r of robots) if (this.left(r) && this.once("left " + r.seat)) this.give(r.alliance, 3, "left the community", r.seat, "leave"); return this
    }
    over() { for (const r of this.robots) if (corners(r.p, 0.38).every(c => inCommunity(r.alliance, c))) this.give(r.alliance, 2, "parked in the community", r.seat, "park") }
}
/** Goes up when a year is counted differently: older matches are then no longer on its lists of top scores. */
export const COUNTING = { 2026: 1, 2025: 1, 2024: 1, 2023: 1 }
const KINDS = { 2026: Rebuilt, 2025: Reefscape, 2024: Crescendo, 2023: ChargedUp }
/** The rules of a year. extra: a word that every computer gets, such as whose hub went off first. */
export const rulesFor = (year, times, extra) => (KINDS[year] ? new KINDS[year](year, times, extra) : null)

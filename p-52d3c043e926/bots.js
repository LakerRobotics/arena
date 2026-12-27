// Computer robots for empty places. They only turn positions into joystick values, so the robots move by their motors like everybody else's.
// They are meant to be traffic and a little competition, not good players. LEVEL is one setting for all of them; a choice for the players can come later.
// Everything here is plain calculation (no browser), so bots-test.mjs can check it.
export const LEVEL = { speed: 0.62, think: 100, aim: 0.12, patience: 7 } // joystick at most, ms between two decisions, how exact they line up (radians), seconds before giving up on a plan
const turned = { 2023: false, 2024: false, 2025: true, 2026: true }, BLUE = { 2023: 1, 2024: 1, 2025: -1, 2026: 1 }
/** For blue; red's is mirrored or turned. fetch: where pieces are given out. from: line up here, face `yaw`, then go to `at` (back: in reverse) and let go. round: things to drive around [x, z, radius]. */
const PLAN = {
    2024: { fetch: [[-6.85, -2.95]], via: [[-4.6, -3.3], [4.9, -3.3]], from: [5.6, 1.14], at: [6.8, 1.14], yaw: -Math.PI / 2, back: true, round: [[3.3, -0.3, 1.9], [-3.3, -0.3, 1.9]] },
    2025: { fetch: [[-7.05, -2.75], [-7.05, 2.75]], from: [-6.7, 0], at: [-5.72, 0], yaw: Math.PI / 2, back: false, round: [[4.285, 0, 1.35], [-4.285, 0, 1.35]] },
    2026: { fetch: [[6.95, -3.2]], from: [6.1, 0], at: [4.95, 0], yaw: Math.PI / 2, back: true, floor: true, round: [[3.65, 0, 0.95], [-3.65, 0, 0.95]] },
    2023: { push: 6.6, round: [], station: [[4.4, -1.26], [-4.4, -1.26]] }, // the charge stations: a tall robot tips over at their edges, so drive around
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, m) => Math.max(-m, Math.min(m, v)), far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])

export class Bot {
    mark = null; wedged = 0
    out = { drive: 0, turn: 0, intake: 0, eject: 0 }
    constructor({ year, alliance, station, random = Math.random, level = LEVEL }) {
        Object.assign(this, { year, alliance, station, random, level }); this.plan = PLAN[year]; this.red = alliance === "red"; this.end = BLUE[year] * (this.red ? -1 : 1)
        this.job = null; this.until = 0; this.waited = 0; this.noFetch = -1; this.stuck = 0; this.back = 0; this.last = null; this.scores = station === 1 || (station === 2 && year !== 2023) // driver 3 is in the way of the others
    }
    /** A place for blue, as this robot's alliance has it. */
    mine([x, z]) { return this.red ? [-x, turned[this.year] ? -z : z] : [x, z] }
    mineYaw(a) { return this.red ? (turned[this.year] ? wrap(a + Math.PI) : -a) : a }
    /** me: { p: [x, z], h: where the front points, up, v, held, room }. world: { pieces: [{ id, p: [x, y, z], held }], robots: [{ p, alliance }] without this one }. t in seconds. */
    think(t, me, world) {
        const o = this.out, dt = this.last === null ? 0 : Math.min(0.5, t - this.last); this.last = t
        if (!this.mark || far(this.mark, me.p) > 0.5) { this.mark = [...me.p]; this.wedged = 0 } else this.wedged += dt // seconds in one spot: the game puts it back at its start when that lasts too long
        o.eject = 0; o.intake = +(me.room && !(this.job?.kind === "score"))
        if (this.back > 0) { this.back -= dt; o.drive = -this.away * 0.55; o.turn = this.spin; return o }
        if (!this.job || t > this.until || this.done(me, world)) this.choose(t, me, world)
        this[this.job.kind](t, me, world)
        // pushing against something: back off, and do something else
        this.stuck = (Math.abs(o.drive) > 0.25 && me.v < 0.12) || (Math.abs(o.turn) > 0.3 && me.v < 0.04) ? this.stuck + dt : 0
        if (this.stuck > 1.4) { this.stuck = 0; this.back = 0.6 + this.random() * 0.5; this.away = Math.sign(o.drive) || (this.random() < 0.5 ? 1 : -1); this.spin = (this.random() - 0.5) * 0.9; if (!this.job.keep) this.job = null }
        return o
    }
    done(me) { return (this.job.kind === "fetch" && !me.room) || (this.job.kind === "score" && !me.held) || (this.job.kind === "ram" && this.random() < 0.004) }
    choose(t, me, world) {
        const r = this.random(), P = this.plan; this.stage = 0; this.until = t + this.level.patience * (0.7 + this.random() * 0.6)
        if (P.from && me.held && (this.scores || r < 0.5)) { this.job = { kind: "score", keep: true, way: this.route(me.p, this.mine(P.from)) }; this.until = t + 22; return }
        if (P.fetch && this.scores && r < 0.85 && t > this.noFetch) {
            const near = P.floor ? this.nearest(me, world) : null
            if (near && r < 0.5) { this.job = { kind: "chase", id: near.id }; return }
            const to = P.fetch.map(f => this.mine(f)).sort((a, b) => far(a, me.p) - far(b, me.p))[+(this.random() < 0.25) % P.fetch.length]; this.job = { kind: "fetch", keep: true, to, way: this.route(me.p, to) }; this.until = t + 20; return
        }
        const others = world.robots.filter(b => Math.abs(b.p[0]) < 4.6 && b.alliance !== this.alliance), loose = this.loose(world)
        if (r < 0.3 && others.length) this.job = { kind: "ram", who: others[Math.floor(this.random() * others.length)].id }
        else if (r < 0.8 && loose.length) this.job = { kind: P.push ? "push" : "chase", id: (P.push ? loose[Math.floor(this.random() * loose.length)] : this.nearest(me, world) ?? loose[0]).id }
        else this.job = { kind: "roam", to: [(this.random() - 0.5) * 6, (this.random() - 0.5) * 5.4] }
    }
    loose(world) { return world.pieces.filter(q => !q.held && Math.abs(q.p[0]) < 6.6 && Math.abs(q.p[2]) < 3.7 && q.p[1] < 0.5 && !this.inStation([q.p[0], q.p[2]])) }
    inStation(p, grow = 0) { return (this.plan.station ?? []).find(([x, z]) => Math.abs(p[0] - x) < 1.4 + grow && Math.abs(p[1] - z) < 1.6 + grow) }
    nearest(me, world) { let best = null, d = 1e9; for (const q of this.loose(world)) { const e = far(me.p, [q.p[0], q.p[2]]); if (e < d) { d = e; best = q } } return best }
    /** The long way round when the field has one, for trips from one end to the other. */
    route(from, to) { const via = (this.plan.via ?? []).map(v => this.mine(v)); if (!via.length || Math.sign(from[0]) === Math.sign(to[0]) || far(from, to) < 5) return [to]; if (far(from, via[0]) > far(from, via.at(-1))) via.reverse(); return [...via, to] }

    // ---------- jobs ----------
    roam(t, me) { this.toward(me, this.job.to); if (far(me.p, this.job.to) < 0.6) this.until = 0 }
    ram(t, me, world) { const b = world.robots.find(b => b.id === this.job.who); if (!b || Math.abs(b.p[0]) > 5) { this.until = 0; return this.stop() } this.toward(me, b.p) }
    chase(t, me, world) { const q = world.pieces.find(q => q.id === this.job.id); if (!q || q.held || me.held >= 5) { this.until = 0; return this.stop() } this.out.intake = +me.room; this.toward(me, [q.p[0], q.p[2]], { near: true }) }
    /** 2023: shove a piece towards the own grid. */
    push(t, me, world) {
        const q = world.pieces.find(q => q.id === this.job.id); if (!q || q.held || q.p[0] * this.end > this.plan.push) { this.until = 0; return this.stop() }
        this.out.intake = 0; const p = [q.p[0], q.p[2]], behind = this.end * (p[0] - me.p[0]) > 0.25
        this.toward(me, !behind ? [p[0] - this.end * 1.3, p[1] + (p[1] > -1.4 ? -0.8 : 0.8)] : far(p, me.p) < 0.8 ? [this.end * 7.2, p[1]] : p)
    }
    fetch(t, me) { if (this.follow(me)) { this.waited = 0; return } this.out.intake = 1; const at = this.job.to; if (far(me.p, at) > 0.5) this.toward(me, at); else { this.stop(); if ((this.waited += this.level.think / 1000) > this.level.patience) { this.waited = 0; this.noFetch = t + 12; this.until = 0 } /* nobody gives it anything: do something else for a while */ this.out.turn = clamp(-wrap(Math.atan2(Math.sign(at[0]), Math.sign(at[1])) - me.h) * 0.7, 0.4) } } // stands at the station and looks at it
    score(t, me) {
        const P = this.plan, from = this.mine(P.from), at = this.mine(P.at), yaw = this.mineYaw(P.yaw); this.out.intake = 0
        if (this.stage === 0) { if (this.follow(me)) return; if (far(me.p, from) > 0.35) return this.toward(me, from); this.stage = 1 }
        const off = wrap(yaw - me.h), dir = P.back ? -1 : 1
        if (this.stage === 1) { this.stop(); this.out.turn = clamp(-off * 0.9, 0.5); if (Math.abs(off) < this.level.aim) { this.stage = 2; this.since = t } return }
        const ahead = (at[0] - me.p[0]) * Math.sin(yaw) * dir, side = at[1] - me.p[1] // how far still to go; the line runs along x
        if (this.stage === 2) { this.out.drive = dir * clamp(ahead * 1.2 + 0.12, 0.45); this.out.turn = clamp(-off * 0.9 - side * Math.sin(yaw) * -dir * 0.5, 0.35); if (ahead < 0.08 || t - this.since > 3.2) { this.stage = 3; this.since = t } this.stuck = 0; return }
        this.stop(); this.out.eject = +((t - this.since) % 0.5 < 0.22); if (t - this.since > 4) { this.until = 0; this.job.keep = false } this.stuck = 0
    }

    // ---------- driving ----------
    stop() { this.out.drive = this.out.turn = 0 }
    /** Along the way points; false when only the last one is left. */
    follow(me) { const w = this.job.way; if (w.length > 1) { if (far(me.p, w[0]) < 0.8) w.shift(); else { this.toward(me, w[0]); return true } } return false }
    toward(me, goal, { near = false } = {}) {
        let [x, z] = goal; const dx = x - me.p[0], dz = z - me.p[1], L = Math.hypot(dx, dz) || 1e-6
        for (const [ox, oz, r] of this.plan.round) { // something round in the way: aim beside it
            const k = clamp(((ox - me.p[0]) * dx + (oz - me.p[1]) * dz) / L, 99), side = ((ox - me.p[0]) * dz - (oz - me.p[1]) * dx) / L, R = r + 0.55
            if (k > 0 && k < L && Math.abs(side) < R) { const s = side >= 0 ? -1 : 1; let tz = oz - (dx / L) * s * R, tx = ox + (dz / L) * s * R; if (Math.abs(tz) > 3.5) { tz = oz + (dx / L) * s * R; tx = ox - (dz / L) * s * R } x = tx; z = tz; break }
        }
        for (const [ox, oz] of this.plan.station ?? []) { // a charge station in the way: along it to a corner, then past it
            const n = Math.ceil(L / 0.2), hit = Array.from({ length: n + 1 }, (_, i) => [me.p[0] + dx * i / n, me.p[1] + dz * i / n]).some(p => Math.abs(p[0] - ox) < 1.4 && Math.abs(p[1] - oz) < 1.6); if (!hit) continue
            const s = Math.sign(me.p[0] - ox) || 1, cost = c => Math.abs(me.p[1] - c) + Math.abs(goal[1] - c) + (c < oz ? 1 : 0), c = [oz + 1.95, oz - 1.95].sort((a, b) => cost(a) - cost(b))[0] // the outer lane has the cable bump
            const past = (me.p[1] - c) * Math.sign(c - oz) > -0.4; x = past ? ox - s * 1.7 : ox + s * Math.max(1.6, Math.abs(me.p[0] - ox)); z = c; break
        }
        const e = wrap(me.h - Math.atan2(x - me.p[0], z - me.p[1])); this.out.turn = clamp(e * 0.75, 0.55); this.out.drive = this.level.speed * Math.max(0, Math.cos(e)) * (near && L < 0.9 ? 0.75 : 1)
    }
}

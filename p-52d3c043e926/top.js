// Top scores on the page: how a placard is drawn, the words for a place, and the confetti. The lists come from the server (board.mjs).
import { line } from "./world3d.js"
const LABEL = new Map() // robot file -> name, set by arena.js
export const robotNames = list => { for (const [name, id] of list) LABEL.set(id, name) }
export const robotName = id => (id === "own" ? "own robot" : LABEL.get(id) ?? "robot")
/** Who played: "3 against 3", "1 against 3 computer robots". vs: [people, computer robots] for red and blue; the side of the score comes first. */
export function against(x) {
    const [a, b] = x.side === "blue" ? [x.vs[1], x.vs[0]] : x.vs, part = ([p, c]) => (p && c ? `${p} + ${c} computers` : p ? String(p) : c ? `${c} computer robot${c > 1 ? "s" : ""}` : "")
    return part(b) ? `${part(a)} against ${part(b)}` : `${part(a)}, no opponents`
}
const box = (g, x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill() }
/** A placard: top games in the middle, players on the left, games with computer robots on the right. top: { games, players, bots }. n: the match this placard belongs to. */
export const placard = (top, { year, n = null, rows = 5 }) => (g, W, H) => {
    box(g, 0, 0, W, H, H * 0.04, "#0d1626"); box(g, 0, 0, W, H * 0.17, H * 0.04, "#f2b632"); line(g, "TOP SCORES", W / 2, H * 0.09, H * 0.12, { color: "#1b1300", weight: 800 }); line(g, year, W * 0.985, H * 0.09, H * 0.055, { color: "#3b2c00", align: "right", max: W * 0.24 }); if (n) line(g, `up to game ${n}`, W * 0.015, H * 0.09, H * 0.055, { color: "#3b2c00", align: "left", max: W * 0.24 })
    const part = (title, sub, x, w, list, size, tint, two) => {
        box(g, x, H * 0.2, w, H * 0.78, H * 0.025, tint); line(g, title, x + w / 2, H * 0.255, size * 0.9, { color: "#ffd873", max: w * 0.94 }); line(g, sub, x + w / 2, H * 0.31, size * 0.52, { color: "#b9c8d8", weight: 500, max: w * 0.94 })
        const step = (H * 0.62) / rows; if (!list.length) return line(g, "nobody yet", x + w / 2, H * 0.55, size * 0.8, { color: "#7f93a8", weight: 500 })
        list.slice(0, rows).forEach((l, i) => {
            const y = H * 0.35 + step * (i + 0.5), mark = n && l.n === n; if (mark) box(g, x + w * 0.015, y - step * 0.47, w * 0.97, step * 0.94, step * 0.15, "#0d8f7f")
            line(g, String(i + 1), x + w * 0.03, y, size * 0.8, { color: "#9fb4c8", align: "left" }); line(g, String(l.v), x + w * 0.97, y, size * 1.12, { align: "right", color: "#ffffff" }); const low = mark ? `NEW: number ${i + 1}` : two(l)
            line(g, l.names.join(" + ") + (l.star ? " *" : ""), x + w * 0.12, low ? y - step * 0.16 : y, size * 0.82, { align: "left", max: w * 0.62 }); if (low) line(g, low, x + w * 0.12, y + step * 0.27, size * 0.5, { align: "left", weight: mark ? 800 : 500, color: mark ? "#ffffff" : "#9fb4c8", max: w * 0.62 })
        })
    }
    part("TOP GAMES", "people only, without fouls", W * 0.3, W * 0.4, top.games, H * 0.078, "#1b2b45", against)
    part("TOP PLAYERS", "* with computer robots", W * 0.012, W * 0.278, top.players, H * 0.06, "#152238", l => robotName(l.robot)); part("WITH COMPUTER ROBOTS", "best alliance", W * 0.71, W * 0.278, top.bots, H * 0.06, "#152238", against)
}
const th = n => `number ${n}`, points = n => `${n} point${n === 1 ? "" : "s"}`
/** Words for what a match meant for someone. me: their own result, game: the match on the list of games. big: 3 first place, 2 top ten, 1 own best, 0 none of these. */
export function verdict({ me, game }) {
    const more = [], solo = me?.list === "solo" ? "Solo: " : ""; let big = 0, head = ""
    const say = (level, text) => { if (level > big || !head) { if (head) more.push(head); head = text; big = Math.max(big, level) } else more.push(text) }
    if (me) {
        const up = me.was ? me.was - me.place : 0, rise = up > 0 ? `, up ${up} place${up > 1 ? "s" : ""}` : ""
        if (me.best && me.place === 1) say(3, `${solo}NEW TOP SCORE: ${points(me.v)}!`); else if (me.best && me.place <= 10) say(2, `${solo}You are ${th(me.place)}!`); else if (me.best && me.was) say(1, `${solo}Your best yet! Number ${me.place}${rise}`); else if (me.best) say(1, `${solo}You are on the list: ${th(me.place)}`); else say(0, `${solo}${points(me.v)} this time. Your best is ${me.old}, ${th(me.place)}`)
        if (me.best && me.place > 1) more.push(me.gap ? `${points(me.gap)} to ${th(me.place - 1)}` : `Level with ${th(me.place - 1)}`); if (me.star) more.push("With computer robots, so it has a * on the list")
    }
    if (game) { const t = game.list === "games" ? "top game" : "game with computer robots"; if (game.place === 1) say(game.list === "games" ? 3 : 1, game.list === "games" ? `NEW TOP GAME: ${points(game.v)} for ${game.side}!` : `Best ${t}: ${points(game.v)}`); else if (game.place <= 10) say(game.list === "games" ? 2 : 1, `Your alliance: ${t} ${th(game.place)}`); else say(0, `Your alliance: ${t} ${th(game.place)}`) }
    return head ? { big, head, more } : null
}
/** Confetti over the whole page. It takes no clicks, and is left out when the device asks for less motion or is already slow. */
export function confetti(n, fps) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || (fps && fps < 15)) return false
    const c = document.createElement("canvas"); c.className = "a-confetti"; const w = (c.width = Math.min(960, innerWidth)), h = (c.height = Math.round((w * innerHeight) / innerWidth)), g = c.getContext("2d"), colors = ["#f2b632", "#e03434", "#1f6fe0", "#19c6a8", "#9b6bff", "#ffffff"]; document.body.append(c)
    const bits = Array.from({ length: n }, (_, i) => ({ x: i % 2 ? 0 : w, y: h * 0.75, vx: (i % 2 ? 1 : -1) * (0.15 + Math.random() * 0.75) * w, vy: -(0.7 + Math.random() * 0.75) * h, s: 5 + Math.random() * 6, a: Math.random() * 6, r: (Math.random() - 0.5) * 12, c: colors[i % colors.length] })), t0 = performance.now(); let last = t0
    const step = t => { const dt = Math.min(0.05, (t - last) / 1000); last = t; g.clearRect(0, 0, w, h); for (const b of bits) { b.vy += h * 1.1 * dt; b.vx *= 1 - 0.9 * dt; b.vy = Math.min(b.vy, h * 0.35); b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.r * dt; g.fillStyle = b.c; g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); g.restore() } if (t - t0 < 4200) requestAnimationFrame(step); else c.remove() }
    requestAnimationFrame(step); return true
}

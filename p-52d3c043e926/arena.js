// Laker's Arena: arriving, driving to a glowing spot, playing, watching and replays. Loads after Synthesis (see boot.js).
const until = (f, ms, what) => new Promise((ok, bad) => { const t0 = performance.now(), i = setInterval(() => { let v; try { v = f() } catch {} if (v) { clearInterval(i); ok(v) } else if (performance.now() - t0 > ms) { clearInterval(i); bad(new Error(what)) } }, 60) })
const el = html => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild }, $ = q => document.querySelector(q), esc = s => String(s ?? "").replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
const wait = ms => new Promise(r => setTimeout(r, ms)), VERSION = 7 // the same number as in server.mjs
// The page and the live part can be in different places: then the page names the server in a <meta> tag. Otherwise it is the server this page came from.
const AWAY = document.querySelector("meta[name=arena-server]")?.content ?? ""
const EVERY = [["118 Everybot", "2023-Everybot.urdf", "loaner, loads at the substation"], ["5053 Manual Pickup", "5053-ManualPickup.urdf", "loaner, swerve and arm"], ["Laker Reach", "laker-reach.urdf", "loaner, six wheels and arm"], ["Dozer", "dozer.mira", "loaner, pushes only"]]
const params = new URLSearchParams(location.search), TEST = params.has("test"), PAGE_YEAR = window.lakerYear // each year has its own page load, because some need other physics settings
let door = null; try { door = sessionStorage.getItem("arena-door"); sessionStorage.removeItem("arena-door") } catch {} // came through a door: no start screen
document.body.classList.add("arena")
const ui = el(`<div id="a-ui">
<div id="a-top"><div class="score red"><b id="a-red">0</b></div><div id="a-clock"><span id="a-title">Laker's Arena</span><b id="a-time"></b></div><div class="score blue"><b id="a-blue">0</b></div></div>
<div id="a-seats"></div><div id="a-hint" role="status"></div><div id="a-feed"></div><div id="a-count"></div><div id="a-pip" hidden title="Robot camera: click to make it full screen"><span>Robot camera</span></div>
<div id="a-bar"></div><div id="a-info"></div>
<div id="a-touch" hidden><div class="stick" data-s="l"><i></i></div><div class="stick" data-s="r"><i></i></div><div class="pads left"><button data-h="j1-">Arm fwd</button><button data-h="j2+">Extend</button><button data-h="j1+">Arm back</button><button data-h="j2-">Retract</button></div><div class="pads right"><button data-h="j3+">Claw close</button><button data-h="pick">PICK UP</button><button data-h="j3-">Claw open</button><button data-h="drop">RELEASE</button></div></div>
<div id="a-heights" hidden></div>
<div id="a-human" hidden><b></b><div><span></span><button data-t="cone" data-i="0"><kbd>1</kbd> Cone</button><button data-t="cube" data-i="0"><kbd>2</kbd> Cube</button></div><div><span></span><button data-t="cone" data-i="1"><kbd>3</kbd> Cone</button><button data-t="cube" data-i="1"><kbd>4</kbd> Cube</button></div><p role="status"></p></div>
<div id="a-replay" hidden><button data-a="play">Pause</button><input type="range" min="0" max="1000" value="0" aria-label="Time"><span></span><select aria-label="Speed"><option value="0.5">½x</option><option value="1" selected>1x</option><option value="2">2x</option><option value="4">4x</option></select><select data-view aria-label="View"></select><button data-a="close">Leave replay</button></div>
<div id="a-card" hidden></div><div id="a-fame" role="status" hidden></div>
<div id="a-start"><div><h1><b>Laker's</b> Arena</h1><p>Practice and play 3 against 3 with your own robot design.</p><label>Your name here <span class="row"><input id="a-name" maxlength="18" autocomplete="off" placeholder="We will pick one for you"><button id="a-dice" type="button" hidden>Another name</button></span></label><label>Team number (if you like) <input id="a-team" inputmode="numeric" maxlength="5" autocomplete="off"></label><small>Use a nickname, not your real name. Anyone on the internet can come in and see it, also in the replays and on the top scores.</small><button class="go" disabled>Loading the arena...</button><p id="a-msg" role="status"></p>
<small>Games are recorded and available for playback.<br>Brought to you by Team 5053. Built on a modified version of <a href="https://github.com/Autodesk/synthesis" target="_blank" rel="noopener">Synthesis</a>, the open-source robot simulator by Autodesk (Apache 2.0). Unofficial: not endorsed by Autodesk or FIRST. <a href="LICENSES.txt" target="_blank">Licenses</a> <a href="#" id="a-admin">Admin</a></small></div></div></div>`)
document.body.append(ui); if (door) $("#a-start h1").textContent = door
const go = $("#a-start .go"), card = $("#a-card")
const fatal = e => { console.error(e); go.disabled = true; go.textContent = "This device could not start the arena"; $("#a-msg").textContent = String(e?.message ?? e) }

let S, W, L, D, Str, K, Y, Bot, LEVEL, Top, rulesFor, sendFuel, handOut
try {
    await until(() => window.World?.isAlive && window.lakerModules && window.lakerArena, 60000, "The 3D engine did not start. Try the newest version of Chrome, Edge or Safari.")
    await import("./client.js"); await until(() => window.lab, 30000, "The game did not load."); L = window.lab
    ;[S, W, D, Str, K, Y, { rulesFor, sendFuel, handOut }, { Bot, LEVEL }, Top] = await Promise.all([import("./puppet.js"), import("./world3d.js"), import("./drive.js"), import("./stream.js"), import("./stock.js"), import("./years.js"), import("./rules.js"), import("./bots.js"), import("./top.js")])
} catch (e) { fatal(e); throw e }
const { THREE } = S, WORLD = window.World, sr = WORLD.sceneRenderer, cam = sr._mainCamera, Match = L.match.get()
/** The robots to borrow in this year: its own kit robot first, if there is one. */
const loaners = () => [...(Y.YEARS[here.year]?.loaners ?? []), ...EVERY]
const coarse = matchMedia("(pointer: coarse)").matches; sr._renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.25 : 1.5)); sr.sceneTopOffset = 0; sr.updateCanvasSize()

// ---------- what this page remembers ----------
const device = () => { let d = store.get().device; if (!d) store.set({ device: (d = Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2, "0")).join("")) }); return d } // so a removed person cannot simply reload
const store = { get: () => { try { return JSON.parse(localStorage.getItem("arena") ?? "{}") } catch { return {} } }, set: o => { try { localStorage.setItem("arena", JSON.stringify({ ...store.get(), ...o })) } catch {} } }
const saved = store.get(); $("#a-name").value = saved.name ?? ""; $("#a-team").value = saved.team ?? ""
let token = null; try { token = sessionStorage.getItem("arena-token") } catch {}

// ---------- state ----------
let me = { id: null, name: saved.name, robot: null }, st = { phase: "open", people: [], times: [15, 3, 135], next: 1 }, games = [], mode = "arena", entered = false, offset = 0, bestTrip = 1e9, ws = null, moved = false
let engine = false // this computer runs the field although its person does not drive: only computer robots are playing
const simming = () => mode === "drive" || engine, bots = () => st.bots ?? [], seatHolders = () => [...st.people, ...bots()]
let view = "station", watching = false, seat = null, loading = false, fieldModel = null, lastSeat = null, sitTry = 0, dwell = null, card4 = null
/** Where this visitor is: the year's hall, and a field in it or null. rows: the fields in use there. */
const here = { year: null, slot: null, open: [], rows: [], full: false, halls: {} }, FIELD = () => window.lakerFiles + Y.YEARS[here.year].field, past = () => games.filter(g => (g.year ?? 2023) === here.year)
const serverNow = () => Date.now() + offset, send = m => ws?.readyState === 1 && ws.send(JSON.stringify(m)), mine = () => st.people.find(p => p.id === me.id), isManager = () => st.manager === me.id && me.id
const own = new W.Visitor(true); own.tag.o.scale.set(0.95, 0.235, 1); const visitors = new Map(), figures = new Map()
const hint = t => { const h = $("#a-hint"); if (h.textContent !== t) h.textContent = t }
const feed = t => { const x = el(`<div>${esc(t)}</div>`); $("#a-feed").append(x); setTimeout(() => x.remove(), 6000); while ($("#a-feed").children.length > 4) $("#a-feed").firstChild.remove() }

// ---------- sounds: made here, because the FIRST match sounds are licensed separately ----------
let audio = null
const tone = (f, at, len, type = "square", vol = 0.12) => { if (!audio) return; const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.setValueAtTime(vol, t + len - 0.03); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len) }
const SOUND = { tick: () => tone(660, 0, 0.12, "sine", 0.2), start: () => { tone(392, 0, 0.5, "sawtooth"); tone(523, 0.02, 0.6, "sawtooth") }, pause: () => tone(196, 0, 0.7), teleop: () => { tone(523, 0, 0.18, "triangle", 0.25); tone(659, 0.2, 0.18, "triangle", 0.25); tone(784, 0.4, 0.3, "triangle", 0.25) }, warn: () => { tone(880, 0, 0.15, "triangle", 0.2); tone(880, 0.25, 0.15, "triangle", 0.2) }, end: () => { tone(147, 0, 1.4, "sawtooth", 0.16); tone(150, 0, 1.4, "square", 0.08) } }
addEventListener("pointerdown", () => { audio ??= new (window.AudioContext ?? window.webkitAudioContext)(); audio.resume?.() }, { capture: true })

// ---------- connection to the arena ----------
const serverBase = AWAY || location.origin + location.pathname.replace(/[^/]*$/, ""), socketBase = serverBase.replace(/^http/, "ws")
const ask = (path, o = {}) => fetch(serverBase + path, { ...o, headers: { "x-arena": token ?? "" } }) // games and students' robots are only for visitors the server knows
S.robotsFrom(id => (EVERY.some(l => l[1] === id) || /^[\w-]+\.(urdf|mira)$/.test(id) && !/^[a-f0-9]{16}\./.test(id) ? fetch(window.lakerFiles + "robots/" + id) : ask("robots/" + encodeURIComponent(id))))
function connect() {
    const w = (ws = new WebSocket(socketBase + "arena")); if (signing) hideCard(); w.binaryType = "arraybuffer"; let stop = false
    w.onopen = () => { const s = store.get(); send({ k: "hello", token, device: device(), ...(signing && { admin: signing }), name: s.name, team: s.team, robot: s.robot, year: here.year ?? PAGE_YEAR }) }
    w.onmessage = e => {
        if (typeof e.data !== "string") return live.receive(new Uint8Array(e.data))
        const m = JSON.parse(e.data)
        if (m.v && m.v !== VERSION) { stop = true; w.close(); return fatal(new Error("The arena was just updated. Reload this page. If that does not help, wait ten minutes and try again.")) }
        if (m.k === "removed") { stop = true; if (m.wrong) { signing = null; return adminLogin("That password is not right.") } return kept("You were removed", `The admin removed this device from the arena. You can come back in ${m.minutes} minutes.`) }
        if (m.k === "closed") { stop = true; return kept("The arena is closed right now", "It is not taking new visitors. Try again later.") }
        if (m.k === "admin") { const first = !admin; signing = null; if (m.wrong) return adminLogin("That password is not right. After ten wrong tries, wait a minute."); admin = m; if (first || card.dataset.panel === "admin") adminPanel(); else if (card.dataset.panel === "robots") adminRobots(); return draw() }
        if (m.k === "at") return onPlace(m); if (m.k === "fields") { if (m.year === here.year) { here.rows = m.list; here.full = m.max; here.halls = m.halls } return } if (m.k === "thanks") return feed("Thank you! Your feedback is saved."); if (m.k === "top") return gotTop(m); if (m.k === "toplist") return topCard(m); if (m.k === "rank") { ranks.set(m.n, m); return showRank(m.n) } if (m.k === "fame") return fame(m); if (m.k === "comments") return adminComments(m.list)
        if (m.k === "state") { clockOffset(m.now); if (m.year === here.year && m.slot === here.slot) onState(m) } else if (m.k === "poses") { for (const [id, x, z, h] of m.p) { const v = visitors.get(id); if (v) { if (!v.to) { v.x = x; v.z = z; v.h = h } v.to = [x, z, h] } } }
        else if (m.k === "welcome") { me.id = m.id; me.name = m.name; token = m.token; try { sessionStorage.setItem("arena-token", token) } catch {} if (!$("#a-name").value) $("#a-name").value = m.name; $("#a-dice").hidden = false; store.set({ name: m.name }); clockOffset(m.now); here.open = m.years; moved = true; $("#a-msg").textContent = ""; if (go.textContent === "Enter the arena") go.disabled = false; if (!m.seat && seat) onStood("Your place was given up while you were away."); if (m.year !== here.year || m.slot !== here.slot) onPlace(m); if (m.seat && mode !== "drive") onSat(m.seat); ping() }
        else if (m.k === "pong") { const trip = Date.now() - m.c; if (trip <= bestTrip + 2) { bestTrip = trip; offset = m.now + trip / 2 - Date.now() } }
        else if (m.k === "name") { me.name = m.name; $("#a-name").value = m.name; store.set({ name: m.name }) }
        else if (m.k === "games") { const more = games.length && m.list.length && m.list.at(-1).n > (games.at(-1)?.n ?? 0); games = m.list; gamesFirst = m.first ?? null; if (more && here.slot === null) feed(`Game ${games.at(-1).n} can now be replayed`) }
        else if (m.k === "place") placePiece(m); else if (m.k === "placed") humanSays(m.why ?? PLACED[m.type] ?? `A ${m.type} is on the shelf`)
        else if (m.k === "sat") onSat(m.seat); else if (m.k === "stood") onStood(m.why)
        else if (m.k === "older") { if (card.dataset.panel === "games") gameList(m.list, m.first) }
        else if (m.k === "no") { feed(m.why); if (m.name) $("#a-name").value = m.name; $("#a-msg").textContent = m.why }
        else if (m.k === "full") { stop = true; kept("The arena is full right now", "Try again in a few minutes.") }
        else if (m.k === "moved") { stop = true; if (seat) onStood(""); show4(`<h2>Open in another tab</h2><p>The arena is now open in another tab or window. Close this one, or reload it to come back here.</p>`) }
    }
    w.onclose = () => { if (stop) return; if (entered) feed("Connection lost. Reconnecting..."); else $("#a-msg").textContent = "Looking for the arena server..."; setTimeout(connect, 1200) }
}
/** Shown instead of the arena: removed for a while, closed, or full. The admin can still sign in from here. */
function kept(title, why) { if (seat) onStood(""); entered = false; me.id = null; token = null; $("#a-start").hidden = false; show4(`<h2>${title}</h2><p>${why}</p><div class="row"><button data-a="again">Try again</button><button data-a="admin">Admin</button></div>`, x => (x === "again" ? location.reload() : adminLogin())); go.disabled = true }

// ---------- admin ----------
let admin = null, signing = null // admin: the list from the server, once signed in
function adminLogin(why = "") {
    show4(`<h2>Admin</h2><form id="a-login"><label>Password <input type="password" id="a-pw" autocomplete="current-password" maxlength="200"></label><p role="status">${esc(why)}</p><div class="row"><button>Sign in</button><button type="button" data-a="x">Cancel</button></div></form>`)
    $("#a-pw").focus(); $("#a-login").onsubmit = e => { e.preventDefault(); const pw = $("#a-pw").value; if (!pw) return; signing = pw; if (me.id && ws?.readyState === 1) send({ k: "admin", password: pw }); else connect() }
}
function adminPanel() {
    if (!admin) return adminLogin()
    const row = p => `<div class="who"><b>${esc(p.name)}${p.team ? " (" + p.team + ")" : ""}</b><small>${p.year}${p.slot === null ? " hall" : `, field ${p.slot + 1}`}${p.seat ? ", " + (W.SPOTS[p.seat]?.label ?? (p.seat === "manager" ? "game manager" : "audience")) : ""}${p.same > 1 ? `, ${p.same} people at this internet address` : ""}</small><span>${p.admin ? "admin" : `${p.seat ? `<button data-a="stand" data-id="${p.id}">Free the spot</button>` : ""}<button data-a="rename" data-id="${p.id}">Change name</button><button data-a="remove" data-id="${p.id}">Remove</button>`}</span></div>`
    show4(`<h2>Admin</h2><div class="list">${admin.people.map(row).join("")}</div><p><small>Remove keeps that browser out for an hour. Someone determined can come back on another device: then close the arena to newcomers.</small></p>${storeNote(admin.store)}<div class="row"><button data-a="close" class="${admin.closed ? "on" : ""}">${admin.closed ? "Closed to newcomers. Open it" : "Close to newcomers"}</button>${admin.matches.map(x => `<button data-a="stop" data-y="${x.year}" data-s="${x.slot}">Stop game ${x.n}</button>`).join("")}<button data-a="feedback">Feedback (${admin.comments})</button>${admin.blocks ? `<button data-a="unblock">Let removed people back in (${admin.blocks})</button>` : ""}<button data-a="robots">Robots (${admin.robots.n})</button><button data-a="x">Done</button></div>`, (a, b) => {
        if (a === "robots") return adminRobots()
        const p = admin.people.find(q => q.id === b.dataset.id)
        if (a !== "remove") return send({ k: "do", do: a, id: b.dataset.id, year: +b.dataset.y, slot: +b.dataset.s, on: a === "close" ? !admin.closed : undefined })
        show4(`<h2>Remove ${esc(p.name)}?</h2><p>They leave at once and cannot come back for an hour.</p><div class="row"><button data-a="device">Remove this person</button>${p.same > 1 ? "" : `<button data-a="address">Remove and block their internet address</button>`}<button data-a="back">Cancel</button></div>${p.same > 1 ? `<div class="row"><button data-a="address">Remove all ${p.same} people at this internet address</button></div>` : ""}<p><small>Everyone at a school can share one internet address. Blocking it may keep the whole team out.</small></p>`, x => { if (x !== "back") send({ k: "do", do: "remove", id: p.id, by: x }); adminPanel() })
    }); card.dataset.panel = "admin"
}
const WARN = { "disk-full": "The server's disk is almost full. The oldest replays that nobody has watched are deleted to make room for new matches; watched ones are kept. If those are not enough, new matches are not saved. New robots are not saved until there is room.", "disk-low": "The server's disk is getting full. Everything is still saved.", "replays-large": "The replays have passed the size you wanted to be warned about. Everything is still saved.", "robots-nearly-full": "The space for robots is almost used up. Delete some under Robots." }
const storeNote = s => (!s?.warnings ? "" : `${s.warnings.map(w => `<p class="warn">${WARN[w] ?? esc(w)}</p>`).join("")}<p><small>${s.n} replays kept, ${(s.bytes / 1e6).toFixed(0)} MB${Number.isFinite(s.free) && s.free ? `. ${(s.free / 1e9).toFixed(0)} GB free on the server` : ""}</small></p>`)
function adminRobots() {
    const r = admin.robots, mb = n => (n < 1e5 ? Math.ceil(n / 1e3) + " KB" : (n / 1e6).toFixed(1) + " MB")
    show4(`<h2>Robots people have loaded</h2><p>${r.n} robots, ${mb(r.bytes)} of ${mb(r.max)}</p><div class="list">${r.list.map(x => `<div class="who"><b>${x.by.length ? esc(x.by.join(", ")) : "Nobody here is using it"}</b><small>${new Date(x.at).toLocaleString()}, ${mb(x.size)}</small><span><button data-a="robot" data-id="${x.id}">Delete</button></span></div>`).join("")}</div><div class="row">${r.hour ? `<button data-a="robots">Delete all ${r.hour} from the last hour</button>` : ""}<button data-a="back">Back</button></div>`, (a, b) => { if (a === "back") return adminPanel(); if (a === "robots" && b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Really delete them? Press again"; return } send({ k: "do", do: a, id: b.dataset.id }) }); card.dataset.panel = "robots"
}
const clockOffset = now => { if (bestTrip === 1e9) offset = now - Date.now() }
const ping = () => send({ k: "ping", c: Date.now() }); setInterval(() => { ping(); if (admin && card.dataset.panel === "admin") send({ k: "do", do: "list" }) }, 5000)
let gamesFirst = null // the oldest kept game
const tally = g => { const fouls = (g.events ?? []).filter(e => /^Foul/.test(e.why)).length; return `${g.seconds} s${fouls ? `, ${fouls} fouls` : ""}` }

/** The server says where we are now. */
let yearRun = 0, satAt = 0
function onPlace({ year, slot }) {
    if (replay) closeReplay(false); const was = here.slot, newYear = year !== here.year; if (newYear && year !== PAGE_YEAR) return openYear(year); here.slot = slot; watching = false; dwell = null; live.clear(); for (const [id, v] of visitors) { v.dispose(); visitors.delete(id) } for (const [k, f] of figures) { f.dispose(); figures.delete(k) } st = { ...st, phase: "open", people: [], game: null, manager: null, waiting: false }
    if (newYear) { here.rows = []; openYear(year) }
    if (slot !== null) Object.assign(own, W.ENTRY, { z: (Math.random() - 0.5) * 5 }); else if (was !== null && !newYear) Object.assign(own, { x: W.LAND.x, z: -was * W.STEP, h: Math.PI }); else Object.assign(own, W.LAND, { x: W.LAND.x + (Math.random() - 0.5) * 5, z: W.LAND.z + Math.random() * 2 }) // not all on one spot
    own.usedPad = null; sitTry = performance.now() + 900; own.place(); snap(); moved = true; hideCard(); draw(); rowNow()
}
/** The field, robots and doors of this year. Through a door: the page loads again for the other year. */
async function openYear(year) {
    if (year !== PAGE_YEAR) { if (entered) try { sessionStorage.setItem("arena-door", Y.title(year)) } catch {} const q = new URLSearchParams(location.search); q.delete("laker"); q.set("year", year); here.moving = true; hint(`Opening ${Y.title(year)}...`); return location.replace(location.pathname + "?" + q + location.hash) }
    const run = ++yearRun; here.year = year; here.rows = []; W.portals(year, here.open); W.shelf(loaners())
    try { const f = await S.fieldPuppet(window.lakerFiles + Y.YEARS[year].field); if (run !== yearRun) return f.dispose(); fieldModel = f; homePieces(); W.root.add(f.group); rowNow() } catch (e) { console.warn("field", year, e); feed("That year's field could not be loaded. Try another door.") }
}
const go2 = (slot, year = here.year) => send({ k: "go", year, slot })
/** Draw the row of fields. While a replay runs, its own field is in the middle. */
const rowNow = () => { if (here.year) W.row(own.z, { year: here.year, list: here.rows, past: past(), full: here.full, times: st.times, now: serverNow(), inside: replay ? replay.slot : here.slot, real: coarse && here.slot === null && !replay ? null : fieldModel }) }; setInterval(rowNow, 250)

function onState(m) {
    const before = st; st = m; const now = mine()
    if (now) { if (now.robot !== me.robot) { me.robot = now.robot; own.robot(me.robot) } own.tag.set(now.name, now.team, "", false) }
    const seen = new Set(); for (const p of m.people) if (p.id !== me.id && p.online && !p.seat) { seen.add(p.id); let v = visitors.get(p.id); if (!v) visitors.set(p.id, (v = new W.Visitor(false))); v.robot(p.robot); v.tag.set(p.name, p.team, "", false) }
    for (const [id, v] of visitors) if (!seen.has(id)) { v.dispose(); visitors.delete(id) }
    const taken = new Set(), crowd = m.people.filter(p => p.seat === "audience"); crowd.forEach(p => { const k = "w" + p.id; taken.add(k); let f = figures.get(k); if (!f) { const used = new Set([...figures.values()].map(x => x.bench)); let w = 0; while (used.has(w)) w++; f = new W.Watcher(w); f.bench = w; figures.set(k, f) } f.show(p); f.visible = p.id !== me.id })
    for (const p of m.people) if (p.seat && p.seat !== "audience") { taken.add(p.seat); let f = figures.get(p.seat); if (!f) figures.set(p.seat, (f = new W.Figure(p.seat))); f.show(p); if (isHuman(seat)) f.tag.o.visible = !p.seat.startsWith(seat.startsWith("red") ? "blue" : "red") } // those stand right next to the human player and would block the view
    for (const [s, f] of figures) if (!taken.has(s)) { f.dispose(); figures.delete(s) }
    if (m.engine === me.id && seat && !isDriver(seat)) { if (!engine) { engine = true; joinField() } } else if (engine) leaveField()
    W.exit.on = m.slot !== null && !seat && !replay; for (const [s, spot] of Object.entries(W.spots)) spot.on = m.slot !== null && !replay && !seat && (s === "audience" || (m.phase === "open" && !taken.has(s) && !(s === "manager" && m.manager)))
    if (![...m.people, ...(m.bots ?? [])].some(p => p.loaded)) live.clear()
    if (m.phase === "result" && before.phase !== "result" && m.game) result(m.game)
    if (before.game?.n !== m.game?.n) { cues = 0; if (m.game) send({ k: "ping", c: Date.now() }) }
    matchStart(); draw()
}

// ---------- watching: the host's pictures, a moment behind, so they are smooth ----------
const PART = 250 // a picture numbers its parts with one byte: pieces after the first 250 go into slots 8, 9, ...
class Show { // robots and pieces drawn from pictures, for live watching and for replays
    tracks = new Str.Tracks(); cast = null; robots = new Map(); on = true
    setCast(c) {
        this.cast = c; const now = new Set(c.robots.map(r => r.slot + r.robot))
        for (const [k, r] of this.robots) if (!now.has(k)) { r.puppet?.dispose(); r.tag?.dispose(); r.band?.drop(); r.gone = true; this.robots.delete(k) }
        for (const r of c.robots) { const k = r.slot + r.robot; let x = this.robots.get(k); if (!x) { x = { slot: r.slot }; this.robots.set(k, x); x.tag = new W.Sign(1.5, 0.36, { sprite: true, px: 130 }); W.root.add(x.tag.o); S.bumperBand(r.robot, r.seat.startsWith("red") ? "red" : "blue").then(b => { if (x.gone) return b.drop(); x.band = b; b.visible = false; W.root.add(b) }, () => {}); S.robotPuppet(r.robot).then(p => { if (x.gone) return p.dispose(); x.puppet = p; p.group.visible = false; W.root.add(p.group) }, e => console.warn(e)) } x.nodes = r.nodes; x.root = r.nodes.indexOf(r.root); x.info = r; x.tag.draw(r.name + r.seat, (g, w, h) => { g.fillStyle = r.seat.startsWith("red") ? "#a92424d9" : "#1a58b8d9"; g.beginPath(); g.roundRect(0, 0, w, h, 16); g.fill(); W.line(g, r.name, w / 2, h / 2, h * 0.56, { max: w * 0.92 }) }) }
    }
    draw(time) {
        if (!this.cast || !fieldModel) return
        const by = new Map([...this.robots.values()].map(r => [r.slot, r])); for (const r of by.values()) { r.drawn = false }
        this.tracks.at(time, (slot, i, p, q) => {
            if (slot === 0 || slot >= 8) { const id = this.cast.pieces[i + (slot && (slot - 7) * PART)]; return id && fieldModel.node(id, p, q) }
            const r = by.get(slot); if (!r?.puppet) return; r.puppet.node(r.nodes[i], p, q); r.drawn = true
            if (i === r.root) { r.p = (r.p ?? new THREE.Vector3()).copy(p); r.q = (r.q ?? new THREE.Quaternion()).copy(q); r.band?.position.copy(p); r.band?.quaternion.copy(q); const m = mid.copy(r.puppet.middle).applyQuaternion(q).add(p); r.at = [m.x, m.z]; r.tag.o.position.set(m.x, m.y + r.puppet.size.y / 2 + 0.35, m.z) }
        })
        for (const r of by.values()) { if (r.puppet) r.puppet.group.visible = r.drawn && this.on; if (r.band) r.band.visible = !!r.drawn && this.on; r.tag.o.visible = !!r.drawn && this.on }
    }
    show(v) { this.on = v; for (const r of this.robots.values()) { if (r.puppet) r.puppet.group.visible = v && r.drawn; if (r.band) r.band.visible = v && !!r.drawn; r.tag.o.visible = v && !!r.drawn } }
    clear() { for (const r of this.robots.values()) { r.gone = true; r.puppet?.dispose(); r.tag?.dispose(); r.band?.drop() } this.robots.clear(); if (this.cast) homePieces(); this.cast = null; this.tracks.clear() }
}
const mid = new THREE.Vector3(), homePieces = () => { if (fieldModel) S.standHome(fieldModel) }
const live = new Show(); live.receive = b => { try { const c = Str.readChunk(b); if (c.type === 2) live.tracks.add(c, true); else if (c.note.k === "cast") live.setCast(c.note) } catch (e) { console.warn("picture", e) } }
let replay = null

// ---------- taking a place ----------
function onSat(s) {
    if (replay) closeReplay(); hideCard(); seat = s; satAt = performance.now(); lastSeat = s; backAt = null; watching = false; dwell = null
    if (s === "manager" || s === "audience") { if (simming()) leaveField(); mode = s === "manager" ? "manage" : "audience"; own.visible = false; if (s === "audience") toBench(); draw(); return }
    if (isHuman(s)) { if (simming()) leaveField(); mode = "human"; own.visible = false; humanSays(""); return draw() }
    view = "station"; own.visible = false; joinField(); draw()
}
function onStood(why) {
    const was = seat; seat = null; leaveField(); mode = "arena"; own.visible = true; if (here.slot !== null) Object.assign(own, W.ENTRY, { z: W.spots[was] ? W.spots[was].z * 0.6 : 0 }); own.place(); snap(); moved = true; sitTry = performance.now() + 1500
    if (why && !["over", "left"].includes(why)) feed(why === "gone" ? "You were away too long, so your place was given up." : why); draw()
}
/** The view of someone in the stands: from the bench, and free to fly from there. */
function toBench() { const [x, y, z] = W.benchSeat(figures.get("w" + me.id)?.bench ?? 0); Object.assign(drone, { x, y: y + 1.3, z, yaw: z > 0 ? Math.PI : 0, pitch: -0.28 }) }
const isHuman = s => /human$/.test(s ?? ""), isDriver = s => /^(red|blue)\d$/.test(s ?? "")
let joinRun = 0, backAt = null, seatInfo = null, robotSize = null
function onServer(m) { // field messages from the arena server
    if (m.type === "sendinfo") seatInfo = m
    if (m.type !== "kick" || !m.host_id) return
    // the field belongs to the host; when the host leaves, the next driver takes it over
    const sys = WORLD.multiplayerSystem; if (!sys) return; const f = L.field(), left = sys.clientToObjectMap.get(m.client_id), i = f && left ? left.indexOf(f.id) : -1
    if (i >= 0) { left.splice(i, 1); const mineNow = m.host_id === sys.clientId, list = sys.clientToObjectMap.get(m.host_id) ?? []; list.push(f.id); sys.clientToObjectMap.set(m.host_id, list); f._multiplayerOwningClientId = mineNow ? undefined : m.host_id }
    if (m.host_id === sys.clientId && !sys.isHost) { sys.isHost = true; recorder.fullAt = 0 }
}
async function joinField(again = false) {
    const run = ++joinRun, spot = W.SPOTS[seat], drives = isDriver(seat), over = () => run !== joinRun || !seat; if (drives) { mode = "drive"; engine = false } loading = true; computers.clear(); draw()
    for (let tries = 0; !over(); tries++) {
        try {
            if (tries) await wait(800 + Math.random() * 800); if (over()) return
            const keep = backAt; seatInfo = null; D.dropControls(); if (WORLD.multiplayerSystem) WORLD.multiplayerSystem.destroy()
            const r = await L.join({ url: `${socketBase}play?t=${encodeURIComponent(token)}`, room: null, name: me.id, wire: me.id, isHost: false, onServer }); if (over()) return
            if (!r.ok || !seatInfo) throw new Error("no answer from the field")
            const first = seatInfo.host_id === seatInfo.client_id; WORLD.multiplayerSystem.isHost = first
            if (first) await L.spawnField(FIELD()); else await until(() => L.field() || over() || !WORLD.multiplayerSystem || WORLD.multiplayerSystem.isHost, 10000, "the field did not arrive"); if (over()) return
            if (!L.field()) { if (!WORLD.multiplayerSystem) throw new Error("connection lost"); await L.spawnField(FIELD()) } // the host left before sending it
            if (drives) {
            const bytes = await S.robotBytes(me.robot); if (over()) return
            const place = keep ? { pos: [keep.x, 0.12, keep.z], yaw: keep.h } : { pos: [spot.x, 0.12, spot.z], yaw: spot.yaw }
            const o = await L.addRobotFile(me.robot, bytes, { alliance: spot.alliance, station: spot.station, ...place }); if (over()) return
            if (!WORLD.multiplayerSystem) throw new Error("connection lost")
            D.takeControls(o, { mayMove, fromRobot: () => view === "robot", away: -spot.side, allow: inArea }); robotSize = own.puppet
            }
            if (first && keep?.pieces && st.phase !== "open") { for (const [id, p] of Object.entries(keep.pieces)) if (L.field()) L.movePiece(id, p); await wait(900); if (over()) return; if (st.game) WORLD.scoreTracker.setAuthoritativeScore(st.game.red, st.game.blue) }
            loading = false; send({ k: "loaded", on: true }); matchStart(); if (again) feed("Back on the field"); return draw()
        } catch (e) { console.warn("field", e?.message ?? e); if (tries >= 7) { feed("The field could not be reached. Drive to a spot to try again."); send({ k: "stand" }); return } }
    }
}
function leaveField() { rules = null; engine = false; computers.clear(); joinRun++; loading = false; backAt = null; D.dropControls(); if (WORLD.multiplayerSystem) WORLD.multiplayerSystem.destroy(); if (L.robots().length || L.field()) WORLD.reset("none"); Match.sandboxModeStart(); $("#a-count").textContent = "" }

// ---------- top scores ----------
const tops = { rev: 0, now: null, then: new Map(), asked: new Set() }, ranks = new Map(), partied = new Set() // then: the lists as they were after an older match
Top.robotNames([...EVERY, ...Object.values(Y.YEARS).flatMap(y => y.loaners ?? [])])
function gotTop(m) {
    if (m.year !== (here.year ?? PAGE_YEAR)) return; if (m.rev !== tops.rev) { tops.rev = m.rev; tops.then.clear(); tops.asked.clear() } // names were taken out, or a match deleted
    if (m.n) { tops.then.set(m.n, m.now); tops.asked.delete(m.n) } else tops.now = m.now
}
W.setTop((sign, n) => { // a placard in the hall; n: of a finished match
    const top = n ? tops.then.get(n) : tops.now; if (!top) { if (n && tops.asked.size < 4 && !tops.asked.has(n)) { tops.asked.add(n); setTimeout(() => tops.asked.delete(n), 4000); send({ k: "top", n }) } return }
    sign.draw([here.year, n, tops.rev, JSON.stringify(top)].join("|"), Top.placard(top, { year: Y.title(here.year), n }))
})
const LISTS = { games: ["Top games", "People only, on both sides. Points of one alliance, without fouls."], players: ["Top players", "Points by one robot in one match. * played with computer robots"], bots: ["With computer robots", "The best alliance with a person in it, without fouls."], solo: ["Solo", "Nobody on the other side."] }, BYS = { score: "Score", auto: "First period", both: "Both alliances together", points: "Points", pieces: "Pieces" }
const topAsk = q => send({ k: "top", ...q })
function topCard(m) {
    const q = { list: m.list, by: m.by, recent: m.recent, real: m.real, all: m.all, from: m.from }, bys = m.list === "games" || m.list === "bots" ? ["score", "auto", "both"] : ["points", "auto", "pieces"], tab = (a, v, text, on) => `<button data-a="${a}" data-v="${v}" class="${on ? "on" : ""}" aria-pressed="${!!on}">${text}</button>`
    const l = m.lines.map((x, i) => `<button data-a="open" data-n="${x.n}" class="${x.mine ? "mine" : ""}"><i>${m.from + i + 1}</i><b>${esc(x.names.join(" + "))}${x.star ? " *" : ""}${x.mine ? " (you)" : ""}</b><em>${x.v}</em><small>${[x.robot ? Top.robotName(x.robot) : x.side ?? "", Top.against(x), new Date(x.at).toLocaleDateString(), `game ${x.n}`].filter(Boolean).join(", ")}</small></button>`).join("")
    show4(`<h2>Top scores ${m.year}</h2><div class="row tabs">${Object.entries(LISTS).map(([k, v]) => tab("list", k, v[0], k === m.list)).join("")}</div><p><small>${LISTS[m.list][1]} Click a line to watch that match.</small></p><div class="row tabs">${bys.map(b => tab("by", b, BYS[b], b === m.by)).join("")}${tab("recent", "", "This week", m.recent)}${m.list === "players" ? tab("real", "", "Hide *", m.real) : ""}</div><div class="list tops">${l || "<p>Nobody yet. Play a full match and be the first!</p>"}</div><div class="row">${!m.all && m.total > 10 ? `<button data-a="all">Show all ${m.total}</button>` : ""}${m.all && m.from > 0 ? `<button data-a="up">Higher places</button>` : ""}${m.all && m.from + m.lines.length < m.total ? `<button data-a="down">Lower places</button>` : ""}${m.mine !== null && !m.lines.some(x => x.mine) ? `<button data-a="me">My place: ${m.mine + 1}</button>` : ""}<button data-a="x">Close</button></div>`, (a, b) => {
        const v = b.dataset.v; if (a === "open") { if (seat) return feed("Leave your spot first, then you can watch it."); return openReplay(+b.dataset.n) }
        topAsk(a === "list" ? { ...q, list: v, by: undefined, from: 0, all: false } : a === "by" ? { ...q, by: v, from: 0 } : a === "recent" ? { ...q, recent: !q.recent, from: 0 } : a === "real" ? { ...q, real: !q.real, from: 0 } : a === "all" ? { ...q, all: true, from: 0 } : a === "up" ? { ...q, from: Math.max(0, q.from - 50) } : a === "down" ? { ...q, from: q.from + 50 } : { ...q, all: true, mine: true })
    }); card.dataset.panel = "top"; card.querySelector(".mine")?.scrollIntoView({ block: "nearest" })
}
const HORN = () => { for (const [f, at, len] of [[294, 0, 0.35], [370, 0.02, 0.35], [440, 0.38, 0.35], [587, 0.76, 1.1], [440, 0.78, 1.1], [294, 0.8, 1.1]]) tone(f, at, len, "sawtooth", 0.1) }, CHIME = () => { for (const [f, at] of [[659, 0], [784, 0.13], [988, 0.26]]) tone(f, at, 0.25, "triangle", 0.2) }
/** One show for each match, at most. */
function party(n, big) { if (big < 2 || partied.has(n)) return; partied.add(n); if (big === 3) HORN(); else CHIME(); Top.confetti(Math.round((big === 3 ? 170 : 80) * (coarse ? 0.5 : 1)), stats.fps) }
/** In the card after a match: the place this result got. The server's answer comes a moment after the end. */
function showRank(n) { const box = $("#a-rank"), v = ranks.has(n) && Top.verdict(ranks.get(n)); if (!box || +box.dataset.n !== n || !v) return; box.className = "big" + v.big; box.innerHTML = `<b>${esc(v.head)}</b>${v.more.map(x => `<span>${esc(x)}</span>`).join("")}<button data-a="tops">Top scores</button>`; box.hidden = false; party(n, v.big) }
/** Someone took a first place: everyone in the hall hears it, and it is a show for everyone at that field. */
function fame(m) {
    const w = m.first.find(x => x.list === "games") ?? m.first.find(x => x.list === "players") ?? m.first[0], text = `${w.names.join(" + ")}: ${w.v} points`, what = w.list === "games" ? "NEW TOP GAME" : w.list === "solo" ? "NEW TOP SCORE, SOLO" : "NEW TOP SCORE"
    feed(`${what}! ${text}`); if (!m.here || (seat && seat !== "audience")) return // the players see it in their card
    $("#a-fame").innerHTML = `<b>${what}</b><span>${esc(text)}</span>`; $("#a-fame").hidden = false; setTimeout(() => { $("#a-fame").hidden = true }, 6000); party(m.n, 3)
}

// ---------- the match ----------
const elapsed = () => (st.game ? (serverNow() - st.game.startAt) / 1000 : -1), [T1, T2, T3] = [() => st.times[0], () => st.times[0] + st.times[1], () => st.times[0] + st.times[1] + st.times[2]]
const placing = () => !loading && isDriver(seat) && st.phase === "open" && !st.waiting && !mine()?.ready
const mayMove = () => { if (placing()) return "place"; const t = elapsed(); return !loading && !!st.game && !st.game.stopped && st.phase !== "result" && t >= 0 && (t < T1() || (t >= T2() && t < T3())) }
let cues = 0, finalSent = 0, told = null // told: the same rules, only to show what is going on
const banner = () => { if (!st.game || !["live"].includes(st.phase) || replay) return ""; if (told?.year !== here.year || told.n !== st.game.n) { told = rulesFor(here.year, st.times, ""); if (told) told.n = st.game.n } if (!told) return ""; told.extra = st.game.extra ?? ""; return told.banner(elapsed(), W.SPOTS[seat]?.alliance ?? null) }
function matchStart() { // the host's Synthesis runs the official match and its scoring; the others follow it
    const sys = WORLD.multiplayerSystem
    if (!simming() || loading || !sys?.isHost || !["countdown", "live"].includes(st.phase) || Match.startTime !== null) return
    const back = elapsed() > 1 ? [WORLD.scoreTracker.redScore, WORLD.scoreTracker.blueScore] : null
    Match.setMatchModeConfig({ ...Match.matchModeConfig, name: `FRC ${Y.title(here.year)}`, autonomousTime: T1(), teleopTime: st.times[2], endgameTime: Y.YEARS[here.year].endgame }); Match.start(st.game.startAt - offset, true, false)
    if (back) WORLD.scoreTracker.setAuthoritativeScore(...back); recorder.fullAt = 0
    rules = rulesFor(here.year, st.times, st.game.extra ?? ""); if (back) rules?.adopt(elapsed(), ...onField())
}
/** Everything the rules need to know. A piece held by a robot does not count. */
const kinds = new WeakMap(), iq = new THREE.Quaternion(), iv = new THREE.Vector3()
/** Where a robot takes pieces in, in the world. */
const intakeAt = o => { const i = o.intakePreferences, b = i?.deltaTransformation && WORLD.physicsSystem.getBody(o.mechanism.getBodyByNodeId(i.parentNode ?? o.rootNodeId)); if (!b) return null; const q = b.GetRotation(), p = b.GetPosition(), d = i.deltaTransformation; iv.set(d[12], d[13], d[14]).applyQuaternion(iq.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW())); return [p.GetX() + iv.x, p.GetY() + iv.y, p.GetZ() + iv.z] }
const seatOf = o => (o?.alliance ? o.alliance + o.station : null)
function onField() {
    const f = L.field(), P = WORLD.physicsSystem, bots = L.robots(), held = new Map(bots.flatMap(o => o.activeEjectables.map(b => [b.GetIndexAndSequenceNumber(), seatOf(o)]))), pieces = {}
    if (!kinds.has(f)) { const d = f.mirabufInstance.parser.assembly.data.parts, k = {}; for (const n of L.pieces()) { const part = [...n.parts].find(x => d.partInstances[x]); k[n.id] = d.partDefinitions[d.partInstances[part]?.partDefinitionReference]?.info?.name ?? "" } kinds.set(f, k) }
    for (const n of L.pieces()) { const id = f.mechanism.getBodyByNodeId(n.id), b = P.getBody(id); if (!b) continue; const p = b.GetCenterOfMassPosition(), v = b.GetLinearVelocity(); pieces[n.id] = { p: [p.GetX(), p.GetY(), p.GetZ()], v: Math.hypot(v.GetX(), v.GetY(), v.GetZ()), type: kinds.get(f)[n.id], held: held.get(id.GetIndexAndSequenceNumber()) ?? false, by: seatOf(P.getBodyAssociation(id)?.robotLastInContactWith) } }
    return [pieces, bots.map(o => ({ alliance: o.alliance, seat: seatOf(o), p: L.state(o).p, room: o.activeEjectables.length < (o.intakePreferences?.maxPieces ?? 1), take: intakeAt(o) }))]
}
let rules = null
setInterval(() => { // ten times a second, on the host's computer
    if (!rules || !simming() || loading || !WORLD.multiplayerSystem?.isHost || !L.field() || !st.game || st.game.stopped || !["live", "ending"].includes(st.phase)) return
    rules.manned = new Set(["red", "blue"].filter(a => st.people.some(p => p.seat === a + "human" && p.online)))
    const was = rules.extra, T = WORLD.scoreTracker, r = rules.step(elapsed(), ...onField())
    for (const m of r.move) {
        L.movePiece(m.id, m.to, true, m.v); const id = L.field().mechanism.getBodyByNodeId(m.id), P = WORLD.physicsSystem
        if (m.rest) P.lakerSleep(id); else { const a = P.getBodyAssociation(id); if (a) a.robotLastInContactWith = null }
    }
    const sum = new Map(); for (const s of r.score) { const k = s.alliance + s.why + s.by; sum.set(k, { ...s, points: (sum.get(k)?.points ?? 0) + s.points, n: (sum.get(k)?.n ?? 0) + 1 }) }
    for (const s of sum.values()) { T.addPoints(s.alliance, s.points); report(s.why + (s.n > 1 ? ` x${s.n}` : ""), { a: s.alliance, by: s.by, pts: s.points, n: s.n, kind: s.kind }) } if (!sum.size && rules.extra !== was) report("")
}, 100)
{ // tell everyone why the score changed; a robot can get one foul per 5 seconds, not one every half second as Synthesis does
    const T = WORLD.scoreTracker, foul = T.robotPenalty.bind(T), last = new WeakMap()
    var report = (why, who) => { if (WORLD.multiplayerSystem?.isHost && ws?.readyState === 1) ws.send(Str.note({ k: "score", red: T.redScore, blue: T.blueScore, t: st.game ? Math.round(serverNow() - st.game.startAt) : 0, why, who, extra: rules?.extra })) }
    T.robotPenalty = (robot, n, why, tell) => { const now = performance.now(); if (now - (last.get(robot) ?? -1e9) < 5000) return; last.set(robot, now); foul(robot, n, why, tell); report(`Foul on ${W.SPOTS[who(robot)?.seat]?.label ?? "a robot"}`) }
}
const who = o => (o === L.robot ? mine() : bots().find(b => b.seat === o.alliance + o.station) ?? st.people.find(p => p.id === o.nameOverride)) // a computer robot has the name of the computer that runs it
function cue() {
    if (!st.game || st.phase === "result") return; const t = elapsed(), marks = [-3, -2, -1, 0, T1(), T2(), T3() - Y.YEARS[here.year].endgame, T3()]
    let n = 0; while (n < marks.length && t >= marks[n]) n++
    if (n > cues) { if (t - marks[n - 1] < 1.5) [SOUND.tick, SOUND.tick, SOUND.tick, SOUND.start, SOUND.pause, SOUND.teleop, SOUND.warn, SOUND.end][n - 1](); cues = n }
    $("#a-count").textContent = t < 0 && t > -4 ? Math.ceil(-t) : t >= 0 && t < 1 ? "GO!" : ""
}

/** Before the match every driver may move the robot inside its own starting area: may it go further in this direction? */
function inArea(dx, dz) {
    const s = L.state(L.robot), a = W.SPOTS[seat]; if (!s || !a) return false; const out = Math.abs(s.p[0]), dOut = dx * a.side, z = s.p[2] - a.z, [near, far] = Y.YEARS[here.year].area
    return !((out > far && dOut > 0.2) || (out < near && dOut < -0.2) || (z > 0.5 && dz > 0.2) || (z < -0.5 && dz < -0.2))
}
let strayed = 0
function stayInArea() { // pushed far out by someone else: put back
    if (mode !== "drive" || loading || !L.robot || st.phase !== "open") return; const s = L.state(L.robot), a = W.SPOTS[seat]; if (!s || !a) return
    const [near, far] = Y.YEARS[here.year].area; if (s.p[0] * a.side < near - 0.75 || s.p[0] * a.side > far + 0.6 || Math.abs(s.p[2] - a.z) > 1.1) { if (++strayed > 15) { strayed = 0; L.robot.setObjectPosition({ pos: [a.x, 0.12, a.z], yaw: L.heading(s) }) } } else strayed = 0
}
// ---------- the host sends pictures of the field ----------
const recorder = new Str.Recorder(), SLOT = { blue1: 1, blue2: 2, blue3: 3, red1: 4, red2: 5, red3: 6 }
function capture() {
    if (!simming() || loading || !WORLD.multiplayerSystem?.isHost || !L.field() || ws?.readyState !== 1 || ws.bufferedAmount > 200e3) return
    const f = L.field(), part = (o, id, i) => { const b = WORLD.physicsSystem.getBody(o.mechanism.getBodyByNodeId(id)); if (!b) return null; const p = b.GetPosition(), a = [p.GetX(), p.GetY(), p.GetZ()], q = b.GetRotation(); return [i, a, [q.GetX(), q.GetY(), q.GetZ(), q.GetW()]] }
    const pieces = L.pieces().map(n => n.id), things = Array.from({ length: Math.ceil(pieces.length / PART) }, (_, k) => ({ slot: k && k + 7, parts: pieces.slice(k * PART, (k + 1) * PART).map((id, i) => part(f, id, i)).filter(Boolean) })), robots = []
    for (const o of L.robots()) { const p = who(o), slot = SLOT[p?.seat]; if (!slot) continue; const nodes = [...o.mirabufInstance.parser.rigidNodes.keys()]; things.push({ slot, parts: nodes.map((id, i) => part(o, id, i)).filter(Boolean) }); robots.push({ slot, robot: p.robot, name: p.name, seat: p.seat, nodes, root: o.getRootNodeId ? o.mirabufInstance.parser.rootNode : nodes[0] }) }
    const t = serverNow(), was = recorder.fullAt, pic = recorder.picture(t, things); if (recorder.fullAt !== was || !recorder.sent) { recorder.sent = true; ws.send(Str.note({ k: "cast", t0: t, robots, pieces })) } if (pic) ws.send(pic)
}
// ---------- human player ----------
const myStation = () => !Y.YEARS[here.year]?.human ? null : ["red", "blue"].find(a => seat?.startsWith(a) && K.feeder(st.people, a)?.id === me.id) ?? null
const teleop = () => { const t = elapsed(); return st.phase === "live" && t >= T2() && t < T3() }
/** What the human player can do this year: a row of buttons for each place. */
const DOES = Y.YEARS[PAGE_YEAR].human?.does ?? [], ACTS = DOES.flatMap(([, l], i) => l.map(([type]) => [type, i]))
/** Two shelves or stations as this person sees them, left one first. In 2023 the human player looks along the field from behind the shelves, the driver from the other end. */
const sides = a => PAGE_YEAR === 2023 ? (((isHuman(seat) ? -K.SUB[a] : K.SUB[a]) > 0 ? ["inner", "outer"] : ["outer", "inner"])) : W.SPOTS[a + "human"].eye[0] > 0 ? ["outer", "inner"] : ["inner", "outer"] // other years: inner is at -z
const humanBox = $("#a-human"), humanSays = t => { humanBox.querySelector("p").textContent = t; clearTimeout(humanSays.t); if (t) humanSays.t = setTimeout(() => { humanBox.querySelector("p").textContent = "" }, 3500) }
const ask2place = (type, i) => { const a = myStation(); if (a && teleop()) send({ k: "place", type, shelf: sides(a)[i] }) }
{ let n = 0; humanBox.innerHTML = `<b></b>${DOES.map(([place, l], i) => `<div><span>${place}</span>${l.map(([t, word]) => `<button data-t="${t}" data-i="${i}"><kbd>${++n}</kbd> ${word}</button>`).join("")}</div>`).join("")}<p role="status"></p>` }
humanBox.onclick = e => { const b = e.target.closest("button"); if (b) { ask2place(b.dataset.t, +b.dataset.i); b.blur() } }
// a driver may have both: the arm heights on 1 to 5, and the human player's shelves then on 6 to 9
const heightsOn = () => mode === "drive" && !!D.heights, shelfKey = n => n + (heightsOn() ? 5 : 0)
for (let n = 0; n < 9; n++) D.onPress("Digit" + (n + 1), () => { if (heightsOn() && n < 5) return D.toHeight(n); const a = ACTS[n - (heightsOn() ? 5 : 0)]; if (a) ask2place(...a) })
// ---------- arm heights: a row of buttons, for robots whose file names some ----------
const heightBox = $("#a-heights"); let heightKey = "", heightTold = false; heightBox.onpointerdown = e => { const b = e.target.closest("button"); if (b) { e.preventDefault(); D.toHeight(+b.dataset.n) } }
function drawHeights() {
    const h = mode === "drive" && !replay && st.phase !== "open" ? D.heights : null, key = h ? h.now + h.list.map(x => x.name).join() : ""; if (key === heightKey) return; heightKey = key; heightBox.hidden = !h
    if (h && !heightTold) { heightTold = true; feed("Keys 1 to " + h.list.length + " move the arm by themselves. Back up a little before you raise it, and fold it before you drive far.") }
    if (h) heightBox.innerHTML = h.list.map((x, i) => `<button data-n="${i}" class="${h.now === i ? "on" : ""}"><kbd>${i + 1}</kbd> ${esc(x.name)}</button>`).join("")
}
function drawHuman() {
    humanBox.querySelectorAll("kbd").forEach((k, i) => { const t = String(shelfKey(i + 1)); if (k.textContent !== t) k.textContent = t })
    document.body.classList.toggle("a-hands", isHuman(seat))
    const a = !replay && st.game && ["live", "countdown"].includes(st.phase) ? myStation() : null; if (humanBox.hidden !== !a) humanBox.hidden = !a; if (!a) return
    const title = isHuman(seat) ? "Your station" : "Human player station", on = teleop(); if (humanBox.firstChild.textContent !== title) humanBox.firstChild.textContent = title
    for (const b of humanBox.querySelectorAll("button")) { if (b.disabled !== !on) b.disabled = !on; const hide = b.dataset.t === "amp" && !isHuman(seat); if (b.hidden !== hide) b.hidden = b.parentNode.hidden = hide } // for a driver the amplifier goes on by itself
}
const PLACED = { fuel: "Fuel is on its way", note: "A note is on its way", coral: "A coral is on its way", amp: "Your speaker is amplified" }
/** On the host's computer: what a human player asked for. Everybody sees it, because the host owns pieces nobody touches. Gives the reason when it cannot be done. */
function handle(m) {
    if (!simming() || loading || !WORLD.multiplayerSystem?.isHost || !L.field()) return "The field is not ready."
    if (m.type === "amp") return rules?.amplify?.(m.alliance) ?? null
    if (["fuel", "note", "coral"].includes(m.type)) { const g = m.type === "fuel" ? sendFuel(...onField(), m.alliance) : handOut(here.year, ...onField(), m.alliance, m.type === "coral" ? (m.shelf === "inner" ? -1 : 1) : 0); for (const x of g.move) L.movePiece(x.id, x.to, true, x.v); return g.why }
    const c = K.choose(L.pieceStates(), m); if (c.id) L.movePiece(c.id, c.to, true); return c.why
}
const placePiece = m => send({ k: "placed", by: m.by, type: m.type, why: handle(m) ?? undefined })

// ---------- bumpers in the alliance's colour, for the robots on this computer's own field ----------
const bands = new Map() // robot object -> its band, or null while it is made
function drawBands(on) {
    const list = on ? L.robots() : []; for (const [o, b] of bands) if (!list.includes(o)) { bands.delete(o); b?.drop() }
    for (const o of list) {
        const b = bands.get(o); if (b) { if ((b.visible = rootPose(o))) { b.position.copy(bp); b.quaternion.copy(bq) } continue }
        const p = b === undefined && who(o); if (p?.robot) { bands.set(o, null); S.bumperBand(o === L.robot ? me.robot : p.robot, o.alliance).then(b => { if (bands.has(o)) { bands.set(o, b); W.root.add(b) } else b.drop() }, () => {}) }
    }
}
// ---------- computer robots: the host's computer runs them ----------
const computers = new Map() // seat -> { o, bot, next }
let putting = false, botsAt = {}, told2 = "", lastGift = 0
/** The robots on the field are the ones the server wants there: puts missing ones on and takes others off. */
async function tendBots() {
    if (!simming() || loading || !WORLD.multiplayerSystem?.isHost || !L.field()) { told2 = ""; return }
    if (putting) return; putting = true; const run = joinRun, ok = () => run === joinRun && !loading && WORLD.multiplayerSystem?.isHost && L.field()
    try {
        for (const [s, c] of computers) if (!bots().some(b => b.seat === s) || !WORLD.sceneRenderer.sceneObjects.has(c.o.id)) { computers.delete(s); WORLD.multiplayerSystem.unregisterOwnSceneObject(c.o.id); WORLD.sceneRenderer.removeSceneObject(c.o.id) }
        for (const b of bots()) {
            if (computers.has(b.seat)) continue; const a = W.SPOTS[b.seat], at = st.phase !== "open" ? botsAt[b.seat] : null, bytes = await S.robotBytes(b.robot); if (!ok() || !bots().some(x => x.seat === b.seat)) return
            const o = await L.addRobotFile(b.robot, bytes, { alliance: a.alliance, station: a.station, pos: at ? [at.x, 0.15, at.z] : [a.x, 0.12, a.z], yaw: at ? at.h : a.yaw }); if (!ok()) return
            const bot = new Bot({ year: here.year, alliance: a.alliance, station: a.station }), out = bot.out, live = f => () => (matchOn() ? f() : 0)
            const inputs = { arcadeDrive: live(() => out.drive), arcadeTurn: live(() => out.turn), tankLeft: live(() => out.drive + out.turn), tankRight: live(() => out.drive - out.turn), swerveForward: live(() => out.drive), swerveTurn: live(() => -out.turn), swerveStrafe: () => 0, intake: live(() => out.intake), eject: live(() => out.eject) }
            L.Input.setBrainIndexSchemeMapping(o.brain.brainIndex, { schemeName: "Computer " + b.seat, descriptiveName: "Computer", customized: false, usesGamepad: false, usesTouchControls: false, supportedDrivetrains: ["Arcade", "Tank", "Swerve", "Mecanum"], inputs: Object.entries(inputs).map(([inputName, getValue]) => ({ inputName, getValue })) })
            computers.set(b.seat, { o, bot, next: 0, fallen: 0 })
        }
    } catch (e) { console.warn("computer robot", e?.message ?? e) } finally { putting = false }
    if (ok()) { const on = [...computers.keys()].sort(), say = on.join() + st.phase + bots().every(b => b.loaded); if (say !== told2 && (on.length || told2)) { told2 = say; send({ k: "bots", on }) } }
}
setInterval(tendBots, 300)
// 2023: the middle robot starts right in front of the charge station, and most robots cannot climb it. Without a word it looks as if the robot did not work.
let stationTold = 0
setInterval(() => { const g = st.game?.n; if (here.year !== 2023 || mode !== "drive" || !g || g === stationTold || !["countdown", "live"].includes(st.phase) || !L.robot) return; const q = L.state(L.robot)?.p; if (!q) return; stationTold = g; if (Math.abs(q[2] + 1.26) < 1.6 && Math.abs(q[0]) > 5.2) feed("The charge station is right in front of you, and most robots cannot climb it. Drive around it.") }, 500)
const matchOn = () => { const t = elapsed(); return !!st.game && !st.game.stopped && st.phase !== "result" && t >= 0 && (t < T1() || (t >= T2() && t < T3())) }
setInterval(() => { // they decide ten times a second
    if (!computers.size || !matchOn() || !simming() || !WORLD.multiplayerSystem?.isHost || !L.field()) return
    const t = elapsed(), all = L.robots().map(o => ({ o, s: L.state(o) })).filter(x => x.s), [list] = onField(), pieces = Object.entries(list).map(([id, q]) => ({ id, p: q.p, held: q.held }))
    for (const c of computers.values()) {
        const x = all.find(x => x.o === c.o); if (!x) continue; const { s, o } = x, held = o.activeEjectables.length, up = 1 - 2 * (s.q[0] ** 2 + s.q[2] ** 2)
        const off = offField(s); c.fallen = off ? c.fallen + LEVEL.think / 1000 : 0
        if (c.fallen > 2.5 || (c.bot.wedged > 14 && up > 0.6)) { // thrown off the floor or wedged; a tipped one stays down like everybody's: back to its start, if nobody stands there
            const a = W.SPOTS[o.alliance + o.station]; if (!all.some(y => y.o !== o && Math.hypot(y.s.p[0] - a.x, y.s.p[2] - a.z) < 1.3)) { c.fallen = c.bot.wedged = 0; c.bot.job = null; c.resets = (c.resets ?? 0) + 1; o.setObjectPosition({ pos: [a.x, 0.15, a.z], yaw: a.yaw }); continue }
        }
        c.bot.think(t, { p: [s.p[0], s.p[2]], h: L.heading(s) + D.frontOf(o), v: Math.hypot(s.v[0], s.v[2]) + Math.abs(s.w[1]) * 0.15, held, room: held < (o.intakePreferences?.maxPieces ?? 1) }, { pieces, robots: all.filter(y => y.o !== o).map(y => ({ id: y.o.id, p: [y.s.p[0], y.s.p[2]], alliance: y.o.alliance })) })
    }
    // an alliance without any person: its human player station works by itself too. In 2024 and 2025 the stations do that anyway.
    if (teleop() && t - lastGift > 6) { lastGift = t; for (const a of ["red", "blue"]) if (!K.feeder(st.people, a)) {
        if (here.year === 2026 && all.some(x => x.o.alliance === a && Math.hypot(x.s.p[0] - W.SPOTS[a + "human"].side * 7, x.s.p[2] - W.SPOTS[a + "human"].z) < 1.3)) handle({ type: "fuel", alliance: a }); if (here.year === 2023) handle({ type: Math.random() < 0.5 ? "cone" : "cube", alliance: a, shelf: Math.random() < 0.5 ? "inner" : "outer" })
    } } else if (t < lastGift) lastGift = 0
}, LEVEL.think)

let homes = {}, lost = 0, missing = 0
setInterval(() => { if (simming()) for (const o of L.robots()) { const q = o.intakePreferences, most = Y.YEARS[here.year].carry; if (q && most && (q.maxPieces ?? 1) > most) q.maxPieces = most } }, 500) // no robot may hold more than the game allows
setInterval(() => { // once a second
    if (simming() && !loading && WORLD.multiplayerSystem && L.field()) {
        const s = L.robot && L.state(L.robot), pieces = L.pieceStates(); if (s) backAt = { x: s.p[0], z: s.p[2], h: L.heading(s) + D.frontOf(L.robot), pieces }; else if (engine) backAt = { pieces }
        for (const o of L.robots()) { const b = o !== L.robot && bots().find(b => b.seat === o.alliance + o.station), q = b && L.state(o); if (q) botsAt[b.seat] = { x: q.p[0], z: q.p[2], h: L.heading(q) + D.frontOf(o) } } // if this computer has to take over
        if (!st.game) botsAt = {}
        // a piece that ends up off the field goes back to where it started
        if (WORLD.multiplayerSystem.isHost) for (const [id, p] of Object.entries(pieces)) { if (Math.abs(p[0]) > 10.4 || Math.abs(p[2]) > 6 || p[1] < -0.5) { if (homes[id]) L.movePiece(id, homes[id]) } else homes[id] ??= p }
    }
    // the server is the judge: if it does not see us on the field for 4 seconds, the connection is dead even if it looks open here
    lost = simming() && !loading && seat && ws?.readyState === 1 && mine() && !mine().loaded ? lost + 1 : 0
    if (simming() && !loading && seat && (!WORLD.multiplayerSystem || lost > 4) && ws?.readyState === 1) { lost = 0; feed("The field connection dropped. Going back..."); joinField(true) }
    // a driver whose robot is on the field according to the server, but not on this screen for 10 seconds, would be an invisible opponent: fetch everything again
    const should = seatHolders().filter(p => isDriver(p.seat) && p.loaded).length
    missing = mode === "drive" && !loading && WORLD.multiplayerSystem && !["ending", "result"].includes(st.phase) && L.robots().length < should ? missing + 1 : 0
    // the host waits longer: if everybody rejoined in the same second, nobody would be left to hand out the field
    if (missing > (WORLD.multiplayerSystem?.isHost ? 20 : 10)) { missing = -20; console.warn("a robot is missing here, joining again"); joinField(true) }
    if (WORLD.multiplayerSystem?.isHost && st.phase === "ending" && finalSent !== st.game?.n) { const n = (finalSent = st.game.n); setTimeout(() => st.game?.n === n && send({ k: "final", red: WORLD.scoreTracker.redScore, blue: WORLD.scoreTracker.blueScore }), [2023, 2026].includes(here.year) ? 3700 : 1500) }
    const s = stats; const secs = (performance.now() - s.t) / 1000; s.fps = Math.round(s.frames / secs); s.speed = Math.round((s.steps / 60 / secs) * 100); s.t = performance.now(); s.frames = s.steps = 0; draw()
}, 1000)
/** A robot that is over the wall goes back to its start. A tipped robot stays down: only its partners can push it up again (Rich, 2026-12-26). */
const offField = s => s.p[1] > 0.9 || s.p[1] < -0.3 || Math.abs(s.p[0]) > 8.8 || Math.abs(s.p[2]) > 4.6
let outside = 0; setInterval(() => { const s = mode === "drive" && !loading && L.robot && ["countdown", "live"].includes(st.phase) && L.state(L.robot); outside = s && offField(s) ? outside + 1 : 0; if (outside % 8 === 2) feed("Your robot is off the field. Press the Back to your start button.") }, 1000)
function backToStart() { const o = L.robot, s = o && L.state(o); if (!s || !mayMove()) return
    if (offField(s)) { const a = W.SPOTS[seat], free = [0, 1.2, -1.2, 2.4, -2.4].map(d => a.z + d).find(z => Math.abs(z) < 3.6 && !L.robots().some(r => r !== o && Math.hypot(L.state(r).p[0] - a.x, L.state(r).p[2] - z) < 1.1)) ?? a.z; o.setObjectPosition({ pos: [a.x, 0.15, free], yaw: a.yaw }); return } // over the wall or on top of something: no way back by driving
}

// ---------- the loop: arena driving, spots, sending ----------
const stats = { t: performance.now(), frames: 0, steps: 0, fps: 0, speed: 0 }; { const u = WORLD.physicsSystem.update; WORLD.physicsSystem.update = dt => { u(dt); stats.steps++ } }
const v = { f: 0, s: 0, w: 0 }; let lastTick = performance.now(), lastPose = 0
setInterval(() => {
    const now = performance.now(), dt = Math.min(0.1, (now - lastTick) / 1000); lastTick = now
    D.readPad(); cue(); capture(); stayInArea(); if (!entered) return
    if (mode === "arena" && !replay && !watching && card.hidden) {
        const sway = own.puppet && !/laker-reach|dozer|Everybot/.test(me.robot), a = 1 - Math.exp(-dt * 6); v.f += (D.sticks.forward() * 4.4 - v.f) * a; v.s += ((sway ? D.sticks.strafe() : 0) * 4 - v.s) * a; v.w += (D.sticks.turn(sway) * -2.4 - v.w) * a
        if (Math.abs(v.f) + Math.abs(v.s) + Math.abs(v.w) > 0.01) { own.h += v.w * dt; const s = Math.sin(own.h), c = Math.cos(own.h); own.x += (s * v.f + c * v.s) * dt; own.z += (c * v.f - s * v.s) * dt; const [x0, x1, z0, z1] = here.slot === null ? [13.2, 58, -(Math.max(W.nextFree, ...(here.rows ?? []).map(f => f.slot)) + 3.4) * W.STEP, past().length * W.STEP + 14] /* invisible walls: up to three fields past the last one that is open */ : [13.1, 27, -13, 13]; own.x = Math.max(x0, Math.min(x1, own.x)); own.z = Math.max(z0, Math.min(z1, own.z)); own.place(); moved = true }
        const spot = (here.slot === null ? W.allPads() : [...Object.values(W.spots), W.exit]).find(s => s.inside(own.x, own.z))
        if (!spot) { dwell = null; own.usedPad = null } else if (dwell?.spot !== spot) dwell = { spot, t: now }
        else if (now - dwell.t > 170 && now > sitTry && own.usedPad !== spot) {
            if (spot.top) { own.usedPad = spot; topAsk({ list: "games" }) } else if (spot.leave) { sitTry = now + 2500; go2(null) } else if (spot.year) { sitTry = now + 4000; go2(null, spot.year) } else if (spot.game) { own.usedPad = spot; offerReplay(spot.game) } else if (spot.enter != null) { own.usedPad = spot; sitTry = now + 1500; go2(spot.enter) } else if (spot.dialog) { own.usedPad = spot; robotRoom() } else if (spot.robot) { own.usedPad = spot; if (spot.robot !== me.robot) { setRobot(spot.robot); feed(`You are now driving ${loaners().find(l => l[1] === spot.robot)[0]}`) } }
            else { sitTry = now + 2500; send({ k: "sit", seat: Object.keys(W.spots).find(s => W.spots[s] === spot) }) }
        }
    }
    if (moved && now - lastPose > 100 && mode === "arena" && !replay) { lastPose = now; moved = false; send({ k: "pose", x: +own.x.toFixed(2), z: +own.z.toFixed(2), h: +own.h.toFixed(2) }) }
}, 33)

// ---------- cameras ----------
const look = { x: 0, z: 0 }, smooth = { x: W.LAND.x, z: W.LAND.z, h: W.LAND.h }, drone = { x: 0, y: 7, z: 12, yaw: Math.PI, pitch: -0.5 }, fwd = new THREE.Vector3(), eye = new THREE.Vector3(), snap = () => Object.assign(smooth, { x: own.x, z: own.z, h: own.h })
function robotEye(c, p, q, pup) { // a camera on the front of the robot, a little above the bumper
    const x = pup.frontIsX, half = (x ? pup.size.x : pup.size.z) / 2, up = Math.max(0.35, Math.min(0.75, pup.size.y * 0.55))
    eye.set(pup.middle.x + (x ? half + 0.03 : 0), pup.bounds.min.y + up, pup.middle.z + (x ? 0 : half + 0.03)).applyQuaternion(q).add(p); fwd.set(x ? 1 : 0, -0.16, x ? 0 : 1).applyQuaternion(q)
    c.position.copy(eye); c.up.set(0, 1, 0).applyQuaternion(q); c.lookAt(eye.x + fwd.x, eye.y + fwd.y, eye.z + fwd.z); c.up.set(0, 1, 0); c.updateMatrixWorld()
}
const bp = new THREE.Vector3(), bq = new THREE.Quaternion()
const rootPose = o => { const b = WORLD.physicsSystem.getBody(o.getRootNodeId()); if (!b) return false; const p = b.GetPosition(); bp.set(p.GetX(), p.GetY(), p.GetZ()); const q = b.GetRotation(); bq.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW()); return true }
function fly(dt) { const k = dt * 7; drone.yaw -= D.sticks.turn(true) * dt * 1.6; const s = Math.sin(drone.yaw), c = Math.cos(drone.yaw), f = D.sticks.forward(), l = D.sticks.strafe(); drone.x += (s * f + c * l) * k; drone.z += (c * f - s * l) * k; drone.y += f * Math.sin(drone.pitch) * k * 0.8; const z0 = here.slot === null && !replay ? own.z : 0; drone.x = Math.max(-22, Math.min(40, drone.x)); drone.z = Math.max(z0 - 40, Math.min(z0 + 40, drone.z)); drone.y = Math.max(0.4, Math.min(16, drone.y)); cam.position.set(drone.x, drone.y, drone.z); const p = Math.cos(drone.pitch); cam.lookAt(drone.x + s * p, drone.y + Math.sin(drone.pitch), drone.z + c * p) }
function stationView(s, at, dt) { const a = 1 - Math.exp(-dt * 3), tx = at ? at[0] : 0, tz = at ? at[1] : s.z; look.x += (tx * 0.55 - look.x) * a; look.z += ((tz + s.z * 0.4 - 1) * 0.5 - look.z) * a; cam.position.set(...s.eye); cam.lookAt(Math.max(-5, Math.min(5, look.x)), 0.25, look.z) }
{ let d = null; const c = sr._renderer.domElement; c.style.touchAction = "none"; c.addEventListener("pointerdown", e => { document.activeElement?.blur?.(); if (watching || replay || mode === "manage" || mode === "audience") d = [e.pointerId, e.clientX, e.clientY] }); c.addEventListener("click", e => { if (mode === "arena" && entered && here.slot === null && !replay && !watching && card.hidden && W.hitsTop((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, cam)) topAsk({ list: "games" }) }); addEventListener("pointermove", e => { if (d?.[0] !== e.pointerId) return; drone.yaw -= (e.clientX - d[1]) * 0.005; drone.pitch = Math.max(-1.45, Math.min(0.6, drone.pitch - (e.clientY - d[2]) * 0.004)); d[1] = e.clientX; d[2] = e.clientY }); addEventListener("pointerup", () => { d = null }) }
sr._cameraControls.update = dt => {
    stats.frames++; dt = Math.min(dt || 0.016, 0.1); W.animate(performance.now() / 1000); for (const o of visitors.values()) o.follow(dt)
    const drawnField = !simming() || loading; if (fieldModel) fieldModel.group.visible = drawnField && !(simming() && L.field()) && !(coarse && here.slot === null && !replay)
    live.on = drawnField && !replay; if (replay) replayFrame(dt); else if (drawnField) live.draw(Math.min(serverNow() - 280, live.tracks.newest)); else live.show(false)
    drawBands(simming() && !loading)
    if (replay) replayCamera(dt)
    else if (mode === "drive") {
        const s = W.SPOTS[seat], ok = L.robot && robotSize && rootPose(L.robot)
        if (view === "robot" && ok) robotEye(cam, bp, bq, robotSize); else stationView(s, ok ? [bp.x, bp.z] : null, dt)
    } else if (mode === "human") { const e = W.SPOTS[seat].eye; cam.position.set(...e); const [lx, lz] = Y.YEARS[here.year].human.look; cam.lookAt(e[0] * lx, 0.3, e[2] * lz) }
    else if (watching || mode === "manage" || mode === "audience") fly(dt)
    else { const a = 1 - Math.exp(-dt * 8); smooth.x += (own.x - smooth.x) * a; smooth.z += (own.z - smooth.z) * a; smooth.h += Math.atan2(Math.sin(own.h - smooth.h), Math.cos(own.h - smooth.h)) * a * 0.6; const s = Math.sin(smooth.h), c = Math.cos(smooth.h); cam.position.set(smooth.x - 3.4 * s, 2.3, smooth.z - 3.4 * c); cam.lookAt(smooth.x + 2.2 * s, 0.9, smooth.z + 2.2 * c) }
    cam.updateMatrixWorld()
}
// the small picture from the robot's camera, on the driver station's screen
const pipCam = new THREE.PerspectiveCamera(70, 16 / 9, 0.05, 120), pipRT = new THREE.WebGLRenderTarget(coarse ? 320 : 416, coarse ? 180 : 234, { samples: 2 }), pipScene = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), pipBox = $("#a-pip"); let pipN = 0
pipScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: pipRT.texture, depthTest: false, toneMapped: false })))
{
    const comp = sr._composer, render = comp.render.bind(comp), R = sr._renderer
    comp.render = dt => {
        const want = !window.arena?.nopip && mode === "drive" && !loading && L.robot && robotSize && rootPose(L.robot)
        if (want && pipN++ % (stats.fps && stats.fps < 35 ? 4 : 2) === 0) {
            const keep = [R.autoClear, R.shadowMap.needsUpdate]; R.shadowMap.needsUpdate = false; R.autoClear = true
            if (view === "robot") { pipCam.position.set(...W.SPOTS[seat].eye); pipCam.lookAt(look.x, 0.25, look.z); pipCam.updateMatrixWorld() } else robotEye(pipCam, bp, bq, robotSize)
            const far = W.root.visible; if (coarse) W.root.visible = false; R.setRenderTarget(pipRT); R.render(sr.scene, pipCam); R.setRenderTarget(null); W.root.visible = far; [R.autoClear, R.shadowMap.needsUpdate] = keep
        }
        render(dt); if (pipBox.hidden === !!want) pipBox.hidden = !want; if (!want) return
        const b = pipBox.getBoundingClientRect(), H = innerHeight, ac = R.autoClear; R.autoClear = false; R.setScissorTest(true); R.setScissor(b.left, H - b.bottom, b.width, b.height); R.setViewport(b.left, H - b.bottom, b.width, b.height); R.render(pipScene, flat); R.setScissorTest(false); R.setViewport(0, 0, innerWidth, H); R.autoClear = ac
    }
}
const swapView = () => { if (mode !== "drive") return; view = view === "robot" ? "station" : "robot"; pipBox.firstChild.textContent = view === "robot" ? "Driver station" : "Robot camera" }; pipBox.onclick = swapView

// ---------- replays ----------
async function openReplay(n) {
    if (seat) return; if (here.slot !== null) { go2(null); await until(() => here.slot === null, 5000, "still at a field").catch(() => {}) } const g0 = games.find(g => g.n === n), y = g0?.year ?? here.year; if (y !== here.year) return feed(`That game was played in ${y}: go through that door first`)
    hideCard(); hint("Loading the replay...")
    try {
        const [meta, rec] = await Promise.all([ask(`games/${n}.json`), ask(`games/${n}.rec`)]).then(async ([a, b]) => { if (!a.ok || !b.ok) throw new Error("not found"); return [await a.json(), Str.readRecording(await b.arrayBuffer())] })
        if (!rec.pictures.length) throw new Error("empty"); if (seat) return
        if (replay) closeReplay(); live.show(false); const s = new Show(); for (const p of rec.pictures) s.tracks.add(p)
        const first = rec.pictures[0].time, start = Math.max(first, meta.startAt - 1500), end = Math.max(rec.pictures.at(-1).time, start + 1)
        own.visible = false; const k = past().findIndex(g => g.n === n); replay = { n, slot: k < 0 ? -1 : k - past().length, meta, show: s, casts: rec.notes.filter(x => x.k === "cast").map(c => ({ ...c, robots: c.robots.map(r => ({ ...r, name: meta.players.find(p => p.seat === r.seat)?.name ?? r.name ?? "" })) })), start, end, t: start, playing: true, speed: 1, view: "drone" }; homePieces(); Object.assign(drone, { x: 0, y: 8.5, z: 11.5, yaw: Math.PI, pitch: -0.62 }); for (const s of [...Object.values(W.spots), W.exit]) s.on = false; for (const v of visitors.values()) v.visible = false; rowNow()
        $("#a-replay").hidden = false; $("#a-replay [data-a=play]").textContent = "Pause"; $("#a-replay select").value = "1"
        $("#a-replay [data-view]").innerHTML = `<option value="drone">Drone</option><option value="s-blue2">Blue drivers</option><option value="s-red2">Red drivers</option>` + meta.players.filter(p => isDriver(p.seat)).map(p => `<option value="f-${p.seat}">Behind ${esc(p.name)}</option><option value="r-${p.seat}">${esc(p.name)}'s robot camera</option>`).join(""); draw()
    } catch (e) { console.warn(e); feed(`Game ${n} could not be opened`) }
}
function closeReplay(back = true) { if (!replay) return; const z = -replay.slot * W.STEP; replay.show.clear(); replay = null; $("#a-replay").hidden = true; homePieces(); live.show(true); own.visible = !seat; for (const v of visitors.values()) v.visible = true; if (back && here.slot === null) { Object.assign(own, { x: W.LAND.x, z, h: Math.PI }); own.place(); snap(); moved = true } own.usedPad = W.allPads().find(s => s.inside(own.x, own.z)) ?? null; rowNow(); if (st.phase) onState(st) }
function replayFrame(dt) {
    const r = replay; if (r.playing) { r.t += dt * 1000 * r.speed; if (r.t >= r.end) { r.t = r.end; r.playing = false; $("#a-replay [data-a=play]").textContent = "Again" } }
    let c = r.casts[0]; for (const x of r.casts) if (x.time <= r.t) c = x; if (c && c !== r.cast) { r.cast = c; r.show.setCast(c) }
    r.show.draw(r.t); const i = $("#a-replay input"); if (document.activeElement !== i || r.playing) i.value = ((r.t - r.start) / (r.end - r.start)) * 1000
}
function replayCamera(dt) {
    const r = replay, [kind, s] = r.view.split("-"), x = [...r.show.robots.values()].find(y => y.info.seat === s)
    if (kind === "s") return stationView(W.SPOTS[s], null, dt); if (kind === "r" && x?.q && x.puppet) return robotEye(cam, x.p, x.q, x.puppet)
    if (kind === "f" && x?.at) { fwd.set(x.puppet.frontIsX ? 1 : 0, 0, x.puppet.frontIsX ? 0 : 1).applyQuaternion(x.q); const h = Math.atan2(fwd.x, fwd.z), a = 1 - Math.exp(-dt * 5); r.h ??= h; r.h += Math.atan2(Math.sin(h - r.h), Math.cos(h - r.h)) * a; cam.position.set(x.at[0] - 3 * Math.sin(r.h), 2.1, x.at[1] - 3 * Math.cos(r.h)); return cam.lookAt(x.at[0], 0.5, x.at[1]) }
    fly(dt)
}
{ const b = $("#a-replay"), play = b.querySelector("[data-a=play]"); play.onclick = () => { if (!replay) return; if (replay.t >= replay.end) replay.t = replay.start; replay.playing = !replay.playing; play.textContent = replay.playing ? "Pause" : "Play"; play.blur() }; b.querySelector("[data-a=close]").onclick = closeReplay; b.querySelector("input").oninput = e => { if (replay) { replay.t = replay.start + (e.target.value / 1000) * (replay.end - replay.start); if (!replay.playing) play.textContent = "Play" } }; const [sp, vw] = b.querySelectorAll("select"); sp.onchange = () => { replay.speed = +sp.value; sp.blur() }; vw.onchange = () => { replay.view = vw.value; replay.h = undefined; vw.blur() } }
const replayScore = () => { let s = { red: 0, blue: 0 }; for (const e of replay.meta.events) if (e.t + replay.meta.startAt <= replay.t) s = e; return replay.t >= replay.meta.startAt + replay.meta.seconds * 1000 ? replay.meta : s }

// ---------- cards ----------
function show4(html, wire) { card.dataset.panel = ""; card.innerHTML = `<div>${html}</div>`; card.hidden = false; card.onclick = e => { const b = e.target.closest?.("[data-a]"), a = b?.dataset.a; if (a === "x") hideCard(); else if (a) wire?.(a, b) } } function hideCard() { card.dataset.panel = ""; card.hidden = true; card.innerHTML = "" }
const scoreLine = g => `<div class="final"><span class="red">${g.red}</span><span class="blue">${g.blue}</span></div><p>${g.red === g.blue ? "It is a tie." : g.red > g.blue ? "Red wins." : "Blue wins."}</p>`
const reasons = g => { const sum = {}; let r = 0, b = 0; for (const e of g.events ?? []) { const dr = e.red - r, db = e.blue - b; r = e.red; b = e.blue; if (dr) (sum[/^Foul/.test(e.why) ? "Red, from blue's fouls" : "Red, game pieces"] ??= [0]).push(dr); if (db) (sum[/^Foul/.test(e.why) ? "Blue, from red's fouls" : "Blue, game pieces"] ??= [0]).push(db) } return Object.entries(sum).map(([k, v]) => `<li>${k}: ${v.reduce((a, c) => a + c, 0)}</li>`).join("") }
function result(g) { if (!seat || seat === "audience") return feed(`Game ${g.n} is over: red ${g.red}, blue ${g.blue}`); const played = isDriver(seat) || isHuman(seat), s = seat; setTimeout(() => {
    const ask3 = elapsed() > 5 // after a match that was stopped at once there is nothing to rate
    show4(`<h2>Game ${g.n}${g.stopped ? ": " + esc(g.stopped) : ""}</h2>${scoreLine(g)}<div id="a-rank" data-n="${g.n}" role="status" hidden></div>${ask3 ? `<div id="a-thumbs"><p><b>How was this match?</b> Tap one to go on.</p><div class="row"><button data-a="up">👍 Good</button><button data-a="down">👎 Not good</button></div></div>` : ""}<div class="row" id="a-next" ${ask3 ? "hidden" : ""}>${elapsed() > 1 || !g.stopped ? `<button data-a="replay">Watch the replay</button>` : ""}${played ? `<button data-a="again">Play again as ${W.SPOTS[s].label}</button>` : ""}<button data-a="x">Close</button></div>`, a => {
        if (a === "up" || a === "down") { say({ up: a === "up", game: g.n, seat: s }); $("#a-thumbs").innerHTML = SAYBOX; wireSay({ game: g.n, seat: s }); $("#a-next").hidden = false }
        else if (a === "tops") { hideCard(); if (seat) send({ k: "stand" }); topAsk({ list: "players" }) } else if (a === "again") { hideCard(); again(s) } else if (a === "replay") { hideCard(); if (seat) send({ k: "stand" }); setTimeout(() => openReplay(g.n), 700) }
    }); card.dataset.panel = "result"; showRank(g.n) }, 1200) }
// ---------- feedback: a thumb after every match, and words at any time ----------
const BROWSER = (() => { const u = navigator.userAgent, b = /Edg\/(\d+)/.exec(u) ? "Edge " + RegExp.$1 : /(?:Firefox|FxiOS)\/(\d+)/.exec(u) ? "Firefox " + RegExp.$1 : /(?:Chrome|CriOS)\/(\d+)/.exec(u) ? "Chrome " + RegExp.$1 : /Version\/(\d+).*Safari/.exec(u) ? "Safari " + RegExp.$1 : "another browser", s = /iPad|iPhone/.test(u) || (/Macintosh/.test(u) && navigator.maxTouchPoints > 1) ? "iPad/iPhone" : /Android/.test(u) ? "Android" : /CrOS/.test(u) ? "Chromebook" : /Windows/.test(u) ? "Windows" : /Mac/.test(u) ? "Mac" : /Linux/.test(u) ? "Linux" : "unknown"; return `${b} on ${s}` })() // only the kind and main number
const say = m => send({ k: "feedback", info: `version ${VERSION}, ${BROWSER}, ${stats.fps} frames/s, speed ${stats.speed}%, ${coarse ? "touch" : "mouse"}, ${innerWidth}x${innerHeight}${D.pad ? ", controller" : ""}, ${mode}`, ...m })
const SAYBOX = `<label for="a-good">What was good?</label><textarea id="a-good" rows="2" maxlength="1000"></textarea><label for="a-say">What could we improve?</label><textarea id="a-say" rows="2" maxlength="1000" placeholder="A problem, or an idea"></textarea><small>Answer one or both. Please leave out names and contact details.</small><div class="row"><button type="button" id="a-send">Send</button></div>`
function wireSay(m, done) { $("#a-send").onclick = e => { e.stopPropagation(); const good = $("#a-good").value.trim(), text = $("#a-say").value.trim(); if (!text && !good) return $("#a-say").focus(); say({ ...m, text, good }); e.target.disabled = true; e.target.textContent = "Sent"; $("#a-say").disabled = $("#a-good").disabled = true; done?.() } }
function sayCard() { show4(`<h2>Feedback</h2>${SAYBOX}<div class="row"><button data-a="x">Close</button></div>`); wireSay({ game: replay?.n ?? st.game?.n }, () => setTimeout(() => card.dataset.panel === "say" && hideCard(), 900)); card.dataset.panel = "say"; $("#a-good").focus() }
function adminComments(list) { show4(`<h2>Feedback</h2><div class="list">${list.length ? [...list].reverse().map(c => `<div class="who"><b>${c.up === true ? "👍 " : c.up === false ? "👎 " : ""}${c.good ? "Good: " + esc(c.good) + (c.text ? "<br>Improve: " : "") : ""}${esc(c.text) || (c.good ? "" : "(no words)")}</b><small>${new Date(c.at).toLocaleString()}, ${c.year}${c.game ? `, game ${c.game}` : ""}${c.seat ? `, ${esc(c.seat)}` : ""}. ${esc(c.info)}</small><span><button data-a="uncomment" data-id="${c.id}">Delete</button></span></div>`).join("") : "<p>Nothing yet.</p>"}</div><div class="row"><button data-a="back">Back</button></div>`, (a, b) => (a === "back" ? adminPanel() : send({ k: "do", do: a, id: b.dataset.id }))); card.dataset.panel = "comments" }
async function again(s) { feed("Going back to your spot when the field is free..."); for (let i = 0; i < 40 && (st.phase !== "open" || seat); i++) await wait(400); if (!seat && !replay) send({ k: "sit", seat: s }) }
async function offerReplay(n) { let g; try { g = await (await ask(`games/${n}.json`)).json() } catch { return } show4(`<h2>Game ${g.n}${g.stopped ? " (stopped early)" : ""}</h2>${scoreLine(g)}<p class="small">${g.players.map(p => `<span class="${/^red/.test(p.seat) ? "red" : "blue"}">${esc(p.name)}${p.team ? " (" + p.team + ")" : ""}</span>`).join(" ")}</p><ul>${reasons(g)}</ul><div class="row"><button data-a="play">Watch the replay</button>${admin ? `<button data-a="names">Take the names out</button>${g.tally ? `<button data-a="off">${g.off ? "Put back on the top scores" : "Take off the top scores"}</button>` : ""}<button data-a="del">Delete this replay</button>` : ""}<button data-a="x">Close</button></div>`, a => { if (a === "play") openReplay(n); else if (a === "names") { send({ k: "do", do: "names", n }); setTimeout(() => offerReplay(n), 400) } else if (a === "off") { send({ k: "do", do: "off", n, on: !g.off }); setTimeout(() => offerReplay(n), 400) } else if (a === "del") { send({ k: "do", do: "delete", n }); hideCard(); feed(`Game ${n} is deleted`) } }) }
function gameList(list = games, first = gamesFirst) { // 60 at a time, the newest first
    const oldest = list[0]?.n, older = first != null && oldest > first, newest = list.at(-1) === games.at(-1)
    show4(`<h2>Finished games</h2><div class="list">${list.length ? [...list].reverse().map(g => `<button data-a="${g.n}">${g.year ?? 2023}, game ${g.n}: <span class="red">Red ${g.red}</span> <span class="blue">Blue ${g.blue}</span> ${g.players.map(p => esc(p.name)).join(", ")}</button>`).join("") : "<p>No games yet.</p>"}</div><div class="row">${older ? `<button data-a="older">Older games</button>` : ""}${newest ? "" : `<button data-a="newest">Newest games</button>`}${gamesFirst != null && games.length && gamesFirst < games[0].n ? `<form id="a-find"><input id="a-game" inputmode="numeric" size="6" maxlength="8" placeholder="Game" aria-label="Game number"><button>Go to game</button></form>` : ""}<button data-a="x">Close</button></div>`, a => (a === "older" ? send({ k: "older", before: oldest }) : a === "newest" ? gameList() : offerReplay(+a))); card.dataset.panel = "games"
    const f = $("#a-find"); if (f) f.onsubmit = e => { e.preventDefault(); const n = parseInt($("#a-game").value); if (n > 0) send({ k: "older", before: n + 1 }) }
}
let POST = ""; fetch(new URL("./chatgpt-post.md", import.meta.url)).then(r => r.text()).then(t => { POST = t }).catch(() => {}) // not waited for: the picture is already being drawn, and would use what is set up further down
const PROMPT = () => POST.replaceAll("https://lakerrobotics.github.io/arena/", location.origin + location.pathname)
function robotRoom(note = "") {
    show4(`<h2>Robot garage</h2><p>Borrow one:</p><div class="row">${loaners().map(l => `<button data-a="loan" data-id="${l[1]}" ${l[1] === me.robot ? 'class="on"' : ""}>${l[0]}</button>`).join("")}</div>${here.year === 2023 ? `<p class="credit">Doc Ock, Phantom and Tai Lung are the designs of <a href="https://www.chiefdelphi.com/t/team-3255-2023-cad-technical-binder-release-the-supernurds/447652" target="_blank" rel="noopener">Team 3255, The Supernurds</a>, <a href="https://www.chiefdelphi.com/t/2910-cad-and-tech-binder-release-2023/436653" target="_blank" rel="noopener">Team 2910, Jack in the Bot</a> and <a href="https://www.chiefdelphi.com/t/botics-7157-2023-robot-reveal-tai-lung/429691" target="_blank" rel="noopener">Team 7157, µBotics</a>; the Everybot is by <a href="https://www.118everybot.org/2023-resources" target="_blank" rel="noopener">Team 118, the Robonauts</a>. These are simple copies, not made or endorsed by those teams.</p>` : ""}<p>Or bring your own. Give ChatGPT this text with your drawing, and open the link it makes:</p><div class="row"><button data-a="copy">Copy the text for ChatGPT</button><button data-a="file">Open a robot file</button></div><textarea id="a-paste" rows="4" spellcheck="false" placeholder="Or paste the link or the robot file text from ChatGPT here"></textarea><div class="row"><button data-a="paste">Use what I pasted</button><button data-a="x">Close</button></div><p id="a-rmsg" role="status">${esc(note)}</p>`, async (a, b) => {
        const say = t => { const x = $("#a-rmsg"); if (x) x.textContent = t }
        if (a === "loan") { setRobot(b.dataset.id); hideCard(); feed("You have a loaner robot") }
        else if (a === "copy") { const t = PROMPT(); try { await navigator.clipboard.writeText(t); say("Copied. Paste it into ChatGPT together with your sketch.") } catch { $("#a-paste").value = t; $("#a-paste").select(); document.execCommand?.("copy"); say("The text is in the box. Copy it from there.") } }
        else if (a === "file") { const f = document.createElement("input"); f.type = "file"; f.id = "a-file"; f.accept = ".urdf,.zip,.mira,.xml,.txt"; f.style.display = "none"; document.body.append(f); f.onchange = async () => { const x = f.files[0]; f.remove(); if (x) bring(x.name, await x.arrayBuffer(), say) }; f.click() }
        else if (a === "paste") { try { const x = await fromText($("#a-paste").value); if (!x) return say("Paste the link or the robot file text first."); bring("robot.urdf", x, say) } catch (e) { say(e.message) } }
    })
}
/** Robot text from a link, from packed text, or from the file text itself (also inside a ChatGPT answer). */
async function fromText(t) {
    t = t.trim(); if (!t) return null; const xml = t.match(/(<\?xml[\s\S]*?\?>\s*)?<robot[\s\S]*<\/robot>/); if (xml) return new TextEncoder().encode(xml[0]).buffer
    const code = (t.match(/robot=([\w\-+/=%]+)/)?.[1] ?? t).replace(/%3D/gi, "=").replace(/\s+/g, ""); let b
    try { b = Uint8Array.from(atob(code.replaceAll("-", "+").replaceAll("_", "/").replace(/=+$/, "")), c => c.charCodeAt(0)) } catch { throw new Error("This is not a robot link or robot file. Ask ChatGPT to show the whole URDF file, and paste that.") }
    try { const kind = b[0] === 0x1f ? "gzip" : b[0] === 0x78 ? "deflate" : null; if (kind) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream(kind))).arrayBuffer()) } catch { throw new Error("The link is damaged or was cut off. Ask ChatGPT to show the whole URDF file, and paste that.") }
    if (!/<robot[\s>]/.test(new TextDecoder().decode(b))) throw new Error("The link does not contain a robot."); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)
}
async function bring(name, buffer, say) {
    let ext = /\.(zip|mira)$/i.exec(name)?.[1].toLowerCase() ?? "urdf"; say("Checking the robot...")
    try {
        const a = await S.readRobot("robot." + ext, buffer), wheels = Object.values(a.data.joints?.jointDefinitions ?? {}).filter(d => d.userData?.data?.wheel === "true").length
        const p = new S.Puppet(a), big = Math.max(p.size.x, p.size.z); p.dispose(); if (!Number.isFinite(big) || big <= 0) throw new Error("The robot has no shapes to show"); if (big > 4) throw new Error(`This robot is ${big.toFixed(1)} m long. Check that the file uses metres.`)
        const r = await ask(`robots?type=${ext}`, { method: "POST", body: buffer }), j = await r.json(); if (!r.ok) throw new Error(j.error)
        setRobot(j.id, ext === "urdf" && buffer.byteLength < 300e3 ? new TextDecoder().decode(buffer) : null); hideCard(); const w = S.weigh(a); feed(wheels < 2 ? "Robot loaded, but it has no drive wheels, so it cannot drive in a match" : `Your robot is ready: ${wheels} wheels, ${w.lb} lb`); if (w.ballast) feed(`It is light for a competition robot. We added ${w.ballast} lb of ballast low in the frame, so it tips over less easily.`); return true
    } catch (e) { console.warn("robot", e); say("That robot could not be used: " + (e.message ?? e)); return false }
}
function setRobot(id, text = null) { store.set({ robot: id, robotText: text }); if (isDriver(seat)) return feed("Your new robot is used after this match"); send({ k: "me", robot: id }) }

// ---------- buttons and readouts ----------
const DRIVERS = ["red1", "red2", "red3", "blue1", "blue2", "blue3"]
const press = { fill: () => send({ k: "fill", on: !st.fill }), exit: () => go2(null), say: () => sayCard(), admin: () => { send({ k: "do", do: "list" }); adminPanel() }, ready: () => { const p = mine(); if (p?.seat && !["result", "live"].includes(st.phase)) send({ k: "ready", on: !p.ready }) }, start: () => send({ k: st.waiting ? "cancel" : "start" }), stop: () => send({ k: "stop" }), leave: () => send({ k: "stand" }), only: () => send({ k: "sit", seat: "manager" }), cam: swapView, up: backToStart, robots: () => robotRoom(), games: () => gameList(), tops: () => topAsk({ list: "games" }), watch: () => { watching = !watching; if (watching) Object.assign(drone, here.slot === null ? { x: own.x, y: 8, z: own.z + 8, yaw: Math.PI, pitch: -0.4 } : { x: 0, y: 7.5, z: 11, yaw: Math.PI, pitch: -0.6 }); draw() }, touch: () => { $("#a-touch").hidden = !$("#a-touch").hidden }, name: () => { $("#a-start").hidden = false }, full: () => document.documentElement.requestFullscreen?.() }
D.onPress("Enter", press.ready); D.onPress("Backspace", backToStart); D.onPress("KeyC", swapView); D.onPress("KeyV", () => mode === "arena" && !replay && press.watch()); D.onPress("Space", () => { if (isManager() && st.phase === "open" && seat) press.start() })
$("#a-bar").onclick = e => { const a = e.target.dataset?.a; if (a) { press[a]?.(); e.target.blur() } }
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`
function clockText() {
    if (replay) { const t = (replay.t - replay.meta.startAt) / 1000; return [`Replay of game ${replay.n}`, fmt(Math.max(0, t))] }
    if (!st.game) return [st.waiting ? "Waiting for robots" : here.slot === null ? Y.title(here.year) : `${Y.title(here.year)}  ·  Field ${here.slot + 1}`, ""]
    const t = elapsed(); return [`Game ${st.game.n}`, st.phase === "result" ? "FINAL" : t < 0 ? "Get ready" : t < T1() ? "AUTO " + fmt(Math.ceil(T1() - t)) : t < T2() ? "..." : t < T3() ? fmt(Math.ceil(T3() - t)) : "0:00"]
}
let barKey = "", seatsKey = ""
function draw() {
    const p = mine(), [title, clock] = clockText(), sc = replay ? replayScore() : st.game ?? {}; $("#a-title").textContent = title; $("#a-top").hidden = !entered || (!replay && here.slot === null); document.body.classList.toggle("a-low", $("#a-top").hidden); $("#a-time").textContent = clock; $("#a-red").textContent = sc.red ?? "–"; $("#a-blue").textContent = sc.blue ?? "–"
    if (here.year && (replay || here.slot !== null)) W.drawScreen({ title: replay ? `${Y.title(here.year)}  ·  GAME ${replay.n}` : st.game ? `${Y.title(here.year)}  ·  GAME ${st.game.n}` : title, clock: replay || st.game ? clock.replace("Get ready", "READY") : `${st.people.filter(p => isDriver(p.seat)).length} / 6`, red: sc.red, blue: sc.blue, small: replay ? "replay" : st.game ? "" : "drivers" })
    const seats = ["red1", "red2", "red3", "redhuman", "blue1", "blue2", "blue3", "bluehuman"].filter(s => W.SPOTS[s]).map(s => { const x = seatHolders().find(q => q.seat === s); return `<div class="${W.SPOTS[s].alliance}${x ? "" : " empty"}${x?.id === me.id ? " me" : ""}"><small>${W.SPOTS[s].label}</small>${x?.bot ? `computer${x.loaded ? "" : ", loading..."}` : x ? `${esc(x.name)} ${!x.online ? "(away)" : !x.loaded && isDriver(s) ? "loading..." : x.ready ? "👍" : ""}` : "open"}</div>` }).join(""), mg = st.people.find(x => x.id === st.manager), sk = seats + (mg?.name ?? "")
    if (sk !== seatsKey) { seatsKey = sk; $("#a-seats").innerHTML = seats + (mg ? `<p>Game manager: ${esc(mg.name)}</p>` : "") } $("#a-seats").hidden = !!replay || (st.phase !== "open" && mode === "drive" && innerHeight < 700) || !st.people.some(x => x.seat && x.seat !== "audience")
    const B = [], b = (a, t, c = "") => B.push(`<button data-a="${a}" class="${c}">${t}</button>`), pre = st.phase === "open"
    if (!replay && entered) {
        if (seat && seat !== "audience" && pre) { if (seat !== "manager") b("ready", p?.ready ? "👍 Ready" : "Thumbs up when ready", p?.ready ? "on" : "go"); if (isManager()) { b("start", st.waiting ? "Waiting for robots... cancel" : "START MATCH", "start"); if (!st.waiting && DRIVERS.some(s => !st.people.some(x => x.seat === s))) b("fill", st.fill ? "Computer robots: ON" : "Computer robots: OFF", st.fill ? "on" : ""); if (seat !== "manager") b("only", "Only manage, don't drive") } b("leave", seat === "manager" ? "Leave the table" : "Leave this spot") } if (seat === "audience") b("leave", "Leave the stands")
        if (seat && seat !== "audience" && ["countdown", "live"].includes(st.phase)) { if (mode === "drive") { b("cam", view === "robot" ? "Station view" : "Robot camera"); if (outside > 1) b("up", "Back to your start", "go") } if (isManager()) b("stop", "Stop match") ; b("leave", "Leave") }
        if (!seat) { if (here.slot !== null) b("exit", "Exit field"); else { b("robots", "Robot garage"); b("tops", "Top scores"); b("games", "Replays") } b("watch", watching ? "Back to my robot" : "Fly a drone"); b("name", "My name"); if (admin) b("admin", "Admin") }
        if (seat && admin) b("admin", "Admin"); if (st.phase !== "countdown") b("say", "Feedback")
        if (!isHuman(seat)) b("touch", "Touch controls")
    }
    const key = B.join(""); if (key !== barKey) { barKey = key; $("#a-bar").innerHTML = key }
    drawHuman(); drawHeights()
    hint((!entered || !card.hidden ? "" : isHuman(seat) && !replay ? (pre ? (isManager() ? "You are the human player, and you run this field: press START MATCH when everyone is ready." : `You are the human player. ${esc(mg?.name)} starts the match.`) : "") : replay ? (replay.view === "drone" ? "Drone: W A S D or sticks to fly, drag to look around" : "") : loading ? "Putting your robot on the field..." : seat && pre ? (isManager() ? (p?.ready || seat === "manager" ? "" : "Drive slowly to where you want to start, then give a thumbs up. ") + "You run this field: press START MATCH when everyone is ready, or at any time." + (st.fill && DRIVERS.some(s => !st.people.some(x => x.seat === s)) ? " With computer robots it will not count as a top game." : "") : p?.ready ? `Waiting for ${esc(mg?.name)} to start the match` : "Drive slowly to where you want to start, then give a thumbs up. That locks your robot.") : mode === "manage" ? "" : seat === "audience" ? performance.now() - satAt > 7000 ? "" : "You are in the stands. Fly with W A S D or sticks, drag to look around." : seat ? "" : watching ? "Drone: W A S D or sticks to fly, drag to look around" : here.slot !== null ? (pre ? "Drive onto a glowing pad to take your place" : "A match is running. Drive onto AUDIENCE to watch, or fly a drone.") : dwell?.spot?.enter != null ? "" : moved0() ? "" : "Drive with W A S D, a controller, or touch. The games are on your left: drive onto a JOIN GAME pad.") || (entered && card.hidden ? banner() : ""))
    $("#a-info").textContent = `${stats.fps} frames/s${simming() && !loading ? `, speed ${stats.speed}%` : ""}${D.pad ? ", controller" : ""}`
}
const moved0 = () => Math.hypot(own.x - W.LAND.x, own.z - W.LAND.z) > 2; setInterval(draw, 200)

// ---------- touch ----------
{
    const T = $("#a-touch"); T.oncontextmenu = e => e.preventDefault()
    for (const s of T.querySelectorAll(".stick")) { const knob = s.firstElementChild, set = (x, y) => { knob.style.transform = `translate(${x * 40}px,${y * 40}px)`; if (s.dataset.s === "l") { D.touch.lx = x; D.touch.ly = -y } else D.touch.rx = x }; const move = e => { const b = s.getBoundingClientRect(); let x = (e.clientX - b.left - 65) / 50, y = (e.clientY - b.top - 65) / 50; const m = Math.max(1, Math.hypot(x, y)); x /= m; y /= m; set(Math.abs(x) < 0.12 ? 0 : x, Math.abs(y) < 0.12 ? 0 : y) }; s.onpointerdown = e => { s.setPointerCapture(e.pointerId); move(e) }; s.onpointermove = e => s.hasPointerCapture(e.pointerId) && move(e); s.onpointerup = s.onpointercancel = () => set(0, 0) }
    for (const b of T.querySelectorAll("[data-h]")) { const off = () => { D.touch.hold.delete(b.dataset.h); b.classList.remove("on") }; b.onpointerdown = e => { b.setPointerCapture(e.pointerId); D.touch.hold.add(b.dataset.h); b.classList.add("on") }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = off }
}

// ---------- arriving ----------
$("#a-dice").onclick = () => send({ k: "me", name: "" })
async function enter() {
    const name = $("#a-name").value.trim(), team = $("#a-team").value.trim(); store.set({ team, ...(name && { name }) }); send({ k: "me", team, ...(name && name !== me.name && { name }) }); $("#a-msg").textContent = ""
    await wait(name && name !== me.name ? 250 : 0); if ($("#a-msg").textContent) return // the name was refused
    $("#a-start").hidden = true; document.activeElement?.blur(); entered = true; if (coarse) $("#a-touch").hidden = false; draw()
}
go.onclick = enter; $("#a-admin").onclick = e => { e.preventDefault(); adminLogin() }
addEventListener("hashchange", () => { if (me.id) link() })
async function link() { // arrived through a link that carries a robot
    if (!/robot=/.test(location.hash)) return; const h = location.hash; history.replaceState(null, "", location.pathname + location.search)
    try { const b = await fromText(h); await until(() => token && ws?.readyState === 1 && me.id, 20000, "The arena did not answer."); let why = ""; if (!(await bring("robot.urdf", b, t => { why = t }))) { $("#a-msg").textContent = why; if (entered) robotRoom(why) } else $("#a-msg").textContent = "Your robot from the link is ready." } catch (e) { $("#a-msg").textContent = e.message; if (entered) robotRoom(e.message) }
}
/** The server knows us now. */
async function arrived() {
    if (saved.robotText && saved.robot && !(await ask("robots/" + saved.robot, { method: "HEAD" }).catch(() => ({ ok: true }))).ok) { location.hash ||= "robot=" + btoa(String.fromCharCode(...new TextEncoder().encode(saved.robotText))).replaceAll("+", "-").replaceAll("/", "_") }
    await link(); go.disabled = false; go.textContent = "Enter the arena"
}
try {
    own.place(); connect(); await until(() => me.id || !card.hidden, 60000, "The arena server did not answer. Reload the page to try again."); if (!me.id) await until(() => me.id, 864e5, ""); await until(() => fieldModel, 60000, "The field did not load. Reload the page to try again."); await arrived(); if (seat || door) enter()
} catch (e) { fatal(e) }
if (TEST) window.arena = { get s() { return st }, get me() { return me }, get mode() { return mode }, here, go2, rowNow, snap, get fieldModel() { return fieldModel }, sayCard, get seat() { return seat }, get loading() { return loading }, get replay() { return replay }, get games() { return games }, own, live, visitors, figures, W, D, L, S, send, press, stats, openReplay, closeReplay, setRobot, enter, drone, get view() { return view }, serverNow, elapsed, robotRoom, get robotSize() { return robotSize }, computers, get engine() { return engine }, spots: W.SPOTS, light() { sr._composer.render = () => {} }, who, cutField: () => WORLD.multiplayerSystem?.client.close(), ws: () => ws }

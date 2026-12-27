// Keyboard, controller and touch: one set of values for the arena and for the match.
const L = window.lab, keys = new Set(), presses = new Map()
export const touch = { lx: 0, ly: 0, rx: 0, hold: new Set() }
const mine = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight", "KeyC", "Space", "Enter", "KeyR", "KeyF", "KeyT", "KeyG", "KeyY", "KeyH", "KeyU", "KeyJ", "KeyZ", "KeyX", "KeyE", "KeyQ", "Backspace", "KeyV", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9"])
export const onPress = (code, f) => presses.set(code, f)
addEventListener("keydown", e => {
    if (!mine.has(e.code) || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
    if (e.target.tagName === "BUTTON" && (e.code === "Enter" || e.code === "Space")) return
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) { keys.add(e.code); presses.get(e.code)?.() }
}, true)
addEventListener("keyup", e => keys.delete(e.code), true); addEventListener("blur", () => keys.clear()); document.addEventListener("visibilitychange", () => keys.clear())
const k = (...c) => +c.some(x => keys.has(x)), unit = v => Math.max(-1, Math.min(1, v)), t1 = n => +touch.hold.has(n)
export let pad = null
let prev = {}
const btn = i => { const b = pad?.buttons[i]; return b ? Math.max(b.value, +b.pressed) : 0 }
const axis = i => { const v = pad?.axes[i] ?? 0; return Math.abs(v) < 0.12 ? 0 : (Math.sign(v) * (Math.abs(v) - 0.12)) / 0.88 }
/** Look at the controller; its Start, Back and right-stick buttons act like keys. */
export function readPad() {
    const all = [...(navigator.getGamepads?.() ?? [])].filter(p => p?.connected && p.axes.length >= 2 && p.buttons.length >= 4)
    pad = all.find(p => p.buttons.some(b => b.pressed)) ?? all.find(p => p.index === pad?.index) ?? all[0] ?? null
    const now = { Enter: btn(9) > 0.5, Backspace: btn(8) > 0.5, KeyC: btn(11) > 0.5, ...Object.fromEntries(Object.entries(heights?.pad ?? {}).map(([b, i]) => ["Digit" + (i + 1), btn(b) > 0.5])) }
    for (const c in now) { if (now[c] && !prev[c]) presses.get(c)?.() } prev = now
}
const slow = () => (k("ShiftLeft", "ShiftRight") || btn(4) ? 0.4 : 1)
export const auto = { on: false, drive: 0, turn: 0, strafe: 0, intake: 0, eject: 0, joints: [0, 0, 0, 0] } // used by the automatic tests
const stick = {
    forward: () => (auto.on ? auto.drive : slow() * unit(k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown") - axis(1) + touch.ly)),
    turn: sideways => (auto.on ? auto.turn : slow() * unit(k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft") + axis(2) + touch.rx + (sideways ? 0 : axis(0) + touch.lx))),
    strafe: () => (auto.on ? auto.strafe : slow() * unit(k("KeyZ") - k("KeyX") - axis(0) - touch.lx)), // + is left
}
export const sticks = stick
const padJoints = [() => btn(6) - btn(7), () => (heights ? btn(2) - btn(3) : btn(12) - btn(13)), () => (heights ? 0 : btn(2) - btn(3)), () => (heights ? 0 : btn(14) - btn(15))], joints = [["KeyR", "KeyF"], ["KeyT", "KeyG"], ["KeyY", "KeyH"], ["KeyU", "KeyJ"]]

// ---------- in a match: the values go through Synthesis' own input system to the motors ----------
let enabled = () => false, aim = null, settle = 0
const live = f => () => (enabled() ? f() : 0), play = f => () => (enabled() === true ? f() : 0) // "place": only the wheels work, slowly, to choose the starting position
const gentle = () => (enabled() === "place" ? (isSwerve() ? 0.22 : 0.4) : 1); let sideOk = 1
const values = {
    arcadeDrive: live(() => L.ctl.drive), arcadeTurn: live(() => L.ctl.turn), tankLeft: live(() => L.ctl.drive + L.ctl.turn), tankRight: live(() => L.ctl.drive - L.ctl.turn),
    swerveForward: live(() => L.ctl.drive), swerveTurn: live(() => -L.ctl.turn), swerveStrafe: live(() => stick.strafe() * gentle() * sideOk),
    intake: play(() => (auto.on ? auto.intake : +(k("KeyE") || btn(0) > 0.5 || t1("pick")))), eject: play(() => (auto.on ? auto.eject : +(k("KeyQ") || btn(1) > 0.5 || t1("drop")))),
    ...Object.fromEntries(joints.map(([up, down], i) => [`joint ${i + 1}`, play(() => (auto.on ? auto.joints[i] : unit(k(up) - k(down) + padJoints[i]() + t1(`j${i + 1}+`) - t1(`j${i + 1}-`))))])),
}
// ---------- heights: the arm goes to a place the robot's file names (floor, low, middle...) by itself. Any arm key takes over by hand. ----------
export let heights = null // { list, now: number of the height or null }
export const toHeight = i => { if (heights?.list[i] && enabled() === true) { heights.now = i; heights.step = 0; heights.start?.() } }
function findHeights(robot) {
    heights = null; const list = robot.lakerHeights ?? []; if (!list.length) return
    const H = { list, now: null, step: 0, joints: [] }, arms = (robot.brain._behaviors ?? []).filter(b => b.applyInput && (b.hingeDriver ?? b.sliderDriver)), motor = b => b.hingeDriver ?? b.sliderDriver
    const pos = m => m.constraint.GetCurrentAngle?.() ?? m.constraint.GetCurrentPosition(), off = (m, j) => j.at - pos(m), near = (m, j) => Math.abs(off(m, j)) < (j.slide ? 0.01 : 0.03)
    H.start = () => { // out: in the order of the file. Back towards the folded arm: the other way round, or the hand would sweep the floor
        const l = list[H.now].joints, m = arms.map(motor).find(m => m.info?.name === l[0].joint), mid = l[0].middle; H.joints = m && Math.abs(l[0].at + mid) < Math.abs(pos(m) + mid) - 0.05 ? [...l].reverse() : l
    }
    for (const b of arms) {
        const byHand = b.applyInput, m = motor(b)
        b.applyInput = v => {
            if (heights !== H || v) { if (v) H.now = null; return byHand(v) } if (H.now === null || enabled() !== true) return byHand(0)
            const h = list[H.now], k = H.joints.findIndex(j => j.joint === m.info?.name); if (k < 0 || (!h.together && k > H.step)) return byHand(0) // not its turn yet
            const j = H.joints[k]; if (k === H.step && near(m, j)) H.step++
            byHand(near(m, j) ? 0 : Math.max(-1, Math.min(1, (off(m, j) * 6) / (m.maxVelocity || 1))))
        }
    }
    // on a controller: the right bumper folds the arm for driving; the cross is down, right, left, up for the others from the first to the last
    const fold = list.findIndex(h => /driv|stow|fold|home|travel/i.test(h.name)), rest = list.map((_, i) => i).filter(i => i !== fold); H.pad = { ...(fold >= 0 && { 5: fold }) }; [13, 15, 14, 12].forEach((b, k) => { if (rest[k] !== undefined) H.pad[b] = rest[k] })
    heights = H
}
export const isSwerve = () => ["Swerve", "Mecanum"].includes(L.robot?.brain?.driveType)
/** Give the driver's controls to this robot. Swerve moves as seen by the driver, except when looking through the robot's camera. */
export function takeControls(robot, { mayMove, fromRobot, away, allow }) { // away: -1 or 1, the direction along the field that leads away from the driver
    enabled = mayMove; aim = null; L.robot = robot; findHeights(robot)
    L.Input.setBrainIndexSchemeMapping(robot.brain.brainIndex, { schemeName: "Arena", descriptiveName: "Arena", customized: false, usesGamepad: false, usesTouchControls: false, supportedDrivetrains: ["Arcade", "Tank", "Swerve", "Mecanum"], inputs: Object.entries(values).map(([inputName, f]) => ({ inputName, getValue: () => (L.robot === robot ? f() : 0) })) })
    const base = robot.brain._behaviors?.find(b => b.resetFieldForward)
    L.ctl.script = () => {
        if (base) { if (fromRobot()) base.resetFieldForward(); else base._fieldForward.set(away, 0, 0) }
        const swerve = isSwerve(), d = stick.forward(), t = stick.turn(swerve) * gentle(); let ok = 1; sideOk = 1
        if (enabled() === "place") { // at the edge of the starting area the wheels only push back in; allow(x, z) says whether that direction is fine
            const h0 = L.heading(L.state(robot)) + frontOf(robot), own = !swerve || fromRobot(), fx = own ? Math.sin(h0) : away, fz = own ? Math.cos(h0) : 0, s = Math.sign(d), q = Math.sign(stick.strafe())
            ok = +allow(fx * s, fz * s); sideOk = +allow(fz * q, -fx * q)
        }
        L.ctl.drive = d * gentle() * ok
        // swerve holds its heading when not turning, as a real robot's gyro does
        const st = swerve ? L.state(robot) : null, h = st ? L.heading(st) : 0, moving = d || (swerve && stick.strafe())
        if (!st || t || !moving) { aim = null; settle = t ? performance.now() + 250 : settle } else if (aim === null || performance.now() < settle) aim = h
        const off = aim === null ? 0 : Math.atan2(Math.sin(h - aim), Math.cos(h - aim))
        L.ctl.turn = t ? (swerve ? 0.45 : 0.6) * t : Math.max(-0.4, Math.min(0.4, off * 2))
    }
}
export const dropControls = () => { heights = null; enabled = () => false; L.ctl.script = null; L.ctl.drive = L.ctl.turn = 0; L.robot = null }
export const frontOf = o => (o.lakerFrontIsX ? Math.PI / 2 : 0)

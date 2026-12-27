// Positions of every moving part, small enough to send live and to keep for the replay.
// A chunk is one byte of type and its content. Type 2: a picture. Type 3: a note in JSON (who is who, a score, a foul).
import { THREE } from "./puppet.js"
const MM = 1000, Q = 32767, STILL = { p: 0.002, q: 0.002 }
const enc = new TextEncoder(), dec = new TextDecoder()
export const note = o => { const b = enc.encode(JSON.stringify(o)), c = new Uint8Array(b.length + 1); c[0] = 3; c.set(b, 1); return c }

/** Turns moving things into pictures. Only parts that moved are written, and all of them every two seconds. */
export class Recorder {
    last = new Map(); fullAt = 0
    picture(time, things) { // things: [{ slot, held, parts: [[index, p, q]] }]
        const full = time - this.fullAt >= 2000 || time < this.fullAt; if (full) this.fullAt = time
        const out = new DataView(new ArrayBuffer(65000)); let at = 11
        out.setUint8(0, 2); out.setFloat64(1, time, true); out.setUint8(9, full ? 1 : 0); let count = 0
        for (const t of things) {
            const start = at; at += 2; let n = 0
            for (const [i, p, q] of t.parts) {
                const key = t.slot * 256 + i, l = this.last.get(key)
                if (!full && l && Math.abs(l[0] - p[0]) + Math.abs(l[1] - p[1]) + Math.abs(l[2] - p[2]) < STILL.p && Math.abs(l[3] - q[0]) + Math.abs(l[4] - q[1]) + Math.abs(l[5] - q[2]) + Math.abs(l[6] - q[3]) < STILL.q) continue
                if (at > 64900 || n === 255) break
                this.last.set(key, [...p, ...q]); out.setUint8(at, i); at++
                for (const v of p) { out.setInt16(at, Math.max(-32000, Math.min(32000, Math.round(v * MM))), true); at += 2 }
                for (const v of q) { out.setInt16(at, Math.round(v * Q), true); at += 2 }
                n++
            }
            if (!n) { at = start; continue }
            out.setUint8(start, t.slot); out.setUint8(start + 1, n); count++
        }
        out.setUint8(10, count); return count || full ? new Uint8Array(out.buffer, 0, at) : null
    }
}
export function readPicture(bytes) {
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), time = v.getFloat64(1, true), full = !!v.getUint8(9), things = []; let at = 11
    for (let k = v.getUint8(10); k--;) {
        const slot = v.getUint8(at), n = v.getUint8(at + 1), parts = []; at += 2
        for (let j = 0; j < n; j++) { const a = []; for (let c = 0; c < 7; c++) a.push(v.getInt16(at + 1 + c * 2, true)); parts.push([v.getUint8(at), a[0] / MM, a[1] / MM, a[2] / MM, a[3] / Q, a[4] / Q, a[5] / Q, a[6] / Q]); at += 15 }
        things.push([slot, parts])
    }
    return { time, full, things }
}
export const readChunk = b => (b[0] === 2 ? { type: 2, ...readPicture(b) } : { type: 3, note: JSON.parse(dec.decode(b.subarray(1))) })
/** A kept game: every chunk with its length in front. */
export function readRecording(buffer) {
    const b = new Uint8Array(buffer), v = new DataView(buffer), pictures = [], notes = []; let time = 0
    for (let at = 0; at + 4 <= b.length;) { const n = v.getUint32(at, true); at += 4; if (!n || at + n > b.length) break; const c = readChunk(b.subarray(at, at + n)); at += n; if (c.type === 2) { time = c.time; pictures.push(c) } else notes.push({ time: c.note.t0 ?? time, ...c.note }) }
    const first = pictures[0]?.time ?? 0; for (const n of notes) if (!n.time) n.time = first
    return { pictures, notes }
}

/** Follows the parts through the pictures, smoothly between two of them. */
export class Tracks {
    parts = new Map() // slot*256+index -> [[time, x,y,z, qx,qy,qz,qw], ...]
    clear() { this.parts.clear(); this.newest = 0 }
    newest = 0
    add(p, keep) {
        this.newest = p.time
        for (const [slot, list] of p.things) for (const [i, ...v] of list) {
            const key = slot * 256 + i; let t = this.parts.get(key); if (!t) this.parts.set(key, (t = []))
            // a part that rested since an earlier picture starts moving only now, not since then
            const l = t.at(-1); if (l && p.time - l[0] > 150) t.push([p.time - 67, ...l.slice(1)])
            t.push([p.time, ...v]); if (keep && t.length > 90) t.splice(0, 45)
        }
    }
    at(time, use) {
        for (const [key, t] of this.parts) {
            let lo = 0, hi = t.length - 1; if (hi < 0) continue
            if (time >= t[hi][0]) lo = hi; else { while (lo < hi - 1) { const mid = (lo + hi) >> 1; if (t[mid][0] <= time) lo = mid; else hi = mid } }
            const a = t[lo], b = t[Math.min(lo + 1, t.length - 1)], span = b[0] - a[0], f = span > 0 ? Math.max(0, Math.min(1, (time - a[0]) / span)) : 0
            const far = Math.hypot(b[1] - a[1], b[2] - a[2], b[3] - a[3]) > 1.5 // a jump, not a movement
            pos.set(a[1], a[2], a[3]); rot.set(a[4], a[5], a[6], a[7])
            if (f && !far) { pos.lerp(pos2.set(b[1], b[2], b[3]), f); rot.slerp(rot2.set(b[4], b[5], b[6], b[7]), f) }
            use(key >> 8, key & 255, pos, rot.normalize())
        }
    }
}
const pos = new THREE.Vector3(), pos2 = new THREE.Vector3(), rot = new THREE.Quaternion(), rot2 = new THREE.Quaternion()

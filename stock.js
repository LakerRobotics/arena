// Where the human players' shelves and spare pieces are. Used by the page, the server's tests, and field.mjs, which puts them into the field file.
// In 2023 an alliance's substation is at the far end from its own drivers: red's is at +x, blue's at -x.
export const SUB = { red: 1, blue: -1 }
export const SHELF = { x: 8.125, top: 1.05, size: [0.33, 0.03, 0.74], z: { inner: 1.875, outer: 3.4 } } // inner: next to the grid. outer: next to the guardrail
const spare = (alliance, type, col, row) => ({ alliance, type, x: SUB[alliance] * (8.8 + col * 0.31), z: (type === "cone" ? 1.6 : 3.2) + row * 0.33 })
export const STOCK = ["red", "blue"].flatMap(a => ["cone", "cube"].flatMap(t => [0, 1].flatMap(r => [0, 1, 2, 3].map(c => spare(a, t, c, r)))))
const FIRST = { 0: "cone", 1: "cube", 2: "cone", 3: "cone", 4: "cone", 5: "cube", 6: "cube", 7: "cube" }
/** A piece's number in the field file, from its name in Synthesis ("12_gp"). */
export const number = id => parseInt(id, 10)
export const typeOf = id => FIRST[number(id)] ?? STOCK[number(id) - 8]?.type
export const COM = { cone: 0.1, cube: 0.124 } // height of the middle of a standing piece above what it stands on
/** Who works the human player station of this alliance: the person in that spot, or else driver 1, 2 or 3. */
export const feeder = (people, alliance) => { const at = s => people.find(p => p.seat === alliance + s && p.online !== false); return at("human") ?? at("1") ?? at("2") ?? at("3") ?? null }
/** Decide what to do with "place a cone on the inner shelf". pieces: { id: [x, y, z] } */
export function choose(pieces, { alliance, type, shelf }) {
    const s = SUB[alliance], z = SHELF.z[shelf], list = Object.entries(pieces)
    if (list.some(([, p]) => p[0] * s > 7.9 && p[0] * s < 8.35 && p[1] > 1 && Math.abs(p[2] - z) < 0.45)) return { why: "That shelf still has a piece on it." }
    const [id] = list.find(([id, p]) => number(id) >= 8 && typeOf(id) === type && p[0] * s > 8.5 && p[1] < 1) ?? []
    return id ? { id, to: [s * SHELF.x, SHELF.top + COM[type] + 0.01, z] } : { why: `There are no ${type}s left at this station.` }
}

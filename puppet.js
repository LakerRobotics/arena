// Robots and fields that are only drawn: the same models Synthesis uses, without physics. Used in the arena, for watching, and in replays.
const { THREE, MirabufInstance, MirabufParser } = window.lakerArena
import { HOME } from "./rules.js"
const M = window.lakerModules, Cache = M["/src/mirabuf/MirabufLoader.ts"].default, { MiraType } = M["/src/mirabuf/MirabufLoader.ts"], Urdf = M["/src/urdf/URDFLoader.ts"]
const P = M["/src/proto/mirabuf.js"], mirabuf = P.mirabuf ?? P.default?.mirabuf
const files = new Map(), models = new Map()

let source = id => fetch("robots/" + encodeURIComponent(id))
/** Where robot files come from, when that is not next to the page. */
export const robotsFrom = f => { source = f }
/** The robot file itself, downloaded once. */
export function robotBytes(id) {
    if (!files.has(id)) files.set(id, source(id).then(r => { if (!r.ok) throw new Error("That robot could not be downloaded"); return r.arrayBuffer() }).catch(e => { files.delete(id); throw e }))
    return files.get(id)
}
const quiet = { update() {}, done() {}, fail() {} }
/** Reads a robot file into Synthesis' own model format. */
export async function readRobot(name, buffer) {
    if (/\.mira$/i.test(name)) { const r = await Cache.cacheLocalAndReturn(buffer.slice(0), MiraType.ROBOT); if (!r) throw new Error("This file is not a robot"); return r.assembly }
    const a = (await Urdf.loadURDF(buffer.slice(0), name, quiet)).assembly
    a.info.name = name.replace(/\.[^.]+$/, ""); return a
}
const encoded = id => { // the reader changes what it reads, so every puppet starts from a fresh copy
    if (!models.has(id)) models.set(id, robotBytes(id).then(b => readRobot(id, b)).then(a => mirabuf.Assembly.encode(a).finish()).catch(e => { models.delete(id); throw e }))
    return models.get(id)
}
const tmp = new THREE.Matrix4(), box = new THREE.Box3(), one = new THREE.Vector3(1, 1, 1)

export class Puppet {
    constructor(assembly) {
        this.frontIsX = assembly.data.parts.userData?.data?.urdfImport === "true"
        this.model = new MirabufInstance(new MirabufParser(assembly)); this.group = new THREE.Group(); this.model.addToScene(this.group)
        this.nodes = new Map(); this.bounds = new THREE.Box3()
        for (const n of this.model.parser.rigidNodes.values()) {
            const parts = []
            for (const part of n.parts) { const base = this.model.parser.globalTransforms.get(part); for (const [batch, id] of this.model.meshes.get(part) ?? []) parts.push([batch, id, base]) }
            this.nodes.set(n.id, parts)
        }
        for (const b of this.model.batches) { b.computeBoundingBox(); this.bounds.union(b.boundingBox); b.computeBoundingSphere(); b.perObjectFrustumCulled = false; b.frustumCulled = false; if (!b.material.transparent) b.sortObjects = false }
        this.size = this.bounds.getSize(new THREE.Vector3()); this.middle = this.bounds.getCenter(new THREE.Vector3())
    }
    /** See-through, for robots that are not playing. */
    ghost(opacity = 0.5) {
        for (const b of this.model.batches) { b.material = b.material.clone(); b.material.transparent = true; b.material.opacity = Math.min(b.material.opacity, opacity); b.castShadow = false }
        return this
    }
    /** Move the whole robot as one piece: on the floor at x, z, front towards h. */
    stand(x, z, h, y = 0) {
        const turn = h - (this.frontIsX ? Math.PI / 2 : 0), c = Math.cos(turn), s = Math.sin(turn), m = this.middle
        this.group.position.set(x - (m.x * c + m.z * s), y - this.bounds.min.y, z - (-m.x * s + m.z * c)); this.group.rotation.y = turn
    }
    /** Place one moving part, in field coordinates. */
    node(id, position, quaternion) {
        const parts = this.nodes.get(id); if (!parts) return
        const m = new THREE.Matrix4().compose(position, quaternion, one); for (const [batch, i, base] of parts) batch.setMatrixAt(i, tmp.multiplyMatrices(m, base))
    }
    dispose() { this.group.removeFromParent(); this.model.dispose(this.group); this.gone = true }
}
export const robotPuppet = async id => new Puppet(mirabuf.Assembly.decode(await encoded(id)))
export async function fieldPuppet(path) {
    const info = await Cache.cacheRemote(path, MiraType.FIELD, {}), a = await Cache.get(info.hash)
    if (!a) throw new Error("The field could not be loaded"); return new Puppet(a)
}
/** Where Synthesis puts the parts of a field that has just been loaded: measured, see rules.js. */
export function homeOf() { return HOME[window.lakerYear] }
export function standHome(field, h = homeOf(field)) { const p = new THREE.Vector3(...h), q = new THREE.Quaternion(); for (const id of field.nodes.keys()) field.node(id, p, q) }
/** The light version of a field, made by bake.mjs. */
export async function farField(year) {
    const r = await fetch(`far/${year}.bin`); if (!r.ok) throw new Error("no light field for " + year); const b = await r.arrayBuffer(), v = new DataView(b), n = v.getUint32(0, true), t = v.getUint32(4, true), wide = n > 65535; let at = 8 + n * 9; if (at % 2) at++; if (wide) while (at % 4) at++
    const mm = new Int16Array(b, 8, n * 3), pos = new Float32Array(n * 3), c = new Uint8Array(b, 8 + n * 6, n * 3), col = new Float32Array(n * 3), k = new THREE.Color(); for (let i = 0; i < n * 3; i++) pos[i] = mm[i] / 1000
    for (let i = 0; i < n; i++) { k.setRGB(c[i * 3] / 255, c[i * 3 + 1] / 255, c[i * 3 + 2] / 255, THREE.SRGBColorSpace); col.set([k.r, k.g, k.b], i * 3) }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(wide ? new Uint32Array(b, at, t) : new Uint16Array(b, at, t), 1)); return g
}
export { THREE, box }

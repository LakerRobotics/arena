// Runs before Synthesis: turns on the Laker changes, sensible settings, and a stand-in for functions browsers withhold on plain http pages.
{
    const q = new URLSearchParams(location.search)
    window.lakerFiles = document.querySelector('meta[name="arena-files"]')?.content ?? "" // the folder with fields and robots: on the public page its name changes with its contents, see public.mjs
    // which year this page is for (the doors in the hall change it), and the physics settings that year needs. Everyone at a field must have the same ones.
    const y = (window.lakerYear = +q.get("year") || 2023), SETTINGS = { 2026: "lab,all,arena,passes5,flat999,nosmall6,onefloor,balls" }
    if (!q.has("laker")) { q.set("laker", SETTINGS[y] ?? "lab,all,passes8,arena,pack"); history.replaceState(null, "", "?" + q.toString().replaceAll("%2C", ",") + location.hash) }
    try {
        const p = JSON.parse(localStorage.getItem("Preferences") ?? "{}")
        p.User = { ...p.User, HasSeenOnboardingTour: true, ShowViewCube: false, RenderProtectedZones: false, RenderScoringZones: false, RenderSceneTags: false, ReportAnalytics: false, TouchControls: false }
        p.Quality ??= { shadowMapSize: 1024, antiAliasing: false }
        localStorage.setItem("Preferences", JSON.stringify(p))
    } catch { /* private browsing: defaults are fine */ }
    // Synthesis names its files by SHA-1. Browsers offer that only on https and localhost, not on http://192.168...
    if (!globalThis.crypto?.subtle) {
        const sha1 = buf => {
            const m = new Uint8Array(buf), n = ((m.length + 8) >> 6) + 1, w = new Uint32Array(n * 16), x = new Uint32Array(80), h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]
            for (let i = 0; i < m.length; i++) w[i >> 2] |= m[i] << (24 - (i & 3) * 8)
            w[m.length >> 2] |= 0x80 << (24 - (m.length & 3) * 8); w[n * 16 - 1] = m.length * 8; w[n * 16 - 2] = Math.floor(m.length / 536870912)
            for (let i = 0; i < w.length; i += 16) {
                let [a, b, c, d, e] = h
                for (let j = 0; j < 80; j++) {
                    if (j < 16) x[j] = w[i + j]; else { const t = x[j - 3] ^ x[j - 8] ^ x[j - 14] ^ x[j - 16]; x[j] = (t << 1) | (t >>> 31) }
                    const f = j < 20 ? [(b & c) | (~b & d), 0x5a827999] : j < 40 ? [b ^ c ^ d, 0x6ed9eba1] : j < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6]
                    const t = (((a << 5) | (a >>> 27)) + f[0] + e + f[1] + x[j]) | 0; e = d; d = c; c = (b << 30) | (b >>> 2); b = a; a = t
                }
                h[0] = (h[0] + a) | 0; h[1] = (h[1] + b) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; h[4] = (h[4] + e) | 0
            }
            const out = new DataView(new ArrayBuffer(20)); h.forEach((v, i) => out.setUint32(i * 4, v)); return out.buffer
        }
        window.lakerSha1 = sha1
        Object.defineProperty(crypto, "subtle", { value: { digest: async (_, b) => sha1(ArrayBuffer.isView(b) ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b) } })
    }
    window.lakerPractice = true
}

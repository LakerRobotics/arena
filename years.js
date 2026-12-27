// The games of each year: used by the page and by the server. A door in the hall opens when the year is in OPEN.
// times: auto, pause, teleop (endgame included), in seconds. robot: what someone without a robot of their own drives in that year.
// start: where the robots of station 1, 2 and 3 start on the blue side, x from the middle of the field and z; red's are turned half a circle around the middle, or mirrored.
// facing: "home" when robots start with their back to the middle. stand: z of the three blue drivers, eyes: their distance from the middle and height. human: where the human player stands (side 1: at the own drivers' end), if that year has them.
// area: how far from the middle a robot may move before the match. blue: the end of the field where the blue drivers stand.
const kit = y => [`${y} KitBot`, `kit-${y}.mira`, "the kit robot of that year"]
export const YEARS = {
    2026: { name: "REBUILT", times: [20, 3, 140], endgame: 30, field: "field-2026.mira", robot: "kit-2026.mira", loaners: [kit(2026)], color: 0x23c483, dark: "#0f7a50", blue: 1, start: [[4.5, 3.4], [4.9, 0], [4.5, -3.4]], turned: true, area: [4.1, 5.5], stand: [2.9, 1.3, -1.7], eyes: [9.2, 1.9], human: { side: 1, x: 10.6, z: -3.3, eye: [9.3, 2.1], gives: "fuel" } },
    2025: { name: "REEFSCAPE", times: [15, 3, 135], endgame: 20, field: "field-2025.mira", robot: "kit-2025.mira", loaners: [kit(2025)], color: 0x18b5c9, dark: "#0f7f95", blue: -1, start: [[1.2, -3], [1.2, 0], [1.2, 3]], turned: true, facing: "home", area: [0.9, 1.7], stand: [-2, 0, 2], eyes: [9.8, 1.9] },
    2024: { name: "CRESCENDO", times: [15, 3, 135], endgame: 20, field: "field-2024.mira", robot: "kit-2024.mira", loaners: [kit(2024)], color: 0xf08a2c, dark: "#b45d10", blue: 1, start: [[6.7, 3], [6.5, 1.14], [6.7, -0.8]], turned: false, area: [6.2, 7.7], stand: [2.9, -0.7, -2.4], eyes: [9.7, 1.9] },
    2023: { name: "CHARGED UP", times: [15, 3, 135], endgame: 30, field: "field-2023.mira", robot: "2023-Everybot.urdf", color: 0x9b6bff, dark: "#6a3fc4", blue: 1, start: [[5.7, 0.4], [6.2, -1.6], [5.7, -3.6]], turned: false, area: [5.55, 6.4], stand: [0.4, -1.6, -3.6], eyes: [9.7, 2.05], human: { side: -1, x: 11.6, z: 2.65, eye: [10.25, 2.35], gives: "cone or cube" } },
}
export const OPEN = [2023, 2024, 2025, 2026] // the first one is where people arrive
export const title = y => `${y} ${YEARS[y]?.name ?? ""}`

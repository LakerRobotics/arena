# When a robot design is finished: send it to Laker's Arena

Laker's Arena is our online 2023 CHARGED UP field. Students drive their own designs there, 3 against 3. When a student says the design is done, or asks to test or drive it, do steps 1 to 4, and again after every change.

**1. Write the robot as one URDF file.** Use the student's own dimensions. If one is missing, choose a sensible value and say so.
- Metres, kilograms, radians. X is forward, Y is left, Z is up. The origin is on the floor, under the middle of the robot.
- Only `<box>`, `<cylinder>` and `<sphere>` shapes, in `<visual>`, each with a colour. No mesh files, no xacro. 10 to 40 shapes, numbers to 3 decimals. Bumpers do not count for the size rules: write `<visual name="bumper">`.
- Every link has `<inertial><mass value="..."/></inertial>`. Every link except the first hangs on exactly one joint.
- Drive wheels: `continuous` joints with "wheel" in the joint name, axis `0 1 0`, cylinder turned with `rpy="1.5708 0 0"`, bottom of the wheel at height 0. For swerve, each wheel sits on its own small module link that turns on a `continuous` joint with axis `0 0 1`.
- Arms: `revolute` joints. Elevators and extensions: `prismatic` joints. Each has a `<limit>` with lower, upper, velocity and effort. Position 0 is the folded starting pose and lies inside the limits. At most 4 separately driven joints. Parts that move together use `<mimic joint="..." multiplier="1"/>`.
- Directly inside `<robot>`: `<intake link="NAME" xyz="0.1 0 0" diameter="0.35"/>` where it grabs a cone or cube, and `<ejector link="NAME" xyz="0.1 0 0" direction="1 0 0" velocity="0.5"/>` where it lets go. NAME is the link of the claw or rollers.
- Useful heights: floor pieces are about 0.15 m above the carpet, the substation shelf 0.95 m, the middle row 0.60 m for cubes and 0.87 m for cones, the top row 0.90 m for cubes and 1.17 m for cones.

**2. Put the whole file text in the Python variable `urdf` and run this code.** Do not change the code.

```python
import gzip, base64, math, itertools, xml.etree.ElementTree as ET
ADDRESS = "https://lakerrobotics.github.io/arena/"
def check(text):
 R, bad = ET.fromstring(text), []
 nums = lambda e, k, d: [float(v) for v in (e.get(k) if e is not None and e.get(k) else d).split()]
 def pose(e):
  x, y, z = nums(e, "xyz", "0 0 0"); a, b, c = nums(e, "rpy", "0 0 0"); s, t = math.sin, math.cos
  return [[t(c)*t(b), t(c)*s(b)*s(a)-s(c)*t(a), t(c)*s(b)*t(a)+s(c)*s(a), x], [s(c)*t(b), s(c)*s(b)*s(a)+t(c)*t(a), s(c)*s(b)*t(a)-t(c)*s(a), y], [-s(b), t(b)*s(a), t(b)*t(a), z], [0, 0, 0, 1]]
 mul = lambda A, B: [[sum(A[i][k]*B[k][j] for k in range(4)) for j in range(4)] for i in range(4)]
 def turn(ax, q):
  n = math.sqrt(sum(v*v for v in ax)) or 1; x, y, z = [v/n for v in ax]; c, s, d = math.cos(q), math.sin(q), 1-math.cos(q)
  return [[c+x*x*d, x*y*d-z*s, x*z*d+y*s, 0], [y*x*d+z*s, c+y*y*d, y*z*d-x*s, 0], [z*x*d-y*s, z*y*d+x*s, c+z*z*d, 0], [0, 0, 0, 1]]
 links, joints = {l.get("name"): l for l in R.findall("link")}, R.findall("joint")
 kids = [j.find("child").get("link") for j in joints]; roots = [n for n in links if n not in kids]
 for n in kids + [j.find("parent").get("link") for j in joints]:
  if n not in links: bad.append(f"joint uses unknown link {n}")
 if len(roots) != 1 or len(set(kids)) != len(kids): bad.append(f"links must form one tree, but these hang on nothing: {roots}")
 if R.find(".//mesh") is not None: bad.append("mesh files are not allowed")
 for t in ("intake", "ejector"):
  if R.find(t) is None or R.find(t).get("link") not in links: bad.append(f"{t} is missing or names an unknown link")
 if sum("wheel" in j.get("name", "").lower() and j.get("type") == "continuous" for j in joints) < 2: bad.append("fewer than 2 drive wheels")
 arms = [j for j in joints if j.get("type") in ("revolute", "prismatic")]; lim = {}
 for j in arms:
  l = j.find("limit"); lo, up = (nums(l, "lower", "0")[0], nums(l, "upper", "0")[0]); lim[j.get("name")] = (lo, up)
  if not lo <= 0 <= up or lo == up: bad.append(f"limits of {j.get('name')} must include 0")
 kg = sum(float(l.find("inertial/mass").get("value")) if l.find("inertial/mass") is not None else 0 for l in links.values())
 if bad: return bad, []
 def size(q):
  lo, hi, todo = [9e9]*3, [-9e9]*3, [(roots[0], pose(None))]
  while todo:
   n, T = todo.pop()
   for v in links[n].findall("visual"):
    if "bumper" in v.get("name", ""): continue
    g, P = v.find("geometry")[0], mul(T, pose(v.find("origin"))); r = float(g.get("radius", 0)); h = nums(g, "size", "0 0 0") if g.tag == "box" else [2*r, 2*r, float(g.get("length", 2*r))]
    for i in range(3): e = sum(abs(P[i][k])*h[k]/2 for k in range(3)); lo[i] = min(lo[i], P[i][3]-e); hi[i] = max(hi[i], P[i][3]+e)
   for j in joints:
    if j.find("parent").get("link") != n: continue
    m, a = j.find("mimic"), nums(j.find("axis"), "xyz", "1 0 0"); s = q.get(j.get("name") if m is None else m.get("joint"), 0)
    if m is not None: s = s*float(m.get("multiplier", 1)) + float(m.get("offset", 0))
    M = turn(a, s) if j.get("type") == "revolute" else [[1, 0, 0, a[0]*s], [0, 1, 0, a[1]*s], [0, 0, 1, a[2]*s], [0, 0, 0, 1]] if j.get("type") == "prismatic" else pose(None)
    todo.append((j.find("child").get("link"), mul(mul(T, pose(j.find("origin"))), M)))
  return lo, hi
 lo, hi = size({}); free = [j.get("name") for j in arms if j.find("mimic") is None][:4]; out = top = 0
 for f in itertools.product((0, .25, .5, .75, 1), repeat=len(free)):
  a, b = size({n: lim[n][0] + k*(lim[n][1]-lim[n][0]) for n, k in zip(free, f)}); out = max(out, b[0]-hi[0], lo[0]-a[0], b[1]-hi[1], lo[1]-a[1]); top = max(top, b[2])
 I = 39.37; rows = [("Frame perimeter", 2*(hi[0]-lo[0]+hi[1]-lo[1])*I, 120, "in"), ("Starting height", hi[2]*I, 54, "in"), ("Reach past the frame", out*I, 48, "in"), ("Greatest height", top*I, 78, "in"), ("Weight", kg*2.2046, 125, "lb")]
 if abs(lo[2]) > .03: bad.append(f"lowest point is {lo[2]:.2f} m, but the wheels must touch height 0")
 return bad, [f"{n}: {v:.0f} {u} (limit {m}) {'OK' if v <= m+.5 else 'TOO BIG'}" for n, v, m, u in rows]
problems, rules = check(urdf); print("PROBLEMS:", problems or "none"); print("\n".join(rules))
open("/mnt/data/my-robot.urdf", "w", encoding="utf-8").write(urdf)
print(ADDRESS + "#robot=" + base64.urlsafe_b64encode(gzip.compress(urdf.encode("utf-8"), mtime=0)).decode().rstrip("="))
```

**3. Fix every problem it prints and run it again.** If a 2023 limit says TOO BIG, tell the student which one and suggest a change. The student may still drive it.

**4. Answer the student with exactly these things:**
- The 2023 check: the printed lines.
- A clickable link named **Drive my robot in Laker's Arena**. Copy the printed address exactly, every character.
- A download link for the file `my-robot.urdf`, as a backup.
- These directions:
  1. Open the link. Pick a nickname (never a real name) and press **Enter the arena**. Anyone on the internet can come in.
  2. Drive your robot with W A S D, a game controller or the touch sticks onto a glowing **RED** or **BLUE** circle at the field. That is your driver station.
  3. Move to where you want to start and give a **thumbs up**. The first person there is the game manager and presses **START MATCH**.
  4. In the match: R/F, T/G, Y/H, U/J move the arm joints, E picks up, Q lets go. The **HUMAN PLAYER** circles are for placing cones and cubes on the shelf.
  5. If the link does not work: enter the arena at https://lakerrobotics.github.io/arena/, open the **Robot room**, press **Open a robot file** and choose `my-robot.urdf`.

If you cannot run Python, show the whole URDF file in one code block, and tell the student to paste it in the Robot room of the arena. Never make up a link.

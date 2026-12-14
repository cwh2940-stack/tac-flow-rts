export type Point = { x: number; y: number };
export type CircleZone = Point & { radius: number };
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export function entryFraction(
  a: Point,
  b: Point,
  c: CircleZone,
): number | null {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    fx = a.x - c.x,
    fy = a.y - c.y;
  if (fx * fx + fy * fy <= c.radius * c.radius + 1e-7) return 0;
  const aa = dx * dx + dy * dy;
  if (aa < 1e-12) return null;
  const bb = 2 * (fx * dx + fy * dy),
    cc = fx * fx + fy * fy - c.radius * c.radius,
    dis = bb * bb - 4 * aa * cc;
  if (dis < 0) return null;
  const t = (-bb - Math.sqrt(dis)) / (2 * aa);
  return t >= 0 && t <= 1 ? t : null;
}
export function exposure(a: Point, b: Point, c: CircleZone): number {
  const len = distance(a, b);
  if (len < 1e-9) return 0;
  const dx = b.x - a.x,
    dy = b.y - a.y,
    fx = a.x - c.x,
    fy = a.y - c.y;
  const aa = len * len,
    bb = 2 * (fx * dx + fy * dy),
    cc = fx * fx + fy * fy - c.radius * c.radius;
  const dis = bb * bb - 4 * aa * cc;
  if (dis <= 0) return 0;
  const t1 = Math.max(0, (-bb - Math.sqrt(dis)) / (2 * aa)),
    t2 = Math.min(1, (-bb + Math.sqrt(dis)) / (2 * aa));
  return Math.max(0, t2 - t1) * len;
}
export const clear = (a: Point, b: Point, zones: CircleZone[]) =>
  zones.every((z) => entryFraction(a, b, z) === null);

// Small synthetic game board: deterministic A* around circular obstacles.
export function detourRoute(
  start: Point,
  goal: Point,
  zones: CircleZone[],
): Point[] | null {
  const blocks = zones.map((z) => ({ ...z, radius: z.radius + 35 }));
  let escape = { ...start };
  for (let attempt = 0; attempt < 12; attempt++) {
    const z = blocks.find((z) => distance(escape, z) <= z.radius + 20);
    if (!z) break;
    const angle =
      distance(escape, z) < 1
        ? Math.atan2(start.y - goal.y, start.x - goal.x)
        : Math.atan2(escape.y - z.y, escape.x - z.x);
    escape = {
      x: z.x + Math.cos(angle) * (z.radius + 90),
      y: z.y + Math.sin(angle) * (z.radius + 90),
    };
  }
  const prefix = distance(start, escape) > 1 ? [escape] : [];
  if (clear(escape, goal, blocks)) return [...prefix, goal];
  if (blocks.some((z) => distance(goal, z) <= z.radius)) return null;
  const cell = 40;
  const minX =
    Math.floor(
      (Math.min(start.x, goal.x, ...blocks.map((z) => z.x - z.radius)) - 200) /
        cell,
    ) * cell;
  const minY =
    Math.floor(
      (Math.min(start.y, goal.y, ...blocks.map((z) => z.y - z.radius)) - 200) /
        cell,
    ) * cell;
  const maxX =
    Math.max(start.x, goal.x, ...blocks.map((z) => z.x + z.radius)) + 200;
  const maxY =
    Math.max(start.y, goal.y, ...blocks.map((z) => z.y + z.radius)) + 200;
  const cols = Math.ceil((maxX - minX) / cell) + 1,
    rows = Math.ceil((maxY - minY) / cell) + 1;
  if (cols * rows > 30000) return null;
  const point = (id: number) => ({
    x: minX + (id % cols) * cell,
    y: minY + Math.floor(id / cols) * cell,
  });
  const nearest = (p: Point) =>
    Math.round((p.x - minX) / cell) + Math.round((p.y - minY) / cell) * cols;
  const begin = nearest(escape),
    end = nearest(goal);
  const scores = new Map<number, number>([[begin, 0]]),
    parents = new Map<number, number>();
  const open = [begin],
    closed = new Set<number>();
  while (open.length) {
    open.sort(
      (a, b) =>
        scores.get(b)! +
        distance(point(b), goal) -
        (scores.get(a)! + distance(point(a), goal)),
    );
    const current = open.pop()!;
    if (closed.has(current)) continue;
    if (current === end) {
      const path = [goal];
      let id = current;
      while (id !== begin) {
        path.push(point(id));
        id = parents.get(id)!;
      }
      path.push(escape);
      path.reverse();
      const smooth: Point[] = [];
      let from = escape;
      let i = 1;
      while (i < path.length) {
        let best = i;
        for (let j = i + 1; j < path.length; j++) {
          if (clear(from, path[j], blocks)) best = j;
        }
        smooth.push(path[best]);
        from = path[best];
        i = best + 1;
      }
      return [...prefix, ...smooth];
    }
    closed.add(current);
    const x = current % cols,
      y = Math.floor(current / cols);
    for (const [ox, oy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const nx = x + ox,
        ny = y + oy;
      if (nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue;
      const id = nx + ny * cols;
      if (closed.has(id) || !clear(point(current), point(id), blocks)) continue;
      const score = scores.get(current)! + Math.hypot(ox, oy) * cell;
      if (score < (scores.get(id) ?? Infinity)) {
        scores.set(id, score);
        parents.set(id, current);
        open.push(id);
      }
    }
  }
  return null;
}

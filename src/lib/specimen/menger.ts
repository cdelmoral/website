export type Point3 = readonly [number, number, number];
export type Face = readonly [Point3, Point3, Point3, Point3];

const subdivision = [0, 1, 2];
const offsets = subdivision.flatMap((x) =>
  subdivision.flatMap((y) =>
    subdivision
      .map((z): Point3 => [x, y, z])
      .filter((offset) => offset.filter((coordinate) => coordinate === 1).length <= 1),
  ),
);

const axes = [0, 1, 2] as const;
const corners = [[0, 0], [1, 0], [1, 1], [0, 1]] as const;

export function generateMengerSponge(depth: number) {
  if (!Number.isSafeInteger(depth) || depth < 0) {
    throw new RangeError("Menger sponge depth must be a nonnegative integer");
  }

  let cells: Point3[] = [[0, 0, 0]];
  const side = subdivision.length ** depth;
  for (let level = 0; level < depth; level++) {
    const children: Point3[] = [];
    for (const [x, y, z] of cells) {
      const baseX = subdivision.length * x;
      const baseY = subdivision.length * y;
      const baseZ = subdivision.length * z;
      for (const [dx, dy, dz] of offsets) {
        children.push([baseX + dx, baseY + dy, baseZ + dz]);
      }
    }
    cells = children;
  }

  // The empty border lets all six neighbor lookups use a single integer offset.
  const stride = side + 2;
  const steps = [stride * stride, stride, 1];
  const cellIndex = ([x, y, z]: Point3) =>
    (x + 1) * steps[0] + (y + 1) * steps[1] + (z + 1);
  const occupied = new Set(cells.map(cellIndex));
  const faces: Face[] = [];
  for (const cell of cells) {
    const index = cellIndex(cell);
    for (const axis of axes) {
      for (const direction of [-1, 1]) {
        if (occupied.has(index + direction * steps[axis])) continue;

        const vertex = ([u, v]: readonly [number, number]): Point3 => {
          const point: [number, number, number] = [...cell];
          point[axis] += direction === 1 ? 1 : 0;
          point[(axis + 1) % 3] += u;
          point[(axis + 2) % 3] += v;
          return point;
        };
        const [a, b, c, d] = corners.map(vertex);
        faces.push(direction === 1 ? [a, b, c, d] : [d, c, b, a]);
      }
    }
  }

  return { cubeCount: cells.length, faces, side };
}

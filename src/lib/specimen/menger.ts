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
  for (let level = 0; level < depth; level++) {
    cells = cells.flatMap(([x, y, z]) =>
      offsets.map(([dx, dy, dz]): Point3 => [
        subdivision.length * x + dx,
        subdivision.length * y + dy,
        subdivision.length * z + dz,
      ]),
    );
  }

  const occupied = new Set(cells.map((cell) => cell.join(",")));
  const faces: Face[] = [];
  for (const cell of cells) {
    for (const axis of axes) {
      for (const direction of [-1, 1]) {
        const neighbor: [number, number, number] = [...cell];
        neighbor[axis] += direction;
        if (occupied.has(neighbor.join(","))) continue;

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

  return { cubeCount: cells.length, faces, side: subdivision.length ** depth };
}

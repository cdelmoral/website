import { generateMengerSponge, type Face, type Point3 } from "./menger";
import { cameraAxes, defaultView, faceTone, height, pixelsPerSide, width } from "./orthographic";

type Axis = 0 | 1 | 2;
type Surface = { center: Point3; axis: Axis; direction: number; depth: number };
const axes = [0, 1, 2] as const;

function prepareSurfaces(faces: readonly Face[], side: number) {
  const center = side / 2;
  return faces.map(([a, b, c]): Surface => {
    // Opposite corners fix the center. Winding determines which side is exposed.
    const axis = axes.find((index) => a[index] === c[index])!;
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const direction = (b[u] - a[u]) * (c[v] - b[v]) - (b[v] - a[v]) * (c[u] - b[u]);
    return {
      center: [(a[0] + c[0]) / 2 - center, (a[1] + c[1]) / 2 - center, (a[2] + c[2]) / 2 - center],
      axis,
      direction,
      depth: 0,
    };
  });
}

export function createMeshCache() {
  const meshes = new Map<number, { cubeCount: number; side: number; surfaces: Surface[] }>();

  return (depth: number) => {
    let mesh = meshes.get(depth);
    if (!mesh) {
      const { faces, side, cubeCount } = generateMengerSponge(depth);
      mesh = { cubeCount, side, surfaces: prepareSurfaces(faces, side) };
      meshes.set(depth, mesh);
    }
    return mesh;
  };
}

export function createCanvasRenderer(context: CanvasRenderingContext2D) {
  const visible: Surface[] = [];
  const stamps = axes.map(() => {
    const offscreen = typeof OffscreenCanvas === "undefined" ? undefined : new OffscreenCanvas(1, 1);
    return offscreen?.getContext("2d") ??
      document.createElement("canvas").getContext("2d")!;
  });
  const compareDepth = (a: Surface, b: Surface) => a.depth - b.depth;

  return (
    surfaces: readonly Surface[],
    side: number,
    view: typeof defaultView,
    tones: readonly string[],
    paper: string,
  ) => {
    const { right, forward, up } = cameraAxes(view);
    const [fx, fy, fz] = forward;
    const visibleDirection = forward.map(Math.sign);
    visible.length = 0;
    for (const surface of surfaces) {
      if (surface.direction !== visibleDirection[surface.axis]) continue;
      const [x, y, z] = surface.center;
      surface.depth = x * fx + y * fy + z * fz;
      visible.push(surface);
    }
    visible.sort(compareDepth);

    const { width: pixelWidth, height: pixelHeight } = context.canvas;
    const [rx, ry] = right.map((value) => value * pixelsPerSide * pixelWidth / (side * width));
    const [ux, uy, uz] = up.map((value) => -value * pixelsPerSide * pixelHeight / (side * height));
    const horizontal = [rx, ry, 0];
    const vertical = [ux, uy, uz];
    const lineWidth = 0.55 * pixelWidth / width;

    const originX = pixelWidth / 2;
    const originY = pixelHeight / 2;
    const shapes = axes.map((axis) => {
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      const ax = horizontal[u] / 2;
      const ay = vertical[u] / 2;
      const bx = horizontal[v] / 2;
      const by = vertical[v] / 2;
      const sign = visibleDirection[axis];
      const color = tones[faceTone(sign * right[axis], sign * forward[axis], sign * up[axis])];
      const path = new Path2D();
      path.moveTo(-ax - bx, -ay - by);
      path.lineTo(ax - bx, ay - by);
      path.lineTo(ax + bx, ay + by);
      path.lineTo(-ax + bx, -ay + by);
      path.closePath();
      return {
        path,
        color,
        spanX: 2 * (Math.abs(ax) + Math.abs(bx)),
        spanY: 2 * (Math.abs(ay) + Math.abs(by)),
      };
    });

    context.clearRect(0, 0, pixelWidth, pixelHeight);

    // At depths 0–2, draw the shared outlines directly at subpixel positions.
    // The denser surface at depth 3 benefits from rasterizing each outline once.
    if (side <= 9) {
      context.lineWidth = lineWidth;
      context.lineJoin = "round";
      context.strokeStyle = paper;
      let lastAxis = -1;
      for (const { center: [x, y, z], axis } of visible) {
        const { color, path } = shapes[axis];
        if (lastAxis !== axis) {
          context.fillStyle = color;
          lastAxis = axis;
        }
        context.setTransform(1, 0, 0, 1, originX + x * rx + y * ry, originY + x * ux + y * uy + z * uz);
        context.fill(path);
        context.stroke(path);
      }
      context.resetTransform();
      return;
    }

    const padding = 2 * Math.ceil(lineWidth / 2 + 1);
    const tiles = stamps.map((stamp, axis) => {
      const { path, color, spanX, spanY } = shapes[axis];
      const tileWidth = Math.ceil(spanX) + padding;
      const tileHeight = Math.ceil(spanY) + padding;
      const cx = tileWidth / 2;
      const cy = tileHeight / 2;
      if (stamp.canvas.width !== tileWidth) stamp.canvas.width = tileWidth;
      if (stamp.canvas.height !== tileHeight) stamp.canvas.height = tileHeight;
      stamp.resetTransform();
      stamp.clearRect(0, 0, tileWidth, tileHeight);
      stamp.translate(cx, cy);
      stamp.lineWidth = lineWidth;
      stamp.lineJoin = "round";
      stamp.strokeStyle = paper;
      stamp.fillStyle = color;
      stamp.fill(path);
      stamp.stroke(path);
      return {
        image: "transferToImageBitmap" in stamp.canvas
          ? stamp.canvas.transferToImageBitmap()
          : stamp.canvas,
        originX: originX - cx,
        originY: originY - cy,
      };
    });

    for (const { center: [x, y, z], axis } of visible) {
      const tile = tiles[axis];
      // Align to backing-store pixels so copies need no resampling.
      context.drawImage(
        tile.image,
        Math.round(tile.originX + x * rx + y * ry),
        Math.round(tile.originY + x * ux + y * uy + z * uz),
      );
    }
    for (const { image } of tiles) {
      if ("close" in image) image.close();
    }
  };
}

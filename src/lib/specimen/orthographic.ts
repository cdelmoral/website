import type { Face, Point3 } from "./menger";

const width = 480;
const height = 350;
export const defaultView = { yaw: 0.65, pitch: 0.5 };

const defaultHorizontalSpan = Math.cos(defaultView.yaw) + Math.sin(defaultView.yaw);
const defaultVerticalSpan =
  Math.cos(defaultView.pitch) + Math.sin(defaultView.pitch) * defaultHorizontalSpan;
const pixelsPerSide = fitScale(defaultHorizontalSpan, defaultVerticalSpan);

function fitScale(horizontalSpan: number, verticalSpan: number) {
  return Math.min(410 / horizontalSpan, 290 / verticalSpan);
}

function dot([ax, ay, az]: Point3, [bx, by, bz]: Point3) {
  return ax * bx + ay * by + az * bz;
}

function cross([ax, ay, az]: Point3, [bx, by, bz]: Point3): Point3 {
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

function subtract([ax, ay, az]: Point3, [bx, by, bz]: Point3): Point3 {
  return [ax - bx, ay - by, az - bz];
}

export function renderOrthographic(
  faces: readonly Face[],
  view?: { yaw: number; pitch: number; side: number },
) {
  const { yaw, pitch } = view ?? defaultView;
  const right: Point3 = [Math.cos(yaw), -Math.sin(yaw), 0];
  const forward: Point3 = [
    Math.sin(yaw) * Math.cos(pitch),
    Math.cos(yaw) * Math.cos(pitch),
    Math.sin(pitch),
  ];
  const up = cross(right, forward);

  const visible = [];
  let left = Infinity;
  let top = Infinity;
  let rightEdge = -Infinity;
  let bottom = -Infinity;
  for (const face of faces) {
    const [a, b, c] = face;
    const normal = cross(subtract(b, a), subtract(c, a));
    if (dot(normal, forward) <= 0) continue;
    const depth = face.reduce((sum, vertex) => sum + dot(vertex, forward), 0) / face.length;
    const brightness =
      (dot(normal, forward) + 0.8 * dot(normal, up) - 0.6 * dot(normal, right)) /
      Math.hypot(...normal);
    const tone = Math.round(5 * Math.max(0, Math.min(1, brightness)));
    const points = face.map((vertex) => {
      const x = dot(vertex, right);
      const y = -dot(vertex, up);
      left = Math.min(left, x);
      top = Math.min(top, y);
      rightEdge = Math.max(rightEdge, x);
      bottom = Math.max(bottom, y);
      return [x, y] as const;
    });
    visible.push({ depth, tone, points });
  }

  // Keep the original fit for static illustrations and use its scale throughout rotation.
  const scale = view ? pixelsPerSide / view.side : fitScale(rightEdge - left, bottom - top);
  const centerX = (left + rightEdge) / 2;
  const centerY = (top + bottom) / 2;
  // Draw distant faces first so nearer faces occlude them, including inside the tunnels.
  const paths = visible.sort((a, b) => a.depth - b.depth).map(({ tone, points }) => {
    const coordinates = points.map(([x, y]) =>
      `${((x - centerX) * scale + width / 2).toFixed(1)} ${((y - centerY) * scale + height / 2).toFixed(1)}`,
    );
    return `<path class="tone-${tone}" d="M${coordinates.join("L")}Z"/>`;
  });

  return { width, height, paths: paths.join("") };
}

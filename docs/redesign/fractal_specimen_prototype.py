"""Geometry and offline rendering for the throwaway fractal comparison."""
from base64 import b64encode
from io import BytesIO
from itertools import combinations, product
from math import cos, sin, sqrt

import numpy as np
from PIL import Image


def menger_sponge(depth):
    offsets = [p for p in product(range(3), repeat=3) if p.count(1) <= 1]
    cells = [(0, 0, 0)]
    for _ in range(depth):
        cells = [tuple(3 * a + b for a, b in zip(cell, offset))
                 for cell in cells for offset in offsets]
    occupied = set(cells)
    for cell in cells:
        for axis in range(3):
            for sign in (-1, 1):
                neighbor = list(cell)
                neighbor[axis] += sign
                if tuple(neighbor) in occupied:
                    continue
                face = []
                for u, v in [(0, 0), (1, 0), (1, 1), (0, 1)]:
                    vertex = list(cell)
                    vertex[axis] += int(sign == 1)
                    vertex[(axis + 1) % 3] += u
                    vertex[(axis + 2) % 3] += v
                    face.append(vertex)
                yield face if sign == 1 else face[::-1]


def sierpinski_tetrahedron(depth):
    height = sqrt(4.5)
    side_y = 1.5 * sqrt(3) / 2
    cells = [np.array([(0, 0, 3 * height / 4), (1.5, 0, -height / 4),
                       (-.75, side_y, -height / 4), (-.75, -side_y, -height / 4)])]
    for _ in range(depth):
        cells = [(cell + corner) / 2 for cell in cells for corner in cell]
    for cell in cells:
        for indices in combinations(range(4), 3):
            face = cell[list(indices)]
            opposite = cell[6 - sum(indices)]
            normal = np.cross(face[1] - face[0], face[2] - face[0])
            yield face[::-1] if normal @ (opposite - face[0]) > 0 else face


def camera(yaw, pitch):
    right = np.array([cos(yaw), -sin(yaw), 0])
    forward = np.array([sin(yaw) * cos(pitch), cos(yaw) * cos(pitch), sin(pitch)])
    up = np.cross(right, forward)
    return right, up, forward


def mesh_svg(faces, yaw, pitch, description):
    faces = np.asarray(list(faces), dtype=float)
    right, up, forward = camera(yaw, pitch)
    normals = np.cross(faces[:, 1] - faces[:, 0], faces[:, 2] - faces[:, 0])
    visible = normals @ forward > 0
    faces, normals = faces[visible], normals[visible]
    depths = faces.mean(axis=1) @ forward
    screen = np.stack((faces @ right, faces @ -up), axis=-1)
    low = screen.min(axis=(0, 1))
    high = screen.max(axis=(0, 1))
    screen = (screen - (low + high) / 2) * min(np.array([410, 290]) / (high - low)) + [240, 175]
    normalized = normals / np.linalg.norm(normals, axis=1)[:, None]
    brightness = np.clip(normalized @ (forward + up * .8 - right * .6), 0, 1)
    paths = []
    for index in np.argsort(depths, kind="stable"):
        tone = round(brightness[index] * 5)
        coords = "L".join(f"{x:.1f} {y:.1f}" for x, y in screen[index])
        paths.append(f'<path class="tone-{tone}" d="M{coords}Z"/>')
    return (f'<svg viewBox="0 0 480 350" width="480" height="350" role="img" '
            f'aria-label="{description}">{"".join(paths)}</svg>')


def bulb_distance(points, power, iterations, bailout):
    # Spherical power and distance estimate from Ray Tracing Gems II, chapter 33.
    orbit = points.copy()
    derivative = np.ones(len(points))
    active = np.ones(len(points), dtype=bool)
    for _ in range(iterations):
        radius = np.linalg.norm(orbit, axis=1)
        active &= radius < bailout
        if not active.any():
            break
        r = np.maximum(radius[active], 1e-12)
        x, y, z = orbit[active].T
        theta = power * np.arccos(np.clip(z / r, -1, 1))
        phi = power * np.arctan2(y, x)
        direction = np.array([np.sin(theta) * np.cos(phi), np.sin(theta) * np.sin(phi), np.cos(theta)]).T
        derivative[active] = power * r ** (power - 1) * derivative[active] + 1
        orbit[active] = points[active] + r[:, None] ** power * direction
    radius = np.linalg.norm(orbit, axis=1)
    return .5 * np.maximum(np.log(np.maximum(radius, 1e-12)), 0) * radius / derivative


def bulb_webp(power, iterations, bailout):
    width, height = 480, 350
    right, up, forward = camera(.6, .35)
    x, y = np.meshgrid(np.arange(width) - (width - 1) / 2, (height - 1) / 2 - np.arange(height))
    starts = (x.ravel()[:, None] * right + y.ravel()[:, None] * up) * .0075 + 2.2 * forward
    travel = np.zeros(len(starts))
    hit = np.zeros(len(starts), dtype=bool)
    for _ in range(88):
        indices = np.flatnonzero(~hit & (travel < 4.4))
        if not len(indices):
            break
        points = starts[indices] - travel[indices, None] * forward
        distance = bulb_distance(points, power, iterations, bailout)
        hit[indices[distance < .0018]] = True
        travel[indices] += np.where(distance < .0018, 0, .8 * distance)

    points = starts[hit] - travel[hit, None] * forward
    gradients = np.stack([
        bulb_distance(points + offset, power, iterations, bailout)
        - bulb_distance(points - offset, power, iterations, bailout)
        for offset in np.eye(3) * .002
    ], axis=-1)
    normals = gradients / np.maximum(np.linalg.norm(gradients, axis=1)[:, None], 1e-12)
    light = forward + .6 * up - .5 * right
    diffuse = np.clip(normals @ (light / np.linalg.norm(light)), 0, 1)
    depth_shade = np.clip((travel[hit] - 1.15) * .65, 0, .6)
    intensity = np.clip(.24 + .84 * diffuse - .4 * depth_shade, 0, 1)
    pixels = np.zeros((len(starts), 4), dtype=np.uint8)
    pixels[hit, :3] = np.array([104, 36, 21]) + intensity[:, None] * np.array([151, 115, 50])
    pixels[hit, 3] = 255
    image = Image.fromarray(pixels.reshape(height, width, 4))
    output = BytesIO()
    image.save(output, format="WEBP", quality=84, method=6)
    asset = output.getvalue()
    return (f'<img src="data:image/webp;base64,{b64encode(asset).decode()}" width="{width}" height="{height}" '
            'alt="A shaded orange fractal bulb made up of smaller rounded lobes and creases">'), len(asset)


def fractal_plates():
    bulb, size = bulb_webp(8, 16, 4)
    print(f"Mandelbulb standalone WebP: {size} bytes")
    return [
        ("a", "Menger sponge", "Depth = 2 · 400 cubes · scale = ⅓",
         "Remove the center and six face centers at each subdivision to open tunnels through the cube.",
         mesh_svg(menger_sponge(2), .65, .5, "A three-dimensional cube perforated by square tunnels")),
        ("b", "Sierpiński tetrahedron", "Depth = 3 · 64 tetrahedra · scale = ½",
         "Four half-size copies occupy the corners at each step, leaving a hollow center.",
         mesh_svg(sierpinski_tetrahedron(3), .83, .33, "A triangular pyramid assembled from smaller pyramids")),
        ("c", "Mandelbulb", "Power = 8 · iterations = 16 · bailout = 4",
         "A spherical power map gives the bulb smaller rounded lobes along its surface.",
         bulb),
    ]

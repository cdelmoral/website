"""Throwaway comparison. Run python3 docs/redesign/generate-specimen-prototype.py."""
from gzip import compress
from itertools import combinations
from math import cos, pi, sin
from pathlib import Path
import re
import sys


def trefoil(p, q, major_radius, tube_radius, samples):
    points = []
    for sample in range(samples):
        t = 2 * pi * sample / samples
        radius = major_radius + tube_radius * cos(q * t)
        points.append((radius * cos(p * t), radius * sin(p * t), tube_radius * sin(q * t)))
    return [points + points[:1]]


def tetrahedron(depth):
    vertices = [(1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1)]
    cells = [vertices]
    for _ in range(depth):
        cells = [
            [tuple((a + b) / 2 for a, b in zip(corner, vertex)) for vertex in cell]
            for cell in cells
            for corner in cell
        ]
    return [edge for cell in cells for edge in combinations(cell, 2)]


def lorenz(sigma, rho, beta, dt, initial, warm_up, steps, stride):
    # Classical fourth-order Runge–Kutta. The plotted path skips the transient.
    def derivative(point):
        x, y, z = point
        return (sigma * (y - x), x * (rho - z) - y, x * y - beta * z)

    def advance(point, slope, step):
        return tuple(value + step * rate for value, rate in zip(point, slope))

    point = initial
    path = []
    for step in range(warm_up + steps + 1):
        if step >= warm_up and (step - warm_up) % stride == 0:
            path.append(point)
        k1 = derivative(point)
        k2 = derivative(advance(point, k1, dt / 2))
        k3 = derivative(advance(point, k2, dt / 2))
        k4 = derivative(advance(point, k3, dt))
        point = tuple(
            value + dt * (a + 2 * b + 2 * c + d) / 6
            for value, a, b, c, d in zip(point, k1, k2, k3, k4)
        )
    return [path]


def orthographic(azimuth, elevation):
    def project(x, y, z):
        horizontal = cos(azimuth) * x - sin(azimuth) * y
        depth = sin(azimuth) * x + cos(azimuth) * y
        return horizontal, cos(elevation) * z - sin(elevation) * depth

    return project


def svg(paths, project, description, weight):
    projected = [[project(*point) for point in path] for path in paths]
    xs, ys = zip(*(point for path in projected for point in path))
    center_x = (min(xs) + max(xs)) / 2
    center_y = (min(ys) + max(ys)) / 2
    scale = min(410 / (max(xs) - min(xs)), 284 / (max(ys) - min(ys)))
    commands = []
    for path in projected:
        points = [
            f"{240 + (x - center_x) * scale:.1f} {175 - (y - center_y) * scale:.1f}"
            for x, y in path
        ]
        commands.append("M" + "L".join(points))
    return (
        f'<svg viewBox="0 0 480 350" width="480" height="350" role="img" aria-label="{description}">'
        f'<path fill="none" stroke="currentColor" stroke-width="{weight}" '
        'stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" '
        f'd="{"".join(commands)}"/></svg>'
    )


plates = [
    ("a", "Trefoil torus knot", "p = 2 · q = 3 · R = 2 · r = 0.82",
     "One closed curve winds twice around the torus axis and three times around its tube.",
     svg(trefoil(2, 3, 2, .82, 200), orthographic(.35, .85),
         "Projected trefoil with three interwoven lobes", 2)),
    ("b", "Sierpiński tetrahedron", "Depth = 3 · 64 tetrahedra · scale = ½",
     "At each step, four half-size copies occupy the corners.",
     svg(tetrahedron(3), orthographic(.26, .21),
         "Wireframe tetrahedron made of smaller tetrahedra separated by triangular gaps", 1)),
    ("c", "Lorenz attractor", "σ = 10 · ρ = 28 · β = 8/3 · Δt = 0.01",
     'The trajectory switches between two lobes in the <i>x</i>–<i>z</i> projection. '
     '<a href="https://journals.ametsoc.org/view/journals/atsc/20/2/1520-0469_1963_020_0130_dnf_2_0_co_2.xml">Lorenz, 1963</a>',
     svg(lorenz(10, 28, 8 / 3, .01, (1, 1, 1), 500, 2500, 4), lambda x, y, z: (x, z),
         "Two lobes traced by a single trajectory in the x–z plane", .9)),
]

fractals = "--fractals" in sys.argv
if fractals:
    from fractal_specimen_prototype import fractal_plates
    plates = fractal_plates()

folder = Path(__file__).resolve().parent
page = (folder / "homepage-site-status-prototype.html").read_text()
page = page.replace("Homepage site status prototype", "Launch specimen prototype")
figures = []
for key, name, parameters, caption, plot in plates:
    parameter_groups = " · ".join(f"<span>{group}</span>" for group in parameters.split(" · "))
    figures.append(f"""<figure class="plate" id="specimen-{key}">
      <div class="plot">{plot}</div>
      <figcaption><strong>Specimen · {name}</strong><br>
        <span class="parameters">{parameter_groups}</span>
        <p>{caption}</p>
      </figcaption>
    </figure>""")
    figure = figures[-1].encode()
    print(f"{name}: markup {len(plot.encode())} bytes, figure gzip {len(compress(figure, mtime=0))} bytes")

page = re.sub(r'<figure id="specimen">.*?</figure>', lambda _: '<div class="specimens">' + "\n".join(figures) + '</div>', page, flags=re.S)
page = page.replace("</style>", """
.specimens{min-width:0}
.plate{display:none}
.plate:first-child,.plate:target{display:block}
.specimens:has(.plate:target) .plate:not(:target){display:none}
.plot svg{display:block;width:100%;height:auto;max-height:350px;color:var(--accent)}
.parameters span{white-space:nowrap}
figcaption strong{color:var(--ink)}
figcaption p{margin-top:4px;font:14px/1.45 system-ui,sans-serif}
.prototype{position:fixed;z-index:1;bottom:8px;left:50%;transform:translateX(-50%);
  width:max-content;max-width:calc(100% - 16px);justify-content:center;gap:0 8px;
  padding:4px 8px;background:var(--paper);border:1px solid var(--rule)}
.prototype a{min-width:44px;min-height:44px;display:grid;place-items:center}
.sheet{padding-bottom:112px}
@media(prefers-color-scheme:dark){
  :root:not([data-theme=light]){color-scheme:dark;--paper:#191917;--ink:#f0eee7;--muted:#bcb7ad;--rule:#67635c;--accent:#ff784d}
  :root:not([data-theme=light]) .online::before{background:#64cb7d}
}
@media(max-width:640px){.plot svg{max-height:230px}}
</style>""")
links = " ".join(
    f'<a href="?variant={key}#specimen-{key}" aria-label="{name}">{key.upper()}</a>'
    for key, name, *_ in plates
)
page = re.sub(r'<aside class="prototype".*?</script>', lambda _: f"""<aside class="prototype" aria-label="Prototype controls">
  <span>Prototype</span> {links}
  <button id="theme" type="button" hidden>Switch theme</button>
</aside>
</div>
</div>
<script>
  const root = document.documentElement;
  const variants = ['a', 'b', 'c'];
  const active = () => location.hash.slice(-1);
  const markActive = () => {{
    for (const link of document.querySelectorAll('.prototype a')) {{
      if ((active() || 'a') === link.hash.slice(-1)) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }}
  }};
  const selected = new URLSearchParams(location.search).get('variant');
  if (!location.hash && variants.includes(selected)) {{
    location.replace('#specimen-' + selected);
  }}
  markActive();
  addEventListener('hashchange', markActive);
  addEventListener('keydown', event => {{
    if (event.target.closest('input,textarea,select,[contenteditable]') ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const index = Math.max(0, variants.indexOf(active()));
    const next = variants[(index + (event.key === 'ArrowLeft' ? 2 : 1)) % variants.length];
    event.preventDefault();
    location.href = '?variant=' + next + '#specimen-' + next;
  }});
  const theme = document.querySelector('#theme');
  theme.hidden = false;
  theme.addEventListener('click', () => {{
    root.dataset.theme = getComputedStyle(root).colorScheme === 'dark' ? 'light' : 'dark';
  }});
</script>""", page, flags=re.S)
if fractals:
    page = page.replace("</style>", """
.plot img{height:auto}
.plot .tone-0{fill:#832f1b}
.plot .tone-1{fill:#a33c22}
.plot .tone-2{fill:#c54a27}
.plot .tone-3{fill:#de582d}
.plot .tone-4{fill:#ed713c}
.plot .tone-5{fill:#fa9256}
.plot path[class^=tone-]{stroke:var(--paper);stroke-width:.55;stroke-linejoin:round}
</style>""")
(folder / ("fractal-specimen-prototype.html" if fractals else "first-specimen-prototype.html")).write_text(page)

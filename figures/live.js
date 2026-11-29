// The moving parts of the two "Off the clock" figures. build.mjs wraps this file and defines
// FIGURES (the drawings and the few screen vectors the motion needs) above it.

const still = matchMedia("(prefers-reduced-motion: reduce)");
const ease = (t) => t * t * (3 - 2 * t);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function mount(name, setup) {
  const stage = document.querySelector(`.hobby-stage[data-figure="${name}"]`);
  if (!stage) return;
  stage.innerHTML = FIGURES[name].svg;
  const plate = stage.closest(".hobby-plate");
  const act = setup({
    svg: stage.querySelector("svg"),
    readout: plate.querySelector("[data-readout]"),
    hint: plate.querySelector("[data-hint]"),
    data: FIGURES[name],
    stage,
  });
  stage.addEventListener("click", act);
  stage.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    act();
  });
}

const write = (node, text) => {
  if (node && node.textContent !== text) node.textContent = text;
};

// Fig. 1: one press runs one shutter cycle. The button goes down, the five leaf blades swing shut
// and open again, the button comes back up, and the frame counter moves on.
mount("camera", ({ svg, readout, data }) => {
  const button = svg.querySelector('[data-part="button"]');
  const blades = [...svg.querySelectorAll("[data-blade]")].map((node) => ({ node, x: node.dataset.px, y: node.dataset.py }));
  const DOWN = 70, CLOSED = 150, OPENING = 210, OPEN = 360, UP = 460;
  let frames = 0;
  let start = 0;
  let frame = 0;
  let pending = false;

  const show = () => write(readout, `f/4 · 1/250 · frame ${frames}`);
  function pose(elapsed) {
    const press = elapsed < DOWN ? ease(elapsed / DOWN) : elapsed < OPEN ? 1 : 1 - ease(clamp((elapsed - OPEN) / (UP - OPEN), 0, 1));
    const shut = elapsed < DOWN ? 0 : elapsed < CLOSED ? ease((elapsed - DOWN) / (CLOSED - DOWN)) : elapsed < OPENING ? 1 : 1 - ease(clamp((elapsed - OPENING) / (OPEN - OPENING), 0, 1));
    button.setAttribute("transform", `translate(${(data.press[0] * press).toFixed(2)} ${(data.press[1] * press).toFixed(2)})`);
    for (const blade of blades) blade.node.setAttribute("transform", `rotate(${(data.blades * shut).toFixed(2)} ${blade.x} ${blade.y})`);
  }
  function tick(now) {
    const elapsed = now - start;
    if (pending && elapsed >= CLOSED) {
      pending = false;
      show();
    }
    pose(Math.min(elapsed, UP));
    frame = elapsed < UP ? requestAnimationFrame(tick) : 0;
  }
  show();
  return () => {
    frames += 1;
    if (still.matches) return show();
    pending = true;
    start = performance.now();
    if (!frame) frame = requestAnimationFrame(tick);
  };
});

// Fig. 2: one shot. 18 g in, 36 g out. The pump pre-infuses at low pressure, ramps to about 9 bar,
// and the first drops reach the cup after about 8 s; the shot stops itself at 36 g (about 27 s) or
// when clicked. It plays at twice real time; the readout counts shot seconds.
mount("espresso", ({ svg, readout, hint, data, stage }) => {
  const SPEED = 2;
  const TARGET = 36;
  const needle = svg.querySelector('[data-part="needle"]');
  const level = svg.querySelector('[data-part="level"]');
  const coffee = svg.querySelector('[data-part="coffee"]');
  const crema = svg.querySelector('[data-part="crema"]');
  const streams = [...svg.querySelectorAll('[data-part="stream"]')];
  const { cup, gauge, zVector, spoutTips, surfaceAt } = data;

  let mode = "idle";
  let t = 0, grams = 0, bar = 0, shown = 0, flow = 0, offAt = 0, offBar = 0;
  let last = 0, frame = 0, visible = false;

  // Liquid height in the cup (a frustum) for a volume in ml, and the radius of its surface there.
  const radiusAt = (h) => cup.bottom + ((cup.top - cup.bottom) * h) / cup.height;
  const volumeAt = (h) => (Math.PI * h * (cup.bottom ** 2 + cup.bottom * radiusAt(h) + radiusAt(h) ** 2)) / 3000;
  function heightOf(ml) {
    let low = 0, high = cup.height;
    for (let step = 0; step < 24; step++) {
      const mid = (low + high) / 2;
      if (volumeAt(mid) < ml) low = mid;
      else high = mid;
    }
    return low;
  }

  function pumpPressure(time) {
    if (time < 4) return 3 * ease(time / 4);
    if (time < 6) return 3;
    if (time < 9) return 3 + 6 * ease((time - 6) / 3);
    return 9 + 0.15 * Math.sin(time * 2.3);
  }

  function draw() {
    needle.setAttribute("transform", `rotate(${(gauge.zero + gauge.perBar * shown).toFixed(2)})`);
    const h = grams > 0.05 ? heightOf(grams * 1.12) : 0;
    const r = grams > 0.05 ? radiusAt(h) : 0;
    level.setAttribute("transform", `translate(${(zVector[0] * h).toFixed(2)} ${(zVector[1] * h).toFixed(2)})`);
    coffee.setAttribute("r", r.toFixed(2));
    crema.setAttribute("r", (r * 0.78).toFixed(2));
    streams.forEach((stream, index) => {
      if (flow < 0.04) return stream.setAttribute("d", "");
      const [x, y0] = spoutTips[index];
      const y1 = surfaceAt[index][1] + zVector[1] * h;
      stream.setAttribute("d", `M${x.toFixed(2)} ${y0.toFixed(2)}L${x.toFixed(2)} ${y1.toFixed(2)}`);
      stream.style.strokeWidth = (0.5 + flow * 0.45).toFixed(2);
      stream.toggleAttribute("data-drip", flow < 0.7);
      stream.style.strokeDashoffset = (-t * 40).toFixed(1);
    });
    const seconds = Math.floor(t);
    if (mode === "idle") write(readout, "18 g in · ready");
    else if (mode === "running" && t < 7.5) write(readout, `pre-infusion · ${seconds} s`);
    else if (mode === "running") write(readout, `${bar.toFixed(1)} bar · ${seconds} s · ${Math.floor(grams)} g`);
    else write(readout, `${Math.round(offAt)} s · ${Math.round(grams)} g out`);
    write(hint, mode === "running" ? "Click to stop" : mode === "idle" ? "Click to brew" : "Brew another");
    stage.setAttribute("aria-label", mode === "running" ? "Espresso shot running. Press to stop." : "Breville Barista Express. Press to pull a shot.");
  }

  function step(dt) {
    t += dt;
    if (mode === "running") {
      bar = pumpPressure(t);
      flow = 2 * ease(clamp((t - 7.5) / 3, 0, 1));
      grams += flow * dt;
      if (grams >= TARGET - 0.7) stop();
    } else if (mode === "settling") {
      const since = t - offAt;
      bar = offBar * Math.exp(-since / 0.45);
      flow *= Math.exp(-dt / 0.35);
      grams += flow * dt;
      if (since > 2.4) {
        mode = "done";
        bar = 0;
        flow = 0;
      }
    }
    shown += (bar - shown) * (1 - Math.exp(-dt / 0.12));
    if (mode === "done" && Math.abs(shown) < 0.01) shown = 0;
  }

  function tick(now) {
    const dt = last ? Math.min((now - last) / 1000, 0.5) * SPEED : 0;
    last = now;
    step(dt);
    draw();
    const settled = mode === "idle" || (mode === "done" && shown === 0);
    frame = visible && !settled ? requestAnimationFrame(tick) : 0;
  }
  const run = () => {
    if (!frame && visible) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  };
  function stop() {
    mode = "settling";
    offAt = t;
    offBar = bar;
  }
  function finishNow() {
    t = 27;
    offAt = 27;
    grams = TARGET;
    bar = shown = flow = 0;
    mode = "done";
    draw();
  }

  new IntersectionObserver((entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) run();
  }, { rootMargin: "80px 0px" }).observe(stage);
  draw();

  return () => {
    if (mode === "running") return stop(), run();
    t = grams = bar = flow = 0;
    if (still.matches) return finishNow();
    mode = "running";
    run();
  };
});

const lightbox = document.getElementById("lightbox");
const frame = lightbox.querySelector(".zoom-frame");
const lightboxImg = frame.querySelector("img");
const title = lightbox.querySelector("h2");
const description = lightbox.querySelector(".description");
const photos = [...document.querySelectorAll(".gallery img")];

const MAX_SCALE = 6;
let current = 0;
let scale = 1, x = 0, y = 0;

function applyTransform() {
  lightboxImg.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
  frame.style.cursor = scale > 1 ? "grab" : "zoom-in";
}

// keep the image from being dragged out of the frame
function clampPan() {
  const maxX = Math.max(0, (lightboxImg.offsetWidth * scale - frame.clientWidth) / 2);
  const maxY = Math.max(0, (lightboxImg.offsetHeight * scale - frame.clientHeight) / 2);
  x = Math.min(maxX, Math.max(-maxX, x));
  y = Math.min(maxY, Math.max(-maxY, y));
}

function resetZoom() {
  scale = 1; x = 0; y = 0;
  applyTransform();
}

// zoom toward a point on screen (cursor or pinch center)
function zoomAt(newScale, clientX, clientY) {
  newScale = Math.min(MAX_SCALE, Math.max(1, newScale));
  const rect = frame.getBoundingClientRect();
  const cx = clientX - rect.left - rect.width / 2;
  const cy = clientY - rect.top - rect.height / 2;
  const ratio = newScale / scale;
  x = cx - (cx - x) * ratio;
  y = cy - (cy - y) * ratio;
  scale = newScale;
  clampPan();
  applyTransform();
}

// ----- showing a photo -----
function show(i) {
  current = (i + photos.length) % photos.length;   // wraps around at both ends
  const img = photos[current];
  const figure = img.closest("figure");

  lightboxImg.src = img.dataset.full;
  lightboxImg.alt = img.alt;
  title.textContent = figure.querySelector("figcaption").textContent;
  description.textContent = figure.querySelector(".description")?.textContent ?? "";
  resetZoom();

  // preload neighbors so arrow-key navigation feels instant
  [current - 1, current + 1].forEach((n) => {
    new Image().src = photos[(n + photos.length) % photos.length].dataset.full;
  });
}

photos.forEach((img, i) => {
  img.addEventListener("click", () => {
    show(i);
    lightbox.showModal();
  });
});

// ----- keyboard -----
document.addEventListener("keydown", (e) => {
  if (!lightbox.open) return;
  if (e.key === "ArrowRight") show(current + 1);
  if (e.key === "ArrowLeft") show(current - 1);
});

// ----- zoom: Ctrl/Cmd + wheel, or trackpad pinch -----
frame.addEventListener("wheel", (e) => {
  if (!e.ctrlKey && !e.metaKey) return;     // plain scroll behaves normally
  e.preventDefault();
  const speed = e.ctrlKey ? 0.01 : 0.002;   // ctrlKey = trackpad pinch
  zoomAt(scale * Math.exp(-e.deltaY * speed), e.clientX, e.clientY);
}, { passive: false });

// Safari trackpad pinch
["gesturestart", "gesturechange"].forEach((type) =>
  frame.addEventListener(type, (e) => e.preventDefault())
);

// ----- stop the browser's native image dragging -----
lightboxImg.draggable = false;
lightboxImg.addEventListener("dragstart", (e) => e.preventDefault());

// ----- click to zoom, drag to pan, two fingers to pinch -----
const pointers = new Map();
let startDist = 0, startScale = 1;
let downX = 0, downY = 0, moved = false, pinched = false;

frame.addEventListener("pointerdown", (e) => {
  e.preventDefault();                      // also blocks native drag/selection
  frame.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (pointers.size === 1) {
    downX = e.clientX;
    downY = e.clientY;
    moved = false;
    pinched = false;
  }
  if (pointers.size === 2) {
    pinched = true;
    const [a, b] = [...pointers.values()];
    startDist = Math.hypot(a.x - b.x, a.y - b.y);
    startScale = scale;
  }
});

frame.addEventListener("pointermove", (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;

  if (pointers.size === 2) {
    p.x = e.clientX;
    p.y = e.clientY;
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAt(startScale * (dist / startDist), (a.x + b.x) / 2, (a.y + b.y) / 2);
    return;
  }

  // a move of more than 5px counts as a drag, not a click
  if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) moved = true;

  if (scale > 1) {
    x += e.clientX - p.x;
    y += e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    clampPan();
    applyTransform();
  }
});

frame.addEventListener("pointerup", (e) => {
  // a plain click (no drag, no pinch) toggles zoom
  if (pointers.size === 1 && !moved && !pinched) {
    zoomAt(scale > 1 ? 1 : 2.5, e.clientX, e.clientY);
  }
  pointers.delete(e.pointerId);
});

frame.addEventListener("pointercancel", (e) => pointers.delete(e.pointerId));

// ----- closing: click outside the image area (Esc also works) -----
lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox) lightbox.close();
});
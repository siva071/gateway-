// Takes the ID card photo by itself once something with print on it is held still inside the guide box.
// Runs fully on the device. It does not read the card or check that it is genuine.
export const BOX = { w: 0.8, ratio: 1.586 }; // share of the picture width, and the shape of a bank or Aadhaar card
const W = 160, H = 101;

// The guide box in pixels of the camera picture.
export function guide(w, h) {
  const bw = Math.min(BOX.w * w, 0.9 * h * BOX.ratio), bh = bw / BOX.ratio;
  return { x: (w - bw) / 2, y: (h - bh) / 2, w: bw, h: bh };
}

function look(video, ctx) {
  const g = guide(video.videoWidth, video.videoHeight);
  ctx.drawImage(video, g.x, g.y, g.w, g.h, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data, grey = new Float32Array(W * H);
  for (let i = 0; i < grey.length; i++) grey[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
  return grey;
}
const apart = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
// Share of the box with fine detail such as print. A blurred or empty box has little.
export function detail(g) {
  let n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    if (Math.abs(4 * g[i] - g[i - 1] - g[i + 1] - g[i - W] - g[i + W]) > 40) n++;
  }
  return n / ((W - 2) * (H - 2));
}

// onHint gets 'show' | 'closer' | 'hold'. The first picture is the view without the card.
export function watchCard(video, onHint, onReady) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  let empty = null, last = null, since = 0;
  const begun = performance.now();
  const id = setInterval(() => {
    if (!video.videoWidth || video.paused) return;
    const now = look(video, ctx);
    // The camera needs a moment to set its brightness.
    if (performance.now() - begun < 1000) return;
    if (!empty) { empty = last = now; return; }
    const still = apart(now, last) < 7;
    last = now;
    let hint = 'hold';
    if (apart(now, empty) < 18) hint = 'show';
    else if (detail(now) < 0.06) hint = 'closer';
    if (hint !== 'hold' || !still) since = 0;
    else if (!since) since = performance.now();
    else if (performance.now() - since > 1200) { clearInterval(id); return onReady(); }
    onHint(hint);
  }, 200);
  return () => clearInterval(id);
}

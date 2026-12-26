// Finds a face in the camera picture. Runs fully on the device; it does not recognise who it is.
let ready;
function load() {
  ready ??= (async () => {
    const f = await import('@vladmandic/face-api');
    try { await f.tf.setBackend('webgl'); await f.tf.ready(); } catch { await f.tf.setBackend('cpu'); await f.tf.ready(); }
    await f.nets.tinyFaceDetector.loadFromUri('/models');
    return f;
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

// Calls onHint with 'look' | 'closer' | 'center' | 'hold', and onReady once a whole face has been still for a moment.
// With `fresh`, it first waits until nobody has been in view for 3 seconds, so one person is not taken twice.
export function watchFace(video, onHint, onReady, fresh = false) {
  let off = false, last = null, since = 0, empty = 0;
  (async () => {
    const f = await load();
    const opts = new f.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.6 });
    while (!off) {
      const w = video.videoWidth, h = video.videoHeight;
      const found = w && !video.paused ? await f.detectAllFaces(video, opts) : [];
      if (off) return;
      const b = found.map((d) => d.box).sort((x, y) => y.area - x.area)[0];
      if (fresh) {
        if (b) empty = 0; else empty ||= performance.now();
        if (empty && performance.now() - empty > 3000) fresh = false;
        onHint('ready');
        await new Promise((r) => setTimeout(r, 200));
        continue;
      }
      const edge = 0.02 * w;
      let hint = 'hold';
      if (!b) hint = 'look';
      else if (b.x < edge || b.y < edge || b.x + b.width > w - edge || b.y + b.height > h - edge) hint = 'center';
      else if (b.width < 0.22 * Math.min(w, h)) hint = 'closer';
      if (hint === 'hold') {
        const moved = !last || Math.hypot(b.x - last.x, b.y - last.y) > 0.25 * b.width || Math.abs(b.width - last.width) > 0.2 * b.width;
        if (moved) { last = b; since = performance.now(); }
        else if (performance.now() - since > 800) return onReady();
      } else last = null;
      onHint(hint);
      await new Promise((r) => setTimeout(r, 120));
    }
  })().catch(() => { if (!off) onHint('manual'); });
  return () => { off = true; };
}

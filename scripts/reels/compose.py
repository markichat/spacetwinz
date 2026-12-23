"""Server reel maker, step 2: turn the 4K shots into a 30-second MP4.
Same look as the in-browser maker: a slow push forward into each stop, blending into the next,
a slow pan for the look-around shots, the space's name at the start and the end card at the end.
Usage: python scripts/reels/compose.py work/<id>-<shape> out.mp4"""
import json, subprocess, sys
import cv2
import numpy as np

LENGTH, FPS = 30.0, 30
src, out = sys.argv[1], sys.argv[2]
meta = json.load(open(f"{src}/meta.json"))
W, H = meta["w"], meta["h"]

def load(p):
    img = cv2.imread(p, cv2.IMREAD_COLOR)
    if img.shape[1] != W or img.shape[0] != H:
        img = cv2.resize(img, (W, H), interpolation=cv2.INTER_AREA)
    return img

shots = [(load(f"{src}/{s['file']}"), s["look"]) for s in meta["shots"]]
n = len(shots); seg = LENGTH / n; fade = min(0.9, seg * 0.3)

def layer(name):
    """Premultiplied BGR + alpha (0..1) of a branding layer, cropped to where it has pixels."""
    rgba = cv2.imread(f"{src}/{name}.png", cv2.IMREAD_UNCHANGED)
    a = rgba[:, :, 3]
    ys, xs = np.nonzero(a)
    if not len(ys):
        return None
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    al = a[y0:y1, x0:x1].astype(np.float32)[:, :, None] / 255.0
    bgr = rgba[y0:y1, x0:x1, :3].astype(np.float32)
    return (y0, y1, x0, x1, bgr * al, al)

LAYERS = {k: layer(k) for k in ("tag", "intro", "outro")}

def put(frame, L, alpha):
    if L is None or alpha <= 0:
        return
    y0, y1, x0, x1, pre, al = L
    roi = frame[y0:y1, x0:x1].astype(np.float32)
    frame[y0:y1, x0:x1] = np.clip(roi * (1 - al * alpha) + pre * alpha, 0, 255).astype(np.uint8)

def ease(x):
    return 2 * x * x if x < 0.5 else 1 - (-2 * x + 2) ** 2 / 2

def paint(img, look, p):
    z = 1 + 0.13 * ease(min(1.0, max(0.0, p)))
    dx = (z - 1) * W * (p - 0.5) * 0.9 if look else 0.0
    tx, ty = (W - W * z) / 2 - dx, (H - H * z) / 2
    M = np.float32([[z, 0, tx], [0, z, ty]])
    return cv2.warpAffine(img, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)

cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
       "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "5.1",
       "-movflags", "+faststart", out]
enc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
total = int(LENGTH * FPS)
for f in range(total):
    t = f / FPS
    k = min(n - 1, int(t // seg))
    frame = paint(shots[k][0], shots[k][1], (t - k * seg) / (seg + fade))
    into = t - (k + 1) * seg + fade
    if k + 1 < n and into > 0:
        nxt = paint(shots[k + 1][0], shots[k + 1][1], into / (seg + fade))
        a = ease(min(1.0, into / fade))
        frame = cv2.addWeighted(nxt, a, frame, 1 - a, 0)
    put(frame, LAYERS["tag"], 1.0)
    put(frame, LAYERS["intro"], max(0.0, min(1.0, (3 - t) / 0.6)) * min(1.0, t / 0.4))
    put(frame, LAYERS["outro"], max(0.0, min(1.0, (t - (LENGTH - 1.9)) / 0.5)))
    enc.stdin.write(cv2.cvtColor(frame, cv2.COLOR_BGR2RGB).tobytes())
    if f % 150 == 0:
        print(f"  frame {f}/{total}", flush=True)
enc.stdin.close()
if enc.wait() != 0:
    sys.exit("ffmpeg failed")
print("  wrote", out)

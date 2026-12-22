"""Mixes the envelope sounds: python3 scripts/sfx/build.py  (needs ffmpeg)

scripts/sfx/src/*.mp3 are the original CC0 paper/wax recordings. Each gets body
(a pitched-down copy underneath), even loudness and the same small warm room.
The bells are written here, in F major like the couple's piano song.
"""
import math, os, random, struct, subprocess, tempfile, wave

HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT, TMP = f"{HERE}/src", os.path.abspath(f"{HERE}/../../public/sfx"), tempfile.mkdtemp()
SR = 44100
random.seed(7)


def ff(*args):
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", *args], check=True)


def write(path, x):
    with wave.open(path, "wb") as w:
        w.setparams((1, 2, SR, 0, "NONE", ""))
        w.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v)) * 32000)) for v in x))


def read(path):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-f", "s16le", "-ar", str(SR), "-ac", "1", "-"], check=True, capture_output=True).stdout
    return [v / 32768 for (v,) in struct.iter_unpack("<h", raw)]


def room(name, seconds, dark):
    """Impulse response: a few early taps, then a soft noise tail."""
    n, y, x = int(SR * seconds), 0.0, []
    for i in range(n):
        y += dark * (random.uniform(-1, 1) - y)
        x.append(y * math.exp(-6.9 * i / n) * min(1, i / 500) * 0.5)
    for ms, g in ((7, 0.5), (13, 0.38), (21, 0.3), (34, 0.2)):
        x[int(SR * ms / 1000)] += g
    write(f"{TMP}/{name}.wav", x)
    return f"{TMP}/{name}.wav"


SMALL, HALL = room("small", 0.45, 0.35), room("hall", 2.2, 0.22)


def master(graph, inputs, out, length, lufs, wet, ir=SMALL):
    """dry graph → [d]; adds the room, trims, sets loudness."""
    padded = []
    for n, i in enumerate(inputs):  # silence after the sound gives the room time to ring
        write(f"{TMP}/in{n}.wav", read(i) + [0.0] * int(1.5 * SR))
        padded.append(f"{TMP}/in{n}.wav")
    args = [a for i in [*padded, ir] for a in ("-i", i)]
    k = len(inputs)
    chain = (f"{graph};[d]asplit[a][b];[b][{k}:a]afir=dry=0:wet=1:irnorm=2[w];"
             f"[a][w]amix=2:weights='1 {wet}':normalize=0,atrim=0:{length},afade=t=out:st={length - 0.25}:d=0.25")
    ff(*args, "-filter_complex", chain, "-ar", str(SR), "-ac", "1", f"{TMP}/m.wav")
    x = read(f"{TMP}/m.wav")
    # loudness over the audible part only (short sounds fool integrated LUFS)
    win = 882
    rms = [sum(v * v for v in x[i:i + win]) / win for i in range(0, len(x) - win, win)]
    loud = sorted(rms)[-max(3, len(rms) // 3):]
    g = 10 ** (lufs / 20) / math.sqrt(sum(loud) / len(loud))
    # soft limiter keeps the wax snap from spiking
    write(f"{TMP}/m.wav", [math.tanh(v * g * 1.1) / 1.1 for v in x])
    ff("-i", f"{TMP}/m.wav", "-b:a", "96k", f"{OUT}/{out}")


low = lambda f: f"asetrate={int(SR * f)},aresample={SR}"
# wax: the snap itself, plus the same snap an octave down as the thud you feel
master(f"[0:a]highshelf=f=6000:g=-5,volume=0.8[s];[0:a]{low(0.5)},lowpass=f=900,volume=2.6[t];[s][t]amix=2:normalize=0[d]",
       [f"{SRC}/wax-crack.mp3"], "wax-crack.mp3", 0.9, -17, 0.35)
# flap: was almost silent — squeeze the quiet rustle up, thicken the paper
C = "acompressor=threshold=0.008:ratio=7:attack=4:release=90:makeup=12"
master(f"[0:a]highpass=f=110,{C},highshelf=f=7000:g=-4[s];[0:a]{low(0.72)},lowpass=f=1500,{C},volume=0.8[t];[s][t]amix=2:normalize=0[d]",
       [f"{SRC}/flap-open.mp3"], "flap-open.mp3", 1.35, -21, 0.4)
# card: smoother and a little lower, like heavier stock leaving the pocket
master(f"[0:a]{low(0.88)},highpass=f=120,highshelf=f=6500:g=-5[d]", [f"{SRC}/card-slide.mp3"], "card-slide.mp3", 1.2, -23, 0.35)

# pen: real paper friction, opened and closed in the rhythm of handwriting
paper = read(f"{SRC}/card-slide.mp3")[int(0.05 * SR):int(0.6 * SR)]
x, t = [0.0] * int(1.5 * SR), 0.03
while t < 1.2:
    d, at = random.uniform(0.07, 0.17), random.randrange(len(paper) - int(0.18 * SR))
    for i in range(int(d * SR)):
        x[int(t * SR) + i] += paper[at + i] * math.sin(math.pi * i / (d * SR)) ** 1.4 * random.uniform(0.85, 1)
    t += d + random.uniform(0.02, 0.1)
write(f"{TMP}/pen.wav", x)
master("[0:a]highpass=f=1900,lowpass=f=7500[d]", [f"{TMP}/pen.wav"], "pen.mp3", 1.5, -34, 0.25)

# bells: C6 F6 A6 C7, unevenly spaced and each softer than the last
x = [0.0] * int(3.2 * SR)
for start, f, g in ((0.0, 1046.5, 0.8), (0.15, 1396.9, 0.7), (0.33, 1760.0, 0.55), (0.58, 2093.0, 0.4)):
    for ratio, amp, life in ((1, 1, 1.5), (2.0, 0.22, 0.8), (2.76, 0.16, 0.45), (5.4, 0.05, 0.16)):
        for i in range(int(2.4 * SR)):
            s = i / SR
            x[int(start * SR) + i] += 0.2 * g * amp * math.sin(2 * math.pi * f * ratio * s) * math.exp(-4.2 * s / life) * min(1, s / 0.004)
write(f"{TMP}/chime.wav", x)
master("[0:a]lowpass=f=9000[d]", [f"{TMP}/chime.wav"], "chime.mp3", 3.4, -27, 0.9, HALL)

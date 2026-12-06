# Builds the final MP4 (1920x1080, H.264 + AAC), a VTT caption file and a poster JPG from a recording.
import json, re, subprocess, sys
rec, name, outdir = sys.argv[1], sys.argv[2], sys.argv[3]
INTRO, OUTRO = 3.0, 4.0
tl = json.load(open(f"{rec}/timeline.json")); scenes = {s["id"]: s for s in json.load(open(f"{rec}/scenes.json"))}
body = tl["end"] - tl["start"]
def ts(t): h, r = divmod(t, 3600); m, s = divmod(r, 60); return f"{int(h):02}:{int(m):02}:{s:06.3f}"
cues = []
for mk in tl["marks"]:
    s = scenes[mk["id"]]; t0 = INTRO + mk["at"]; text = s["say"]
    parts = re.findall(r"[^.?!]+[.?!]?", text); chunks = []
    for p in (x.strip() for x in parts if x.strip()):
        while len(p) > 84:
            cut = p.rfind(",", 0, 84); cut = cut if cut > 30 else p.rfind(" ", 0, 84)
            chunks.append(p[:cut + 1].strip()); p = p[cut + 1:].strip()
        chunks.append(p)
    total = sum(len(c) for c in chunks); t = t0
    for c in chunks:
        d = s["dur"] * len(c) / total; cues.append((t, t + d, c)); t += d
vtt = "WEBVTT\n\n" + "\n\n".join(f"{i+1}\n{ts(a)} --> {ts(b)}\n{c}" for i, (a, b, c) in enumerate(cues)) + "\n"
open(f"{outdir}/{name}.vtt", "w").write(vtt)
inputs = ["-loop", "1", "-t", str(INTRO), "-i", f"{rec}/intro.png", "-ss", str(tl["start"]), "-t", str(body), "-i", tl["video"], "-loop", "1", "-t", str(OUTRO), "-i", f"{rec}/outro.png"]
aud = []; filt = []
for i, mk in enumerate(tl["marks"]):
    inputs += ["-i", f"{rec}/{mk['id']}.wav"]; ms = int((INTRO + mk["at"]) * 1000)
    filt.append(f"[{3+i}:a]adelay={ms}|{ms},aresample=48000[a{i}]"); aud.append(f"[a{i}]")
fv = ";".join([
  "[0:v]scale=1920:1080,setsar=1,fps=30,format=yuv420p,fade=t=out:st=2.6:d=0.4[v0]",
  "[1:v]scale=1920:1080:flags=lanczos,setsar=1,fps=30,format=yuv420p[v1]",
  "[2:v]scale=1920:1080,setsar=1,fps=30,format=yuv420p,fade=t=in:st=0:d=0.4[v2]",
  "[v0][v1][v2]concat=n=3:v=1:a=0[v]",
] + filt + [f"{''.join(aud)}amix=inputs={len(aud)}:normalize=0,apad,atrim=0:{INTRO+body+OUTRO},loudnorm=I=-16:TP=-1.5[a]"])
out = f"{outdir}/{name}.mp4"
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *inputs, "-filter_complex", fv, "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-tune", "animation", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", out], check=True)
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f"{rec}/intro.png", "-vf", "scale=960:540", "-q:v", "4", f"{outdir}/{name}.jpg"], check=True)
print(out, round(INTRO + body + OUTRO, 1))

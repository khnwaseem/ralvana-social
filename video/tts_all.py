import json, sys, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro("/tmp/voices/kokoro-v1.0.int8.onnx", "/tmp/voices/voices-v1.0.bin")
scenes = json.load(open(sys.argv[1])); out = sys.argv[2]; voice = sys.argv[3] if len(sys.argv) > 3 else "af_heart"
for s in scenes:
    a, sr = k.create(s["say"], voice=voice, speed=1.0, lang="en-us")
    sf.write(f"{out}/{s['id']}.wav", a, sr); s["dur"] = round(len(a)/sr, 3)
json.dump(scenes, open(f"{out}/scenes.json", "w"), indent=1); print([s["dur"] for s in scenes])

# How-to videos (Ralvana Social)

Scripts that record the how-to videos shown in the dashboard's "How-to videos" popup, from the real
app with made-up sample brands (never production data), an offline voiceover, captions and title
cards. The videos go to Ralvana Admin → Settings → How-to videos → site "social" → "Upload a folder".

## One-time setup (in a cloud session)

    pip install kokoro-onnx soundfile
    mkdir -p /tmp/voices && cd /tmp/voices
    curl -sSLO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/kokoro-v1.0.int8.onnx
    curl -sSLO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/voices-v1.0.bin

Also needs ffmpeg, Playwright's Chromium (both are in Claude cloud sessions), and a clone of
khnwaseem/ralvana-backend next to this repo with `npm ci` done.

## Make videos

    npm run build && npx next start -p 3002 &               # Social on :3002, API at localhost:4000
    node video/mkimages.js                                  # the six sample photos, once
    node video/make.js social/compose social/calendar       # or every file in video/social/

`make.js` starts ralvana-backend's `scripts/demo-server.js` for each video (memory store only, nothing
reaches a network): the Bloom Studio workspace with Sunrise Bakery, Coast Fitness and Bloom Studio
accounts, posts, inbox, analytics and team. Each script in `social/` is a list of scenes, each with a
sentence or two of narration (`say`) and what the browser does meanwhile (`do`, using `lib.js`:
glide, click, type, select, drag, tour, scroll). The scene waits for its narration.
`DRY=1 node video/make.js social/inbox` runs the scenes only, to test a script quickly.

Output: `video/out/social/` with `<slug>.mp4` (1080p H.264), `.vtt` captions, `.jpg` poster and
`videos.json`. In Admin pick the site, click "Upload a folder" and choose that folder.

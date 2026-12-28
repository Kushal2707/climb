# Climb: every rep moves you forward

A mobile web app where friends climb one mountain together. 1 rep = 1 metre.

## For beginners, without guilt
- Two questions build a short home workout. No equipment, no login.
- Missed a day? A gentle restart where reps count double. Progress never resets.
- The phone camera counts chair squats (on the device). Tapping always works too.
- Invite friends with a link and "boost" someone who has been away.

## Run it
It is plain HTML, CSS and JavaScript with no build step.

    python3 -m http.server 8000     # then open http://localhost:8000
    node --test                     # tests for the logic

The camera needs https or localhost.

## Files
| File | What it does |
|---|---|
| index.html | Page shell |
| styles.css | Theme from the challenge guide |
| logic.js | Workout plan, comeback rule, rep counting, invite links |
| camera.js | Camera and pose detection |
| app.js | Screens and saved progress |

## Limits
- Friends' progress updates when a new link is opened, not live.
- Totals come from the link, so it trusts friends to be honest.
- Each browser keeps its own progress.

## Credits
- [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) by Google (Apache 2.0)
- [Manrope](https://fonts.google.com/specimen/Manrope) font (SIL Open Font License)
- Code written with Claude (Anthropic)

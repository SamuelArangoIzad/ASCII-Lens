# ASCII Lens

Live ASCII camera with local computer vision. Version 0.3.0.

## Run

Serve the repository with `python -m http.server 8000 --bind 127.0.0.1` and open http://127.0.0.1:8000. Camera access requires localhost or HTTPS and permission.

## Features

- Six palettes, three quality profiles, digital zoom 1–5x, automatic digital brightness and PNG export.
- Optional COCO-SSD object detection and MediaPipe face detection with temporary tracking IDs.
- Models and runtime libraries are downloaded from external hosts; camera frames are processed locally. No identity recognition or backend.
- Camera stops when the page is hidden; restart manually.

## Release checks

Test camera permissions, both detectors separately and together, zoom, PNG, camera switching, background/resume and model download failures on desktop and mobile. HD and AI may reduce frame rate.

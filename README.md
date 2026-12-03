# ASCII Lens

Live ASCII camera with local computer vision. Version 0.4.0 — Advanced Vision.

[Open ASCII Lens](https://samuelarangoizad.github.io/ASCII-Lens/)

## Run locally

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000. Camera access requires localhost or HTTPS and permission. No backend or build step is required.

## Features

- Six palettes, three quality profiles, digital zoom 1–5x, automatic digital brightness and PNG export.
- Camera selection and native 0.5x zoom or an exposed ultra-wide lens where supported by the browser and hardware.
- Optional COCO-SSD object detection, MediaPipe face detection and MobileNet V2 extended classification.
- Optional approximate regional classification, temporal confirmation, duplicate filtering and motion-aware tracking with temporary IDs.
- Adaptive AI inference budget and Tactical HUD 2.0 with distinct object, face and approximate-region labels.
- Camera stops when the page is hidden; restart manually.

## Privacy and limitations

Runtime libraries and model weights are downloaded from external hosts; camera frames are processed locally. No identity recognition or backend. Extended classification is limited to model categories and regional boxes are approximate. Confidence scores are model outputs, not measured accuracy. Ultra-wide availability depends on browser-exposed camera capabilities. HD and AI may reduce frame rate. Adaptive processing uses inference latency, not direct battery or temperature measurements.

## Tests

Run `node tests/qa-g49.mjs` from the repository root. This checks filtering, confirmation, tracking, adaptive budget, label bounds and DOM IDs. Physical camera permissions, lens switching, model downloads, PNG capture, portrait/landscape layout and real-world detection remain manual release checks on desktop and mobile.

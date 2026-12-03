# ASCII-Lens

**Target release: V0.5.0 - Vision Intelligence**

Development version: 0.5.0. Not production-approved.

Mobile-first browser application for live ASCII camera rendering and optional computer vision.

Public application: https://samuelarangoizad.github.io/ASCII-Lens/ (the deployed version may differ).

## Features

- Live ASCII rendering, camera selection where supported, digital zoom and supported native zoom controls.
- Six color palettes, adjustable density and quality, PNG capture.
- COCO-SSD object detection (80 class identities), MobileNet V2 classification (1,000 class identities), and BlazeFace face detection.
- Regional classification, detection fusion, provenance, temporal tracking and Tactical HUD 3.0.
- Experimental OWL-ViT Deep Scan; automatic and 11 specialized recognition profiles.
- Bilingual semantic catalog with 10,000 records; these are not 10,000 independently trained visual classes.
- Centralized single-flight inference scheduler, lazy model registry, lifecycle management, adaptive budgets, workers, OffscreenCanvas where available, watchdog, bounded catalog caching and diagnostics.

Regional classification and Deep Scan remain experimental. Model predictions are not guaranteed correct.

## Technology

HTML, CSS, JavaScript ES modules, Canvas and MediaDevices APIs. TensorFlow.js 4.22.0, COCO-SSD 2.2.3, MobileNet 2.1.1, MediaPipe Tasks Vision 0.10.21 and Transformers.js 3.8.1. Static GitHub Pages hosting; no application backend or paid inference API. External library and model downloads require connectivity.

## Local execution

```bash
python -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/ and grant camera permission. Camera access requires a supported browser and secure context (HTTPS or localhost).

## Structure

- `index.html`, `privacy.html`: application and privacy page.
- `src/css`, `src/js/core`, `src/js/vision`, `src/js/workers`: runtime.
- `data/vision`: catalog and model identity data.
- `docs`, `scripts`, `tests`: documentation, development tools and QA.

## Quality assurance

Automated regression baseline: 25 suites. Physical-camera verification, quantitative performance, network inspection and final licensing review remain pending. See [release status](docs/RELEASE_STATUS.md).

## Privacy and license

Processing is designed to take place on the user's device. See [privacy policy](privacy.html).

Copyright (c) 2026 Samuel Arango Diaz. All rights reserved for project-owned materials under LicenseRef-ASCII-Lens-Proprietary. Third-party materials retain their respective licenses.

- [Project license](LICENSE)
- [Third-party notices](THIRD_PARTY_NOTICES.md)
- [Changelog](CHANGELOG.md)


## Release authorization

Version 0.5.0 is authorized for publication by the project owner.
Residual third-party licensing uncertainties remain documented
in config/release-approval.json.

This authorization is not an independent legal certification.
Deep Scan and regional classification remain experimental.

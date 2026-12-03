# ASCII-Lens — Third-party notices / Atribuciones

## Lexical data / Datos léxicos

- Princeton WordNet 3.0. Copyright 2006 by Princeton University. All rights reserved. Original license: [WordNet LICENSE](docs/licenses/wordnet__wordnet__LICENSE). Source: https://wordnet.princeton.edu/ . Reference: Christiane Fellbaum (ed.), WordNet: An Electronic Lexical Database, MIT Press, 1998.
- Open Multilingual Wordnet (OMW), distributed through NLTK data. Installed packages: omw-1.4 and omw-2.0; exact package used for Spanish lookup remains to be confirmed. Source: https://omwn.org/ . References: Francis Bond and Kyonghee Paik (2012), A Survey of WordNets and their Licenses; Francis Bond and Ryan Foster (2013), Linking and Extending an Open Multilingual Wordnet.
- Multilingual Central Repository (MCR) 3.0: Aitor Gonzalez-Agirre, Egoitz Laparra and German Rigau (2012), Multilingual Central Repository version 3.0: upgrading a very large lexical knowledge base. Spanish data in the MCR module are distributed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Original module notices: [OMW 1.4](docs/licenses/omw-1.4__omw-1.4__mcr__LICENSE), [OMW 2.0](docs/licenses/omw-2.0__omw-2.0__mcr__LICENSE). English WordNet data retain the WordNet license.

ASCII-Lens selects and transforms lexical data into bilingual JSON records, assigns identifiers, categories and subcategories, normalizes labels, and creates proposed semantic and linguistic overlays. These modifications are not endorsed by the upstream authors. Original license notices and citations are retained in `docs/licenses/`. Distributions of derived data must retain applicable notices; this file is not a replacement for the original licenses.

## Development dependency

NLTK 3.10.4: installed package metadata declares Apache License 2.0. Used for local catalog generation and audit, not required by the browser runtime. https://www.nltk.org/ .

## Runtime dependencies — pending review

TensorFlow.js, COCO-SSD, MobileNet and MediaPipe Tasks Vision: exact runtime URLs, source-code licenses, model assets and their applicable terms must be inventoried before release. Code licenses do not automatically cover model weights or training data.

## Release status

8,825 records have explicit WordNet / OMW provenance in the catalog audit; 1,175 initial records lack explicit source metadata. Their provenance remains unresolved. The project's own code license has not been selected. This notice is a partial attribution record, not a legal clearance or authorization to publish. Do not publish a release until the pending checks in `docs/licenses/release-license-checklist.json` have been resolved.

<!-- BEGIN G519 CONSOLIDATED EVIDENCE -->

## ASCII-Lens V0.5.0 - Consolidated License Evidence

### Project-owned materials

LicenseRef-ASCII-Lens-Proprietary.

Copyright (c) 2026 Samuel Arango Diaz.
All rights reserved.

Third-party materials retain their respective licenses.

### Runtime packages

| Package | Version | Declared license |
|---|---|---|
| @tensorflow/tfjs | 4.22.0 | Apache-2.0 |
| @tensorflow-models/coco-ssd | 2.2.3 | Apache-2.0 |
| @tensorflow-models/mobilenet | 2.1.1 | Apache-2.0 |
| @mediapipe/tasks-vision | 0.10.21 | Apache-2.0 |
| @huggingface/transformers | 3.8.1 | Apache-2.0 |

Package metadata source: https://registry.npmjs.org/

These declarations apply to the identified packages.
Model weights and transitive components require
their own license review.

### Lexical catalog

- Princeton WordNet 3.0.
- Open Multilingual WordNet 2.0: currently active corpus.
- NLTK 3.10.4: development-time dependency.
- 8,825 records contain explicit WordNet synsets.
- 1,175 baseline records lack explicit source metadata.

Historical corpus usage has not been fully established.
Baseline provenance remains under review.
No unsupported ownership claim is made over third-party data.

### Model weight review

- COCO-SSD Lite MobileNet V2: pending final review.
- MobileNet V2: pending final review.
- BlazeFace Short Range: pending final review.
- OWL-ViT ONNX Q8: pending final review.

This notice does not constitute production approval.

<!-- END G519 CONSOLIDATED EVIDENCE -->

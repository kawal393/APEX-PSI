// ─────────────────────────────────────────────────────────────────────────────
// GENERATED FILE — do not edit by hand.
// Source: the frozen evidence run of 9 December 2026
// (public/eu-evidence/eu-evidence-run-2026-12-09.json and companion records).
// Every number in this module was produced by executing the repository's own
// library code; see the run record for the harness, versions and corpus.
// ─────────────────────────────────────────────────────────────────────────────

export const EU_EVIDENCE = {
  "meta": {
    "runDate": "9 December 2026",
    "generatedAt": "2026-12-09T07:30:01.454Z",
    "finishedAt": "2026-12-09T07:34:33.628Z",
    "libraryGitHead": "d48b4610d029e40be9143ecbb8a7e303ac7c9e15",
    "harness": "Node script executing the repository's unmodified library code (src/lib/psi-watermark-dct.ts, src/lib/c2pa-inband.ts) on a canvas shim",
    "node": "v24.22.1",
    "canvasImpl": "@napi-rs/canvas (Skia)",
    "canvasVersion": "1.2.1",
    "jpegEncoder": "Skia (via @napi-rs/canvas) — not a browser encoder; quality levels map HTML 0..1 to 0..100",
    "method": "psi.dct-qim-v2",
    "digest": "9f2c41ab7d6e35108c4b0fa27e5d93b6114af8027cd35e69a0b7f4c218d3e5aa",
    "delta": 30,
    "recoveryMetric": "exact 128-bit payload match after blind detection"
  },
  "benchRuns": [
    {
      "corpus": "synthetic-raster",
      "label": "Synthetic test raster (768×512) — the /robustness bench's own image",
      "note": "Drawing program identical to RobustnessBench.syntheticImage(); rasterised by the harness canvas (Skia), not a browser, so pixel values differ from a browser run of the same program.",
      "sourceSha256": "82fe0edffe9c60b3874dee9d4dc959c143c2839dac86998675dfe2ac797e2f7f",
      "digest": "9f2c41ab7d6e35108c4b0fa27e5d93b6114af8027cd35e69a0b7f4c218d3e5aa",
      "delta": 30,
      "runMs": 3841,
      "rows": [
        {
          "channel": "none",
          "label": "No distortion",
          "detail": "Lossless PNG round-trip",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "jpeg75",
          "label": "JPEG q75",
          "detail": "Single JPEG re-encode at quality 0.75",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "jpeg50",
          "label": "JPEG q50",
          "detail": "Single JPEG re-encode at quality 0.50",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "resize50",
          "label": "Resize 0.5x",
          "detail": "Bilinear downscale to half width/height",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 2
        },
        {
          "channel": "resize200",
          "label": "Resize 2x",
          "detail": "Bilinear upscale to double width/height",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 0.5
        },
        {
          "channel": "crop25",
          "label": "Crop 25%",
          "detail": "Centre crop removing 25% of the area",
          "recoveredExact128": false,
          "bitAccuracy": 0.890625,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "screenshot",
          "label": "Screenshot",
          "detail": "Resample at 1.25x device ratio then JPEG q80",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 0.8
        },
        {
          "channel": "social",
          "label": "Social repost",
          "detail": "Downscale to 1080px wide then JPEG q65 twice",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "chain",
          "label": "Chained attack",
          "detail": "JPEG q50, then 0.5x downscale, then 25% centre crop",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 2
        }
      ]
    },
    {
      "corpus": "og-image",
      "label": "public/og-image.png (1200×630) — the site's published social-card image",
      "note": "Real published raster asset from this repository.",
      "sourceSha256": "c6bb6e65870bf1fa364630a9a046996171f60288f26ba53229add7c6ae04ebc8",
      "digest": "9f2c41ab7d6e35108c4b0fa27e5d93b6114af8027cd35e69a0b7f4c218d3e5aa",
      "delta": 30,
      "runMs": 85480,
      "rows": [
        {
          "channel": "none",
          "label": "No distortion",
          "detail": "Lossless PNG round-trip",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "jpeg75",
          "label": "JPEG q75",
          "detail": "Single JPEG re-encode at quality 0.75",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "jpeg50",
          "label": "JPEG q50",
          "detail": "Single JPEG re-encode at quality 0.50",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "resize50",
          "label": "Resize 0.5x",
          "detail": "Bilinear downscale to half width/height",
          "recoveredExact128": false,
          "bitAccuracy": 0.515625,
          "syncScore": 0.84375,
          "detectorScale": 0.25
        },
        {
          "channel": "resize200",
          "label": "Resize 2x",
          "detail": "Bilinear upscale to double width/height",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 0.5
        },
        {
          "channel": "crop25",
          "label": "Crop 25%",
          "detail": "Centre crop removing 25% of the area",
          "recoveredExact128": false,
          "bitAccuracy": 0.9921875,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "screenshot",
          "label": "Screenshot",
          "detail": "Resample at 1.25x device ratio then JPEG q80",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 0.8
        },
        {
          "channel": "social",
          "label": "Social repost",
          "detail": "Downscale to 1080px wide then JPEG q65 twice",
          "recoveredExact128": false,
          "bitAccuracy": 0.484375,
          "syncScore": 0.71875,
          "detectorScale": 0.25
        },
        {
          "channel": "chain",
          "label": "Chained attack",
          "detail": "JPEG q50, then 0.5x downscale, then 25% centre crop",
          "recoveredExact128": false,
          "bitAccuracy": 0.5,
          "syncScore": 0.8125,
          "detectorScale": 0.25
        }
      ]
    },
    {
      "corpus": "apex-logo-512",
      "label": "public/apex-logo-512.png (512×512) — flat-colour logo with transparency",
      "note": "Real published raster asset from this repository. Flat colour and large uniform areas are a hard case for a DCT watermark; included deliberately.",
      "sourceSha256": "aeb0c5a36dcd7059c352340eaadc72cb03653d809cc2d46b339f3390bea7ff93",
      "digest": "9f2c41ab7d6e35108c4b0fa27e5d93b6114af8027cd35e69a0b7f4c218d3e5aa",
      "delta": 30,
      "runMs": 2382,
      "rows": [
        {
          "channel": "none",
          "label": "No distortion",
          "detail": "Lossless PNG round-trip",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "jpeg75",
          "label": "JPEG q75",
          "detail": "Single JPEG re-encode at quality 0.75",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "jpeg50",
          "label": "JPEG q50",
          "detail": "Single JPEG re-encode at quality 0.50",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "resize50",
          "label": "Resize 0.5x",
          "detail": "Bilinear downscale to half width/height",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 2
        },
        {
          "channel": "resize200",
          "label": "Resize 2x",
          "detail": "Bilinear upscale to double width/height",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 0.5
        },
        {
          "channel": "crop25",
          "label": "Crop 25%",
          "detail": "Centre crop removing 25% of the area",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "screenshot",
          "label": "Screenshot",
          "detail": "Resample at 1.25x device ratio then JPEG q80",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 0.8
        },
        {
          "channel": "social",
          "label": "Social repost",
          "detail": "Downscale to 1080px wide then JPEG q65 twice",
          "recoveredExact128": true,
          "bitAccuracy": 1,
          "syncScore": 1,
          "detectorScale": 1
        },
        {
          "channel": "chain",
          "label": "Chained attack",
          "detail": "JPEG q50, then 0.5x downscale, then 25% centre crop",
          "recoveredExact128": false,
          "bitAccuracy": 0.9765625,
          "syncScore": 1,
          "detectorScale": 2
        }
      ]
    }
  ],
  "survival": [
    {
      "channel": "control",
      "label": "Control — sealed file untouched",
      "detail": "The pre-sealed sample exactly as produced.",
      "sample": "png",
      "outputBytes": 211218,
      "outputSha256": "e9c6913b0badaa10cfcf94cff6ce2208fbe4b35c0b231333c617555b45aca096",
      "manifest": {
        "found": true,
        "verdict": "VALID",
        "signatureValid": true,
        "ed25519Valid": true,
        "mldsaValid": true,
        "bindingValid": true,
        "issuer": "urn:apex-psi:issuer:root-1",
        "issuerVerified": true,
        "attribution": "APEX PSI institutional seal",
        "watermarkPresent": true,
        "watermarkSyncScore": 1,
        "notes": [
          "Signing keys match the published trust anchor (urn:apex-psi:issuer:root-1). This seal is attributable.",
          "Hybrid signature and hard binding both verify. Asset is unmodified since sealing."
        ]
      },
      "watermark": {
        "present": true,
        "syncScore": 1,
        "digestRecovered": "c6bb6e65870bf1fa364630a9a0469961"
      }
    },
    {
      "channel": "png-roundtrip",
      "label": "PNG pixel round-trip",
      "detail": "Decoded to pixels and re-encoded as PNG by the harness canvas (Skia). Pixel-preserving; container chunks are not carried over.",
      "sample": "png",
      "outputBytes": 198971,
      "outputSha256": "4844b754f04a52536b927069c879d059094ea8426c6fb53a37dc8422b90ccfc6",
      "manifest": {
        "found": false,
        "verdict": "UNSIGNED",
        "signatureValid": false,
        "ed25519Valid": false,
        "mldsaValid": false,
        "bindingValid": false,
        "issuer": null,
        "issuerVerified": false,
        "attribution": "None",
        "watermarkPresent": true,
        "watermarkSyncScore": 1,
        "notes": [
          "No APEX PSI in-band manifest present in this asset."
        ]
      },
      "watermark": {
        "present": true,
        "syncScore": 1,
        "digestRecovered": "c6bb6e65870bf1fa364630a9a0469961"
      }
    },
    {
      "channel": "png-to-jpeg",
      "label": "PNG → JPEG conversion (q85)",
      "detail": "Decoded to pixels and re-encoded as JPEG at quality 0.85 by the harness canvas.",
      "sample": "png",
      "outputBytes": 93535,
      "outputSha256": "04f39051fe90759af9a02af3d2eea6e69155bdf4350e13264dd08e4ca2ee68c5",
      "manifest": {
        "found": false,
        "verdict": "UNSIGNED",
        "signatureValid": false,
        "ed25519Valid": false,
        "mldsaValid": false,
        "bindingValid": false,
        "issuer": null,
        "issuerVerified": false,
        "attribution": "None",
        "watermarkPresent": true,
        "watermarkSyncScore": 1,
        "notes": [
          "No APEX PSI in-band manifest present in this asset."
        ]
      },
      "watermark": {
        "present": true,
        "syncScore": 1,
        "digestRecovered": "c6bb6e65870bf1fa364630a9a0469961"
      }
    },
    {
      "channel": "png-strip-ancillary",
      "label": "PNG metadata strip (byte-level)",
      "detail": "All ancillary chunks removed at the byte level; only IHDR/PLTE/IDAT/IEND kept. Pixels untouched. This is what metadata-stripping tools do.",
      "sample": "png",
      "outputBytes": 198942,
      "outputSha256": "a71a4ef736c7ca00e2c45b7b0f1d63af290472db86917de695dfff3cd561eb7b",
      "manifest": {
        "found": false,
        "verdict": "UNSIGNED",
        "signatureValid": false,
        "ed25519Valid": false,
        "mldsaValid": false,
        "bindingValid": false,
        "issuer": null,
        "issuerVerified": false,
        "attribution": "None",
        "watermarkPresent": true,
        "watermarkSyncScore": 1,
        "notes": [
          "No APEX PSI in-band manifest present in this asset."
        ]
      },
      "watermark": {
        "present": true,
        "syncScore": 1,
        "digestRecovered": "c6bb6e65870bf1fa364630a9a0469961"
      }
    },
    {
      "channel": "jpeg-reencode",
      "label": "JPEG re-encode (q85)",
      "detail": "Sealed JPEG decoded to pixels and re-encoded as JPEG at quality 0.85 by the harness canvas.",
      "sample": "jpeg",
      "outputBytes": 58062,
      "outputSha256": "eb518e860952609a4fed0d94ff7f6be42e56ffddb07ba6d950aa70cf235ccad1",
      "manifest": {
        "found": false,
        "verdict": "UNSIGNED",
        "signatureValid": false,
        "ed25519Valid": false,
        "mldsaValid": false,
        "bindingValid": false,
        "issuer": null,
        "issuerVerified": false,
        "attribution": "None",
        "watermarkPresent": false,
        "watermarkSyncScore": 0.71875,
        "notes": [
          "No APEX PSI in-band manifest present in this asset."
        ]
      },
      "watermark": null
    },
    {
      "channel": "jpeg-strip-app",
      "label": "JPEG metadata strip (byte-level)",
      "detail": "All APP0–APP15 and COM segments removed at the byte level; compressed image data untouched. This is what metadata-stripping tools do.",
      "sample": "jpeg",
      "outputBytes": 68847,
      "outputSha256": "8127e090f30750d3b1212d9cef1ab547f84b55e71e641bdb8a0767988ddc9a6e",
      "manifest": {
        "found": false,
        "verdict": "UNSIGNED",
        "signatureValid": false,
        "ed25519Valid": false,
        "mldsaValid": false,
        "bindingValid": false,
        "issuer": null,
        "issuerVerified": false,
        "attribution": "None",
        "watermarkPresent": false,
        "watermarkSyncScore": 0.71875,
        "notes": [
          "No APEX PSI in-band manifest present in this asset."
        ]
      },
      "watermark": null
    }
  ],
  "samples": {
    "png": {
      "requestedMode": "institutional",
      "actualMode": "institutional",
      "issuer": "urn:apex-psi:issuer:root-1",
      "container": "png",
      "mechanism": "caBX ancillary chunk (CRC32)",
      "watermarked": true,
      "preEmbedSha256": "4844b754f04a52536b927069c879d059094ea8426c6fb53a37dc8422b90ccfc6",
      "finalSha256": "e9c6913b0badaa10cfcf94cff6ce2208fbe4b35c0b231333c617555b45aca096",
      "claimDigest": "6fd11192a80e90c88bfadb7ab1844aaa762e6a3af68b9967feb4702f1b1edb82",
      "sealedBytes": 211218
    },
    "jpeg": {
      "requestedMode": "institutional",
      "actualMode": "institutional",
      "issuer": "urn:apex-psi:issuer:root-1",
      "container": "jpeg",
      "mechanism": "APP11 marker segment · JUMBF superbox",
      "watermarked": false,
      "preEmbedSha256": "19bf0c7c58f5de7f1059156f96cd25e5738c1d40231668f9001af19ef22a3e90",
      "finalSha256": "9a18abe2462cf2d3990fa5ef70d0b7bdd9cf03e538fe1cd3cb7ef2ee2f1e6b1a",
      "claimDigest": "9e1a50f40ca67cc3427626f0fde0a6e6c4ffbfc25b83f1ee63a8fb58af69a326",
      "sealedBytes": 81457
    }
  },
  "sampleVerification": {
    "anchorModes": {
      "signer": "Trust anchor document as served by the APEX PSI signer service (pqc-sign): headline ed25519_public_key = 9a6bdab92234f3bd6a3b1e9081e5ce3d646c129f1f6abdf7b52338e4cca1c9ca (the hybrid signing key, anchor keys[] entry apex-psi-hybrid-ed25519); mldsa65_public_key = fa0322cc49200a676f4681e0b59859f730664139405793b440f8de5b16e7d799…",
      "static": "Trust anchor document as served as this site's static file (/.well-known/apex-psi-trust-anchor.json): headline ed25519_public_key = 59304685328b3cfa6ec712d66250d0f964bb9f92161e65e2e5835a873f104724 (anchor keys[] entry apex-psi-2026, status rotated — the original ledger key); mldsa65_public_key identical to the signer-served document."
    },
    "date": "2026-12-09",
    "producedBy": "Repository verification code (src/lib/c2pa-inband.ts verifyInBandCredentials), executed unmodified in a Node harness on 9 Dec 2026 against the sample files published beside this record.",
    "reading": "Both signatures and the hard binding verify under both anchor documents — the seals are intact and unmodified. The verdict differs because the two published anchor documents name different headline Ed25519 keys: the signer-served document's headline key is the hybrid signing key that actually signed these samples (anchor keys[] entry apex-psi-hybrid-ed25519), while the site-served static file's headline Ed25519 key is the rotated ledger key (keys[] entry apex-psi-2026). The signing keys themselves are published in the anchor's keys[] list under both documents, and any reviewer can compare the keys inside the sample manifest against that list directly. This discrepancy is disclosed here rather than resolved silently: changing a published trust anchor is a trust decision, not an evidence-pack edit.",
    "record": "APEX PSI — verification record for the pre-sealed evidence samples",
    "samples": [
      {
        "container": "png",
        "file": "sample-sealed.png",
        "issuer": "urn:apex-psi:issuer:root-1",
        "mechanism": "caBX ancillary chunk (CRC32)",
        "runs": [
          {
            "anchorMode": "signer",
            "attribution": "APEX PSI institutional seal",
            "bindingValid": true,
            "ed25519Valid": true,
            "found": true,
            "issuerVerified": true,
            "mldsaValid": true,
            "notes": [
              "Signing keys match the published trust anchor (urn:apex-psi:issuer:root-1). This seal is attributable.",
              "Hybrid signature and hard binding both verify. Asset is unmodified since sealing."
            ],
            "signatureValid": true,
            "verdict": "VALID",
            "watermarkPresent": true
          },
          {
            "anchorMode": "static",
            "attribution": "Unknown issuer",
            "bindingValid": true,
            "ed25519Valid": true,
            "found": true,
            "issuerVerified": false,
            "mldsaValid": true,
            "notes": [
              "Claim declares issuer \"urn:apex-psi:issuer:root-1\" but the signing keys do not match the published APEX PSI trust anchor.",
              "Hybrid signature and hard binding both verify. Asset is unmodified since sealing."
            ],
            "signatureValid": true,
            "verdict": "INTEGRITY_ONLY",
            "watermarkPresent": true
          }
        ],
        "sealModeActual": "institutional",
        "sealModeRequested": "institutional",
        "sha256": "e9c6913b0badaa10cfcf94cff6ce2208fbe4b35c0b231333c617555b45aca096",
        "watermarked": true
      },
      {
        "container": "jpeg",
        "file": "sample-sealed.jpg",
        "issuer": "urn:apex-psi:issuer:root-1",
        "mechanism": "APP11 marker segment · JUMBF superbox",
        "runs": [
          {
            "anchorMode": "signer",
            "attribution": "APEX PSI institutional seal",
            "bindingValid": true,
            "found": true,
            "issuerVerified": true,
            "signatureValid": true,
            "verdict": "VALID"
          },
          {
            "anchorMode": "static",
            "attribution": "Unknown issuer",
            "bindingValid": true,
            "found": true,
            "issuerVerified": false,
            "signatureValid": true,
            "verdict": "INTEGRITY_ONLY"
          }
        ],
        "sealModeActual": "institutional",
        "sealModeRequested": "institutional",
        "sha256": "9a18abe2462cf2d3990fa5ef70d0b7bdd9cf03e538fe1cd3cb7ef2ee2f1e6b1a",
        "watermarked": false
      }
    ]
  },
  "interop": {
    "reader": "Official ContentAuth reader — c2pa-python 0.39.1 (c2pa core SDK 0.92.4), the Python binding of c2pa-rs",
    "runDate": "9 December 2026",
    "rows": [
      {
        "file": "C.jpg",
        "sha256": "a2d14755db55de67a47c04090340d8266e892367be4104a45626d7a6fa6e9ffd",
        "sizeBytes": 132518,
        "source": "contentauth/c2pa-rs repository, sdk/tests/fixtures (downloaded 9 Dec 2026)",
        "c2pa": {
          "manifests": [
            "contentauth:urn:uuid:b2b1f7fa-b119-4de1-9c0d-c97fbea3f2c3"
          ],
          "active_manifest": "contentauth:urn:uuid:b2b1f7fa-b119-4de1-9c0d-c97fbea3f2c3",
          "validation_state": "Valid",
          "validation_status": [
            {
              "code": "signingCredential.untrusted",
              "url": "self#jumbf=/c2pa/contentauth:urn:uuid:b2b1f7fa-b119-4de1-9c0d-c97fbea3f2c3/c2pa.signature",
              "explanation": "signing certificate untrusted"
            }
          ],
          "claim_generator": "make_test_images/0.33.1 c2pa-rs/0.33.1",
          "title": "C.jpg",
          "format": "image/jpeg",
          "signature_info": {
            "alg": "Ps256",
            "issuer": "C2PA Test Signing Cert",
            "cert_serial_number": "720724073027128164015125666832722375746636448153",
            "time": "2024-08-06T21:53:37+00:00"
          }
        },
        "psi": {
          "found": false,
          "verdict": "UNSIGNED",
          "watermarkPresent": false
        }
      },
      {
        "file": "CA.jpg",
        "sha256": "e71bff58fc57640803e6e65f7534e2fb0c2f99018c85276cc14b30f04427cc76",
        "sizeBytes": 166864,
        "source": "contentauth/c2pa-rs repository, sdk/tests/fixtures (downloaded 9 Dec 2026)",
        "c2pa": {
          "manifests": [
            "contentauth:urn:uuid:c2677d4b-0a93-4444-876f-ed2f2d40b8cf"
          ],
          "active_manifest": "contentauth:urn:uuid:c2677d4b-0a93-4444-876f-ed2f2d40b8cf",
          "validation_state": "Valid",
          "validation_status": [
            {
              "code": "signingCredential.untrusted",
              "url": "self#jumbf=/c2pa/contentauth:urn:uuid:c2677d4b-0a93-4444-876f-ed2f2d40b8cf/c2pa.signature",
              "explanation": "signing certificate untrusted"
            }
          ],
          "claim_generator": "make_test_images/0.33.1 c2pa-rs/0.33.1",
          "title": "CA.jpg",
          "format": "image/jpeg",
          "signature_info": {
            "alg": "Ps256",
            "issuer": "C2PA Test Signing Cert",
            "cert_serial_number": "720724073027128164015125666832722375746636448153",
            "time": "2024-08-06T21:53:37+00:00"
          }
        },
        "psi": null
      },
      {
        "file": "adobe-20220124-E-clm-CAICAI.jpg",
        "sha256": "b3ff3f00c66602280977d3e4d962a836d33ab83953d0009f7c1e6490d0065feb",
        "sizeBytes": 656258,
        "source": "contentauth/c2pa-rs repository, sdk/tests/fixtures (downloaded 9 Dec 2026)",
        "c2pa": {
          "manifests": [
            "contentauth:urn:uuid:8bb8ad50-ef2f-4f75-b709-a0e302d58019",
            "contentauth:urn:uuid:a4ec0a2e-2a4a-4652-bede-762c0362b236"
          ],
          "active_manifest": "contentauth:urn:uuid:a4ec0a2e-2a4a-4652-bede-762c0362b236",
          "validation_state": "Invalid",
          "validation_status": [
            {
              "code": "ingredient.manifest.missing",
              "url": "contentbeef:urn:uuid:8bb8ad50-ef2f-4f75-b709-a0e302d58019",
              "explanation": "ingredient manifest missing"
            },
            {
              "code": "signingCredential.untrusted",
              "url": "self#jumbf=/c2pa/contentauth:urn:uuid:a4ec0a2e-2a4a-4652-bede-762c0362b236/c2pa.signature",
              "explanation": "signing certificate untrusted"
            },
            {
              "code": "assertion.hashedURI.mismatch",
              "url": "self#jumbf=/c2pa/contentauth:urn:uuid:a4ec0a2e-2a4a-4652-bede-762c0362b236/c2pa.assertions/c2pa.ingredient__1",
              "explanation": "hash does not match assertion data: self#jumbf=c2pa.assertions/c2pa.ingredient__1"
            },
            {
              "code": "ingredient.manifest.missing",
              "url": "contentbeef:urn:uuid:8bb8ad50-ef2f-4f75-b709-a0e302d58019",
              "explanation": "ingredient not found"
            }
          ],
          "claim_generator": "make_test_images/0.16.1 c2pa-rs/0.16.1",
          "title": "CAICAI.jpg",
          "format": "image/jpeg",
          "signature_info": {
            "alg": "Ps256",
            "issuer": "C2PA Test Signing Cert",
            "cert_serial_number": "720724073027128164015125666832722375746636448153",
            "time": "2023-01-24T14:48:58+00:00"
          }
        },
        "psi": {
          "found": false,
          "verdict": "UNSIGNED",
          "watermarkPresent": false
        }
      },
      {
        "file": "earth_apollo17.jpg",
        "sha256": "b7ffd2579d0921aae0c0b2edf3cf5ef22621b07f27d7c56a856a09e5428779ad",
        "sizeBytes": 183712,
        "source": "contentauth/c2pa-rs repository, sdk/tests/fixtures (downloaded 9 Dec 2026)",
        "c2pa": {
          "error": "_C2paManifestNotFound: ManifestNotFound: no JUMBF data found"
        },
        "psi": null
      },
      {
        "file": "cloud.jpg",
        "sha256": "e6ad9f51be5bb83f137322a3f260b5881738e3528aee208727e75b6daaba6092",
        "sizeBytes": 183901,
        "source": "contentauth/c2pa-rs repository, sdk/tests/fixtures (downloaded 9 Dec 2026)",
        "c2pa": {
          "error": "C2paError: Remote: could not fetch the remote manifest an error occurred from the underlying http resolver: error sending request for url (https://cai-manifests.adobe.com/manifests/adobe-urn-uuid-5f37e182-3687-462e-a7fb-573462780391)"
        },
        "psi": null
      },
      {
        "file": "no_manifest.jpg",
        "sha256": "9ac395ca04fc9d348acf6f81920f5e894d336341c3f764ca86c354eec6f7c2d6",
        "sizeBytes": 97591,
        "source": "contentauth/c2pa-rs repository, sdk/tests/fixtures (downloaded 9 Dec 2026)",
        "c2pa": {
          "error": "_C2paManifestNotFound: ManifestNotFound: no JUMBF data found"
        },
        "psi": {
          "found": false,
          "verdict": "UNSIGNED",
          "watermarkPresent": false
        }
      }
    ]
  },
  "anchor": {
    "spec": "PSI-TRUST-ANCHOR-v1",
    "issuer": "urn:apex-psi:issuer:root-1",
    "issuerName": "APEX PSI — Universal Verification Layer",
    "suite": "Ed25519+ML-DSA-65",
    "activeKeyId": "apex-psi-2026-11",
    "headlineEd25519": "59304685328b3cfa6ec712d66250d0f964bb9f92161e65e2e5835a873f104724",
    "headlineMldsa65": "fa0322cc49200a676f4681e0b59859f730664139405793b440f8de5b16e7d7991be31736cb6562ea367bf7cbbc252423a4d31577d4bbaafcc4adb83cb004448521c6fe835b6b77b632af6193f3c5db9c3f41f628ce44c9f97e5a415aede16b5d4df9c8fcf8a73210edd977bd3be273b3261f1c5ac7284f88c169e45a2e85463ab1edf4b5ec42a44fa45f4352bec66e0513d945aceb8997382c940934553cf023a6912029e829c40de4fd20bf79f2a2a1e4703ea1777df880e6322f90957b1628104fb85f3f0e575926cacde4049797c7aab55fef12299943a79ee8d62d6f13a3648de5cb2bf61f2f47b6f98c5bed5f06b443846aaf2ae202552294b84c64ac77c82f8bc8118a1f3e7cecb3fbd799a4742a86e513b09d35b95adb5e8947d94f6bb382ff29b84e774718f816a0819ecc6ca9ebee95b1755d7f78d4dd8dd394b0d8979c92977a8a5e72b7e964abc3b4ac7879e54618a19e5300f8f9436fa8dc761f7a9a7ce8def5f82427aafa4ae890dee28b08512e349e3252a225308d1f4d2552ece477ef6e76c4d44f3310685f79e1f7ad24441c7dce5597a85bf1392195d6143fdfd66b430e14f935e278167daa75a9b5b505c08de58f4cd75156c176103a437170db5a7cd3ed4eef1668fa362bd1c8594c45ebd0daa1c39b14cc13b5b85530df24b913c9f1ac6eab943dfbe0f92656812ca58ca38bef1e256c2233de8f990cbadbe681ebbb153ed6617d4da25fd093d8e6afcbf79be88e1b52e73100acc2f8301eb53290f828e4dabe985ba70a282e64ac4eec8aa9d4064e262cc28a394ec0f7aa4b4803b961e49f4888fa56e9177f140e4c1d938db5232f38ab62cd2f7c684ba09bffff9ca582753f140723e09ce255b45200362e2d9e6305e5c23a242580abd4c06ec0c97fc354510d390d7261fd04e4b2f20a1081f1bba385c80f32eedcb1148f9b8356b235970194d847e21aeaff88076d71a5e0eda5d2fab991b5538b281a886d89e874bf2999fe59d1de5430d264294c1a4fda3c92a434bbace75717c2abc86ffaaff52d17aad7675d073c2ec89780c2aad63ffe688b49853a0c81ad49b7b1e29f9b13c182f6ab36ac3b8d96bbfe98cb357ff745bf7ddd47796241fbd2efb2bf09db426d60d2b7d29b0c71875ac8dd5da7e22decf7814906d70dd81bb378d5479a98b9062d0b902339ec59471f3b51ebd8ec28850acdee5fe35b8a56178d6db8579cc6e379071994d1241551f2529a05c1848d07e5a1475a872806096e1ddd89fb8bc6145d02d920d6d6068b7ccbc149ed0d92eb1de421b2bd88fb95211ac5be2609dbb6611ef8882a8b417a1e92708879620c7c02f82f377b410b8a1d3783dfa2b97d830bf035bc8077f3830a369bb8eb102464cecd46bdf4d0434cca7dd6f05b7b5df1d58c6885fae3ede52dfda6f0be3e965e9a8acef4852016be830aa36041c9e06a18ef9b6d2a57549bde978678642ea10a8bc3aa1650ed5e43f18ab2dc82d357db1a676e16cf38651783e256f054f24dd454f1d6242aa6386b97056256844d715e858759c53b7c24652f1868fb052511cbbae502d56ad03d11c5248df809e8a0fbcc4622d72bc7ea43f213290d426f8bcdc569b9cae4e391d4cf13e730d0fe2d91b407a44df2eb2fd96089cf385939d5d82a824f050fee126a6d566ec0036fed39ef7deec6abc113a385b5519cff4dd0ed4c87ddee650bb2d1c7a58825c0562f211ea18ee61a50ddd6c51526add2fb2024918a13a94bff029e09119e1006e8844b8298b4e95c2e845c9c8c3bf29659ca94090dc4f157eb5b923b409367f8ed7fb01ebc52afe50f9ab97bc147d387476705793f50357c3f41b196ea8176199d69839fa9ddbff19c794fcbb37755fe8a3f7d8e48dfea64a489c03e5ebc48c24d0923e59eff07389afd73274120a8dd491027ef8fef16ac6948b7bd1026bc2ba15713aeb7834bd83595b9c8ca063bacfc955e8a0e5217a453c3d026f701cc433b23899b1d6edb549e1bb8d01233a36fd26fdd6e774b20ba92ce9733cbb6f83dd9203dd165be4fd2332ca77dbf349da51b0dcb275dc798bb11f3ae34b05b06fa3f47ed37a175b643d2cbf02307bbbf95e7b07c384f3c0b10419a952b97e9a14105ac88ff3cc99e8014ae2c72d219dd5d42623ed7d1b6ef14246810f6dcd53154d48c83804db31434a2a0e1b893025180fd8160de310be27b6063c3adb66d4ac1a81767b2adcf564f7381f2cdb136b021181fbd318b39a0a0dabce8995d38d2fbc6dc9c3c58c558e5b87439d1ac1f76bb5d48e45bfb077981516a746b9acb8193a4254b50148b51762fffb4e6e997837fb4ea7a07c877041785ce66aca33d52865052a6381994f52d99cbb1349edb627f49776eed00387e0f6f08afb3bc9f234782b4c90f112b749948a33ad4b868484e15261a02f28b23ffaf37c0e1ea532cc09c3a8058b174dc568a331e3bd69567e3c278e7070f2edae6f7c77a1c1b895d1179a96c4a294e1111276365bc89b4ee580538a59674bc1077ef5529169245f4f9fba5adb3922fd4b65994f58292acb0f65701a90ba79d06f199b9a5b2883b46006e3bd46321cc3ff24a810e2aad3fbd2e2cba804c9bfcd0e21cc74e94f44c51a92aa89cdc6f1da559b5825dfdf3032958e400e1b7208cf64b197403c63a4c6bc081c0800570233eb6faa7b364d974cd59c3ea621ff5d23103c52fb43143a340ea0de119ab18d3170d1888e534880d962b5473f09d60b94c5a63c642",
    "headlineEd25519Fingerprint": "249e9b12e1dab4c3b96e3fe8b80be377054c44c3d8c7ada1c834d3efb9dfddf5",
    "headlineMldsa65Fingerprint": "a3544b7b928abe07ce325d14f2db72662af5240cb3371b55a42aa729edc2351c",
    "keys": [
      {
        "keyId": "apex-psi-2026",
        "algorithm": "Ed25519",
        "status": "rotated",
        "validFrom": "2026-01-01T00:00:00Z",
        "use": "Ledger and /notarize receipts signed before 22 Nov 2026 (matches /.well-known/compliance-receipt). Listed so historical receipts still verify; no receipt is signed with it from 22 Nov 2026.",
        "publicKey": "59304685328b3cfa6ec712d66250d0f964bb9f92161e65e2e5835a873f104724",
        "fingerprint": "249e9b12e1dab4c3b96e3fe8b80be377054c44c3d8c7ada1c834d3efb9dfddf5"
      },
      {
        "keyId": "apex-psi-2026-11",
        "algorithm": "Ed25519",
        "status": "active",
        "validFrom": "2026-11-19T00:00:00Z",
        "use": "Ledger and /notarize receipts signed from the day APEX_PSI_ED25519_SEED is set in the signing project. Published before it signed, so the rotation had no window in which a receipt could not be verified. Signing under it measured 22 Nov 2026.",
        "publicKey": "111284cd6462a1eeeae71f58d68745e75a7c3de7a69b7328d5953af1fe840e46",
        "fingerprint": "fcf3cc9d30c9e220e9fb38d8eabea24c1421ba37f321924f64ba399e7e958ef5"
      },
      {
        "keyId": "apex-psi-hybrid-ed25519",
        "algorithm": "Ed25519",
        "status": "hybrid-only",
        "validFrom": "2026-01-01T00:00:00Z",
        "use": "Classical half of the experimental Ed25519+ML-DSA-65 hybrid suite only",
        "publicKey": "9a6bdab92234f3bd6a3b1e9081e5ce3d646c129f1f6abdf7b52338e4cca1c9ca",
        "fingerprint": "3c29eb5eb53b3bfb4739e030c3ab9a20d4af5994ecf614fa37d124e3784e0146"
      },
      {
        "keyId": "apex-psi-mldsa65",
        "algorithm": "ML-DSA-65",
        "status": "experimental",
        "validFrom": "2026-01-01T00:00:00Z",
        "use": "Post-quantum half of the hybrid suite (NIST FIPS 204)",
        "publicKey": "fa0322cc49200a676f4681e0b59859f730664139405793b440f8de5b16e7d7991be31736cb6562ea367bf7cbbc252423a4d31577d4bbaafcc4adb83cb004448521c6fe835b6b77b632af6193f3c5db9c3f41f628ce44c9f97e5a415aede16b5d4df9c8fcf8a73210edd977bd3be273b3261f1c5ac7284f88c169e45a2e85463ab1edf4b5ec42a44fa45f4352bec66e0513d945aceb8997382c940934553cf023a6912029e829c40de4fd20bf79f2a2a1e4703ea1777df880e6322f90957b1628104fb85f3f0e575926cacde4049797c7aab55fef12299943a79ee8d62d6f13a3648de5cb2bf61f2f47b6f98c5bed5f06b443846aaf2ae202552294b84c64ac77c82f8bc8118a1f3e7cecb3fbd799a4742a86e513b09d35b95adb5e8947d94f6bb382ff29b84e774718f816a0819ecc6ca9ebee95b1755d7f78d4dd8dd394b0d8979c92977a8a5e72b7e964abc3b4ac7879e54618a19e5300f8f9436fa8dc761f7a9a7ce8def5f82427aafa4ae890dee28b08512e349e3252a225308d1f4d2552ece477ef6e76c4d44f3310685f79e1f7ad24441c7dce5597a85bf1392195d6143fdfd66b430e14f935e278167daa75a9b5b505c08de58f4cd75156c176103a437170db5a7cd3ed4eef1668fa362bd1c8594c45ebd0daa1c39b14cc13b5b85530df24b913c9f1ac6eab943dfbe0f92656812ca58ca38bef1e256c2233de8f990cbadbe681ebbb153ed6617d4da25fd093d8e6afcbf79be88e1b52e73100acc2f8301eb53290f828e4dabe985ba70a282e64ac4eec8aa9d4064e262cc28a394ec0f7aa4b4803b961e49f4888fa56e9177f140e4c1d938db5232f38ab62cd2f7c684ba09bffff9ca582753f140723e09ce255b45200362e2d9e6305e5c23a242580abd4c06ec0c97fc354510d390d7261fd04e4b2f20a1081f1bba385c80f32eedcb1148f9b8356b235970194d847e21aeaff88076d71a5e0eda5d2fab991b5538b281a886d89e874bf2999fe59d1de5430d264294c1a4fda3c92a434bbace75717c2abc86ffaaff52d17aad7675d073c2ec89780c2aad63ffe688b49853a0c81ad49b7b1e29f9b13c182f6ab36ac3b8d96bbfe98cb357ff745bf7ddd47796241fbd2efb2bf09db426d60d2b7d29b0c71875ac8dd5da7e22decf7814906d70dd81bb378d5479a98b9062d0b902339ec59471f3b51ebd8ec28850acdee5fe35b8a56178d6db8579cc6e379071994d1241551f2529a05c1848d07e5a1475a872806096e1ddd89fb8bc6145d02d920d6d6068b7ccbc149ed0d92eb1de421b2bd88fb95211ac5be2609dbb6611ef8882a8b417a1e92708879620c7c02f82f377b410b8a1d3783dfa2b97d830bf035bc8077f3830a369bb8eb102464cecd46bdf4d0434cca7dd6f05b7b5df1d58c6885fae3ede52dfda6f0be3e965e9a8acef4852016be830aa36041c9e06a18ef9b6d2a57549bde978678642ea10a8bc3aa1650ed5e43f18ab2dc82d357db1a676e16cf38651783e256f054f24dd454f1d6242aa6386b97056256844d715e858759c53b7c24652f1868fb052511cbbae502d56ad03d11c5248df809e8a0fbcc4622d72bc7ea43f213290d426f8bcdc569b9cae4e391d4cf13e730d0fe2d91b407a44df2eb2fd96089cf385939d5d82a824f050fee126a6d566ec0036fed39ef7deec6abc113a385b5519cff4dd0ed4c87ddee650bb2d1c7a58825c0562f211ea18ee61a50ddd6c51526add2fb2024918a13a94bff029e09119e1006e8844b8298b4e95c2e845c9c8c3bf29659ca94090dc4f157eb5b923b409367f8ed7fb01ebc52afe50f9ab97bc147d387476705793f50357c3f41b196ea8176199d69839fa9ddbff19c794fcbb37755fe8a3f7d8e48dfea64a489c03e5ebc48c24d0923e59eff07389afd73274120a8dd491027ef8fef16ac6948b7bd1026bc2ba15713aeb7834bd83595b9c8ca063bacfc955e8a0e5217a453c3d026f701cc433b23899b1d6edb549e1bb8d01233a36fd26fdd6e774b20ba92ce9733cbb6f83dd9203dd165be4fd2332ca77dbf349da51b0dcb275dc798bb11f3ae34b05b06fa3f47ed37a175b643d2cbf02307bbbf95e7b07c384f3c0b10419a952b97e9a14105ac88ff3cc99e8014ae2c72d219dd5d42623ed7d1b6ef14246810f6dcd53154d48c83804db31434a2a0e1b893025180fd8160de310be27b6063c3adb66d4ac1a81767b2adcf564f7381f2cdb136b021181fbd318b39a0a0dabce8995d38d2fbc6dc9c3c58c558e5b87439d1ac1f76bb5d48e45bfb077981516a746b9acb8193a4254b50148b51762fffb4e6e997837fb4ea7a07c877041785ce66aca33d52865052a6381994f52d99cbb1349edb627f49776eed00387e0f6f08afb3bc9f234782b4c90f112b749948a33ad4b868484e15261a02f28b23ffaf37c0e1ea532cc09c3a8058b174dc568a331e3bd69567e3c278e7070f2edae6f7c77a1c1b895d1179a96c4a294e1111276365bc89b4ee580538a59674bc1077ef5529169245f4f9fba5adb3922fd4b65994f58292acb0f65701a90ba79d06f199b9a5b2883b46006e3bd46321cc3ff24a810e2aad3fbd2e2cba804c9bfcd0e21cc74e94f44c51a92aa89cdc6f1da559b5825dfdf3032958e400e1b7208cf64b197403c63a4c6bc081c0800570233eb6faa7b364d974cd59c3ea621ff5d23103c52fb43143a340ea0de119ab18d3170d1888e534880d962b5473f09d60b94c5a63c642",
        "fingerprint": "a3544b7b928abe07ce325d14f2db72662af5240cb3371b55a42aa729edc2351c"
      }
    ],
    "revocations": 0,
    "note": "Public half of the APEX PSI signing identity. A valid signature proves that the named key signed the receipt; it does not establish the truth or legal compliance of the underlying content. Rotation dated 19 Nov 2026: the signing seed no longer falls back to the database credential. Completed 22 Nov 2026: APEX_PSI_ED25519_SEED is set in the signing project and the first receipt signed under the new key is public (APEX-NTR-13A44415AB3ABEDC, ledger sequence 6022, verified against apex-psi-2026-11). apex-psi-2026 is now rotated, not revoked: it stays listed so every receipt signed before 22 Nov 2026 still verifies."
  }
} as const;

export type EuEvidence = typeof EU_EVIDENCE;

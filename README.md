# OncoCalib Demo

A light-themed, oncology-focused website demo built from the MVC-Bench framing.

## Included

- Single-page responsive website with polished light UI
- Image upload with drag-and-drop plus built-in pathology and thoracic sample cases
- Backbone selector with oncology-facing modality views
- Toggle for `Without calibration` and `Calibrated`
- Toggle for `Institution matched` and `Cross-site shift`
- Predicted class, confidence, reference accuracy, ECE, ACE, MCE, mode comparison, and reliability curve
- Interactive escalation-threshold slider for review queue guidance

## Files

- `index.html` - main page
- `styles.css` - layout and visual design
- `app.js` - demo logic and reference profiles

## Open locally

### Option 1
Open `index.html` directly in a browser.

### Option 2
Serve locally from this folder:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

## Important note

This is a front-end demo. It runs deterministic local demo inference in the browser so the interface is usable immediately without a backend.

## Connect a real backend later

Set a global URL before `app.js` loads:

```html
<script>
  window.MVC_BENCH_API_URL = "http://localhost:5000/predict";
</script>
<script src="app.js"></script>
```

### Expected request fields

- `image`
- `modality`
- `model`
- `calibration_mode`
- `scenario`
- `threshold`

### Expected response shape

```json
{
  "prediction": {
    "label": "Invasive carcinoma",
    "prob": 0.84
  },
  "predictions": [
    {"label": "Invasive carcinoma", "prob": 0.84},
    {"label": "High-grade dysplasia", "prob": 0.09},
    {"label": "Necrotic tumor region", "prob": 0.04},
    {"label": "Low-grade dysplasia", "prob": 0.02},
    {"label": "Benign tissue", "prob": 0.01}
  ],
  "metrics": {
    "accuracy": 85.30,
    "ece": 4.92,
    "ace": 4.11,
    "mce": 7.84
  }
}
```

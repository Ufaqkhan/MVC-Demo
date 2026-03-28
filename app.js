const CONFIG = {
  apiEndpoint: window.MVC_BENCH_API_URL || "",
};

const BENCHMARK_DB = {
  histopathology: {
    label: "Histopathology",
    shortLabel: "Pathology",
    subtitle: "Tissue-level oncology assessment",
    classes: [
      "Benign tissue",
      "Low-grade dysplasia",
      "High-grade dysplasia",
      "Invasive carcinoma",
      "Necrotic tumor region",
    ],
    sampleName: "Sample pathology tile",
    models: [
      {
        id: "plip-histo",
        name: "PLIP",
        short: "PLIP",
        description: "Pathology-language foundation model for tissue morphology and cell-pattern inspection.",
        highlight: "Useful when you want a pathology-oriented backbone in the oncology demo flow.",
        profiles: {
          base: {
            matched: { acc: 85.43, ece: 7.0 },
            shift: { acc: 52.83, ece: 18.57 },
          },
          calibrated: {
            matched: { acc: 85.3, ece: 4.92 },
            shift: { acc: 53.88, ece: 12.43 },
          },
        },
      },
      {
        id: "quiltnet-histo",
        name: "QuiltNet",
        short: "QuiltNet",
        description: "Patch-aware pathology model profile with strong tissue structure sensitivity.",
        highlight: "Good fit when presenting morphology-centric pathology screening scenarios.",
        profiles: {
          base: {
            matched: { acc: 86.73, ece: 6.21 },
            shift: { acc: 46.46, ece: 28.15 },
          },
          calibrated: {
            matched: { acc: 86.87, ece: 4.55 },
            shift: { acc: 46.76, ece: 18.59 },
          },
        },
      },
    ],
  },
  thoracic: {
    label: "Thoracic X-ray",
    shortLabel: "Thoracic",
    subtitle: "Thoracic imaging triage for oncology-facing demos",
    classes: [
      "No suspicious thoracic finding",
      "Indeterminate nodule",
      "Suspicious lesion",
    ],
    sampleName: "Sample thoracic x-ray",
    models: [
      {
        id: "medclip-xray",
        name: "MedCLIP",
        short: "MedCLIP",
        description: "Medical vision-language backbone for thoracic image understanding.",
        highlight: "Shows the effect of calibration under harder thoracic shift settings.",
        profiles: {
          base: {
            matched: { acc: 65.77, ece: 23.97 },
            shift: { acc: 79.15, ece: 29.03 },
          },
          calibrated: {
            matched: { acc: 65.83, ece: 20.03 },
            shift: { acc: 79.14, ece: 28.03 },
          },
        },
      },
      {
        id: "biomedclip-xray",
        name: "BioMedCLIP",
        short: "BioMedCLIP",
        description: "Biomedical backbone with stronger reference reliability for thoracic imaging.",
        highlight: "A clean option when you want the demo to show visible calibration improvement.",
        profiles: {
          base: {
            matched: { acc: 73.56, ece: 7.78 },
            shift: { acc: 74.55, ece: 8.99 },
          },
          calibrated: {
            matched: { acc: 73.7, ece: 5.71 },
            shift: { acc: 78.84, ece: 5.02 },
          },
        },
      },
    ],
  },
};

const state = {
  modality: "histopathology",
  modelId: "plip-histo",
  calibrationMode: "calibrated",
  scenario: "matched",
  threshold: 78,
  source: null,
  previewUrl: "",
  lastResult: null,
  refreshTimer: null,
  requestToken: 0,
};

const dom = {
  heroActiveFocus: document.getElementById("hero-active-focus"),
  heroActiveMode: document.getElementById("hero-active-mode"),
  focusCards: document.querySelectorAll("[data-focus-target]"),
  uploadZone: document.getElementById("upload-zone"),
  imageInput: document.getElementById("image-input"),
  browseButton: document.getElementById("browse-button"),
  previewImage: document.getElementById("image-preview"),
  previewPlaceholder: document.getElementById("preview-placeholder"),
  previewName: document.getElementById("preview-name"),
  previewDetail: document.getElementById("preview-detail"),
  modalitySelect: document.getElementById("modality-select"),
  modelSelect: document.getElementById("model-select"),
  calibrationMode: document.getElementById("calibration-mode"),
  scenarioMode: document.getElementById("scenario-mode"),
  thresholdSlider: document.getElementById("threshold-slider"),
  thresholdValue: document.getElementById("threshold-value"),
  modelSummary: document.getElementById("model-summary"),
  demoForm: document.getElementById("demo-form"),
  controlStatus: document.getElementById("control-status"),
  runButton: document.getElementById("run-button"),
  resultsStatus: document.getElementById("results-status"),
  resultsEmpty: document.getElementById("results-empty"),
  resultsContent: document.getElementById("results-content"),
  predictedClass: document.getElementById("predicted-class"),
  predictedDomain: document.getElementById("predicted-domain"),
  benchmarkAccuracy: document.getElementById("benchmark-accuracy"),
  accuracyNote: document.getElementById("accuracy-note"),
  calibrationRating: document.getElementById("calibration-rating"),
  calibrationRatingNote: document.getElementById("calibration-rating-note"),
  reviewAction: document.getElementById("review-action"),
  reviewActionNote: document.getElementById("review-action-note"),
  confidenceMeter: document.getElementById("confidence-meter"),
  predictedConfidence: document.getElementById("predicted-confidence"),
  confidenceBadge: document.getElementById("confidence-badge"),
  confidenceNote: document.getElementById("confidence-note"),
  scenarioBadge: document.getElementById("scenario-badge"),
  topPredictions: document.getElementById("top-predictions"),
  metricEce: document.getElementById("metric-ece"),
  metricAce: document.getElementById("metric-ace"),
  metricMce: document.getElementById("metric-mce"),
  metricDelta: document.getElementById("metric-delta"),
  deltaBadge: document.getElementById("delta-badge"),
  metricsFootnote: document.getElementById("metrics-footnote"),
  modeComparison: document.getElementById("mode-comparison"),
  modeBadge: document.getElementById("mode-badge"),
  reliabilityChart: document.getElementById("reliability-chart"),
  reliabilityBadge: document.getElementById("reliability-badge"),
  routingBadge: document.getElementById("routing-badge"),
  routingNote: document.getElementById("routing-note"),
  sampleButtons: document.querySelectorAll(".sample-chip"),
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function round(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function formatMetricPercent(value, decimals = 2) {
  return `${round(value, decimals).toFixed(decimals)}%`;
}

function formatProbability(value, decimals = 1) {
  return `${round(value * 100, decimals).toFixed(decimals)}%`;
}

function humanizeBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "Size unavailable";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${round(bytes / 1024, 1)} KB`;
  return `${round(bytes / 1024 ** 2, 1)} MB`;
}

function hashString(input) {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function hashArrayBuffer(buffer) {
  const view = new Uint8Array(buffer);
  let hash = 2166136261;
  const step = Math.max(1, Math.floor(view.length / 8000));
  for (let index = 0; index < view.length; index += step) {
    hash ^= view[index];
    hash = Math.imul(hash, 16777619);
  }
  hash ^= view.length;
  return hash >>> 0;
}

function mulberry32(seed) {
  let t = seed >>> 0;
  return function random() {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function getModalityData(modality) {
  return BENCHMARK_DB[modality];
}

function getModelData(modality, modelId) {
  const modalityData = getModalityData(modality);
  return modalityData.models.find((model) => model.id === modelId) || modalityData.models[0];
}

function getScenarioLabel(scenario) {
  return scenario === "matched" ? "Institution matched" : "Cross-site shift";
}

function getCalibrationLabel(mode) {
  return mode === "calibrated" ? "Calibrated" : "Without calibration";
}

function getCalibrationSummary(mode) {
  return mode === "calibrated"
    ? "Reference profile tuned for tighter confidence alignment."
    : "Raw profile shown without calibration correction.";
}

function getRatingFromEce(ece) {
  if (ece <= 5) {
    return { label: "Excellent", note: "Confidence closely tracks correctness.", tone: "success" };
  }
  if (ece <= 10) {
    return { label: "Strong", note: "Reliable enough for comparative demos.", tone: "success" };
  }
  if (ece <= 20) {
    return { label: "Moderate", note: "Interpret confidence with extra review.", tone: "warning" };
  }
  return { label: "Needs review", note: "Large mismatch between confidence and correctness.", tone: "danger" };
}

function getConfidenceDescriptor(probability) {
  if (probability >= 0.9) return "Very high confidence";
  if (probability >= 0.78) return "High confidence";
  if (probability >= 0.62) return "Moderate confidence";
  return "Low confidence";
}

function getRoutingDecision(probability, thresholdPercent, ece, scenario) {
  const threshold = thresholdPercent / 100;
  if (probability >= threshold && ece <= 8) {
    return {
      label: "Prioritized review",
      note: `Confidence clears the ${thresholdPercent}% threshold with strong calibration behavior. Keep the case in an expedited expert queue rather than relying on automation alone.`,
      tone: "success",
    };
  }
  if (probability >= threshold && ece > 8) {
    return {
      label: "Escalate with caution",
      note: `Confidence is high enough to flag the case, but calibration drift remains visible in the ${scenario === "shift" ? "cross-site" : "institution-matched"} setting.`,
      tone: "warning",
    };
  }
  if (probability >= threshold - 0.08) {
    return {
      label: "Secondary review",
      note: `Confidence sits near the threshold. Route the case for routine specialist review and inspect the alternate mode before acting on confidence alone.`,
      tone: "warning",
    };
  }
  return {
    label: "Manual review",
    note: `Confidence does not clear the ${thresholdPercent}% threshold. Keep the case in the standard review path and avoid fast-tracking on model output alone.`,
    tone: "danger",
  };
}

function syncSegmentButtons(container, attribute, value) {
  container.querySelectorAll(".segment-button").forEach((button) => {
    const active = button.dataset[attribute] === value;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
}

function updateThresholdUi() {
  dom.thresholdValue.textContent = `${state.threshold}%`;
}

function updateHeroStatus() {
  dom.heroActiveFocus.textContent = getModalityData(state.modality).label;
  dom.heroActiveMode.textContent = getCalibrationLabel(state.calibrationMode);
}

function updateFocusCards() {
  dom.focusCards.forEach((card) => {
    card.classList.toggle("is-active", card.dataset.focusTarget === state.modality);
  });
}

function populateModelOptions(modality) {
  const modalityData = getModalityData(modality);
  const previousId = state.modelId;
  dom.modelSelect.innerHTML = "";

  modalityData.models.forEach((model) => {
    const option = document.createElement("option");
    option.value = model.id;
    option.textContent = model.name;
    dom.modelSelect.appendChild(option);
  });

  const stillValid = modalityData.models.some((model) => model.id === previousId);
  state.modelId = stillValid ? previousId : modalityData.models[0].id;
  dom.modelSelect.value = state.modelId;
}

function buildSampleSvg(modality) {
  const samples = {
    histopathology: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 620">
        <defs>
          <linearGradient id="bg-h" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fff3f8"/>
            <stop offset="100%" stop-color="#fde7f3"/>
          </linearGradient>
          <radialGradient id="blob-a" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#f472b6" stop-opacity="0.82"/>
            <stop offset="100%" stop-color="#db2777" stop-opacity="0.38"/>
          </radialGradient>
          <radialGradient id="blob-b" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#c084fc" stop-opacity="0.78"/>
            <stop offset="100%" stop-color="#7c3aed" stop-opacity="0.34"/>
          </radialGradient>
        </defs>
        <rect width="860" height="620" fill="url(#bg-h)"/>
        <g fill="url(#blob-a)">
          <circle cx="120" cy="118" r="54"/>
          <circle cx="214" cy="190" r="44"/>
          <circle cx="342" cy="130" r="58"/>
          <circle cx="470" cy="202" r="68"/>
          <circle cx="642" cy="144" r="52"/>
          <circle cx="734" cy="222" r="62"/>
          <circle cx="168" cy="366" r="72"/>
          <circle cx="340" cy="360" r="54"/>
          <circle cx="522" cy="366" r="46"/>
          <circle cx="686" cy="388" r="68"/>
        </g>
        <g fill="url(#blob-b)">
          <ellipse cx="110" cy="110" rx="18" ry="26"/>
          <ellipse cx="206" cy="184" rx="14" ry="20"/>
          <ellipse cx="336" cy="124" rx="16" ry="24"/>
          <ellipse cx="462" cy="194" rx="22" ry="30"/>
          <ellipse cx="636" cy="136" rx="16" ry="24"/>
          <ellipse cx="726" cy="214" rx="20" ry="28"/>
          <ellipse cx="156" cy="356" rx="24" ry="34"/>
          <ellipse cx="332" cy="350" rx="18" ry="26"/>
          <ellipse cx="516" cy="358" rx="14" ry="21"/>
          <ellipse cx="676" cy="378" rx="22" ry="32"/>
        </g>
        <g fill="#7e22ce" opacity="0.22">
          <circle cx="260" cy="82" r="16"/>
          <circle cx="560" cy="78" r="18"/>
          <circle cx="794" cy="162" r="14"/>
          <circle cx="412" cy="492" r="20"/>
          <circle cx="742" cy="502" r="16"/>
          <circle cx="228" cy="516" r="18"/>
        </g>
        <text x="430" y="576" text-anchor="middle" fill="#831843" font-family="Inter, Arial, sans-serif" font-size="30" font-weight="800">Sample pathology tile</text>
      </svg>
    `,
    thoracic: `
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 620">
        <defs>
          <linearGradient id="bg-x" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#edf2f9"/>
            <stop offset="100%" stop-color="#dbe6f4"/>
          </linearGradient>
          <radialGradient id="lesion" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fda4af" stop-opacity="0.88"/>
            <stop offset="100%" stop-color="#f43f5e" stop-opacity="0.2"/>
          </radialGradient>
        </defs>
        <rect width="860" height="620" fill="url(#bg-x)"/>
        <rect x="230" y="70" width="400" height="470" rx="150" fill="#f8fbff" opacity="0.88"/>
        <ellipse cx="344" cy="266" rx="94" ry="168" fill="#cdd9e8" opacity="0.94"/>
        <ellipse cx="516" cy="266" rx="94" ry="168" fill="#cdd9e8" opacity="0.94"/>
        <rect x="408" y="112" width="44" height="210" rx="22" fill="#a8b7ca" opacity="0.94"/>
        <rect x="354" y="336" width="150" height="104" rx="52" fill="#e5edf7" opacity="0.92"/>
        <path d="M256 190 C310 160, 348 160, 394 186" stroke="#9fb0c5" stroke-width="12" fill="none" stroke-linecap="round" opacity="0.82"/>
        <path d="M466 184 C512 158, 556 160, 604 196" stroke="#9fb0c5" stroke-width="12" fill="none" stroke-linecap="round" opacity="0.82"/>
        <circle cx="532" cy="244" r="42" fill="url(#lesion)"/>
        <circle cx="532" cy="244" r="20" fill="#fb7185" opacity="0.28"/>
        <text x="430" y="578" text-anchor="middle" fill="#334155" font-family="Inter, Arial, sans-serif" font-size="30" font-weight="800">Sample thoracic x-ray</text>
      </svg>
    `,
  };

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(samples[modality])}`;
}

function setPreview(source) {
  if (state.previewUrl && state.source && state.source.kind === "file") {
    URL.revokeObjectURL(state.previewUrl);
  }

  state.source = source;

  if (!source) {
    state.previewUrl = "";
    dom.previewImage.style.display = "none";
    dom.previewPlaceholder.style.display = "grid";
    dom.previewName.textContent = "No image selected";
    dom.previewDetail.textContent = "Use a sample or upload an image to begin.";
    return;
  }

  if (source.kind === "file") {
    state.previewUrl = URL.createObjectURL(source.file);
    dom.previewImage.src = state.previewUrl;
    dom.previewImage.style.display = "block";
    dom.previewPlaceholder.style.display = "none";
    dom.previewName.textContent = source.file.name;
    dom.previewDetail.textContent = `${humanizeBytes(source.file.size)} · Local upload`;
    return;
  }

  state.previewUrl = source.dataUrl;
  dom.previewImage.src = source.dataUrl;
  dom.previewImage.style.display = "block";
  dom.previewPlaceholder.style.display = "none";
  dom.previewName.textContent = source.name;
  dom.previewDetail.textContent = `Sample ${getModalityData(source.modality).label.toLowerCase()} preview`;
}

function renderModelSummary() {
  const model = getModelData(state.modality, state.modelId);
  const currentProfile = model.profiles[state.calibrationMode][state.scenario];
  const alternateScenario = state.scenario === "matched" ? "shift" : "matched";
  const alternateScenarioProfile = model.profiles[state.calibrationMode][alternateScenario];

  dom.modelSummary.innerHTML = `
    <div class="model-summary-head">
      <div>
        <span class="section-chip">Selected backbone</span>
        <h4>${model.name}</h4>
        <p>${model.description}</p>
      </div>
      <span class="inline-badge">${getCalibrationLabel(state.calibrationMode)}</span>
    </div>
    <div class="model-summary-grid">
      <div class="model-summary-metric">
        <span>${getScenarioLabel(state.scenario)}</span>
        <strong>Accuracy ${formatMetricPercent(currentProfile.acc)}</strong>
        <small>ECE ${formatMetricPercent(currentProfile.ece)}</small>
      </div>
      <div class="model-summary-metric">
        <span>${getScenarioLabel(alternateScenario)}</span>
        <strong>Accuracy ${formatMetricPercent(alternateScenarioProfile.acc)}</strong>
        <small>ECE ${formatMetricPercent(alternateScenarioProfile.ece)}</small>
      </div>
    </div>
    <p class="model-summary-note">${model.highlight} ${getCalibrationSummary(state.calibrationMode)}</p>
  `;
}

function updateControlStatus(text, tone = "default") {
  dom.controlStatus.textContent = text;
  dom.controlStatus.classList.remove("tone-success", "tone-warning", "tone-danger");
  if (tone !== "default") {
    dom.controlStatus.classList.add(`tone-${tone}`);
  }
}

function updateResultsStatus(text, tone = "default") {
  dom.resultsStatus.textContent = text;
  dom.resultsStatus.classList.remove("tone-success", "tone-warning", "tone-danger");
  if (tone !== "default") {
    dom.resultsStatus.classList.add(`tone-${tone}`);
  }
}

async function getSourceSeed(source) {
  if (!source) return hashString("empty-source");
  if (source.kind === "sample") return hashString(`${source.name}|${source.modality}`);
  const buffer = await source.file.arrayBuffer();
  return hashArrayBuffer(buffer);
}

function buildPredictions(labels, targetConfidence, seed) {
  const rng = mulberry32(seed);
  const topIndex = Math.floor(rng() * labels.length);
  const remainder = Math.max(0.03, 1 - targetConfidence);
  const weights = labels.map((_, index) => (index === topIndex ? 0 : 0.12 + rng()));
  const weightSum = weights.reduce((sum, value) => sum + value, 0);

  return labels
    .map((label, index) => {
      if (index === topIndex) {
        return { label, prob: round(targetConfidence, 4) };
      }
      return {
        label,
        prob: round((weights[index] / weightSum) * remainder, 4),
      };
    })
    .sort((left, right) => right.prob - left.prob);
}

function estimateAdditionalMetrics(ece, accuracy, confidence, seed) {
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const gap = Math.abs(accuracy / 100 - confidence) * 100;
  const ace = clamp(ece * (0.8 + rng() * 0.14) + gap * 0.18, 0.9, 35);
  const mce = clamp(ece * (1.56 + rng() * 0.18) + gap * 0.33, 2.1, 45);
  return {
    ace: round(ace, 2),
    mce: round(mce, 2),
    gap: round(gap, 2),
  };
}

function buildConfidenceTarget(profile, mode, scenario, seed) {
  const rng = mulberry32(seed ^ 0x27d4eb2d);
  const accuracy = profile.acc / 100;
  const eceGap = profile.ece / 100;
  const sign = seed % 2 === 0 ? -1 : 1;
  const biasMultiplier = mode === "calibrated" ? 0.28 : 0.62;
  const shiftBump = scenario === "shift" ? 0.012 : 0;
  const jitter = (rng() - 0.5) * (mode === "calibrated" ? 0.04 : 0.08);
  return clamp(accuracy + sign * eceGap * biasMultiplier + shiftBump + jitter, 0.44, 0.97);
}

function buildCurvePoints(profile, confidence, mode, seed) {
  const width = 560;
  const height = 280;
  const margin = { top: 28, right: 28, bottom: 44, left: 54 };
  const chartWidth = width - margin.left - margin.right;
  const chartHeight = height - margin.top - margin.bottom;
  const rng = mulberry32(seed ^ (mode === "calibrated" ? 0x13579bdf : 0x2468ace));
  const accuracy = profile.acc / 100;
  const confidenceGap = accuracy - confidence;
  const direction = confidenceGap >= 0.012 ? 1 : confidenceGap <= -0.012 ? -1 : 0;
  const amplitude = clamp(profile.ece / 120 * (mode === "calibrated" ? 0.72 : 1.05), 0.03, 0.18);

  const points = [];
  for (let index = 0; index <= 9; index += 1) {
    const ratio = index / 9;
    const deviation = direction * amplitude * Math.sin(ratio * Math.PI);
    const noise = (rng() - 0.5) * (mode === "calibrated" ? 0.012 : 0.02);
    const empirical = clamp(ratio + deviation + noise, 0.02, 0.98);
    const x = margin.left + ratio * chartWidth;
    const y = margin.top + chartHeight - empirical * chartHeight;
    points.push({ x, y, ratio, empirical });
  }

  return {
    width,
    height,
    margin,
    chartWidth,
    chartHeight,
    points,
    biasLabel:
      direction === 1 ? "Underconfident tendency" : direction === -1 ? "Overconfident tendency" : "Near diagonal",
  };
}

function drawReliabilityChart(result) {
  const currentProfile = result.model.profiles[result.mode][result.scenario];
  const alternateMode = result.mode === "calibrated" ? "base" : "calibrated";
  const alternateProfile = result.model.profiles[alternateMode][result.scenario];
  const currentCurve = buildCurvePoints(currentProfile, result.prediction.prob, result.mode, result.seed);
  const alternateConfidence = buildConfidenceTarget(alternateProfile, alternateMode, result.scenario, result.seed ^ 0xa5a5a5a5);
  const alternateCurve = buildCurvePoints(alternateProfile, alternateConfidence, alternateMode, result.seed ^ 0x5a5a5a5a);
  const svg = dom.reliabilityChart;

  const { width, height, margin, chartWidth, chartHeight } = currentCurve;
  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((value) => {
    const x = margin.left + value * chartWidth;
    const y = margin.top + chartHeight - value * chartHeight;
    return `
      <line x1="${x}" y1="${margin.top}" x2="${x}" y2="${margin.top + chartHeight}" stroke="rgba(148,163,184,0.14)" />
      <line x1="${margin.left}" y1="${y}" x2="${margin.left + chartWidth}" y2="${y}" stroke="rgba(148,163,184,0.14)" />
      <text x="${x}" y="${margin.top + chartHeight + 26}" text-anchor="middle" fill="#64748b" font-size="12">${value.toFixed(2)}</text>
      <text x="${margin.left - 16}" y="${y + 4}" text-anchor="end" fill="#64748b" font-size="12">${value.toFixed(2)}</text>
    `;
  }).join("");

  const currentPolyline = currentCurve.points.map((point) => `${point.x},${point.y}`).join(" ");
  const alternatePolyline = alternateCurve.points.map((point) => `${point.x},${point.y}`).join(" ");
  const currentMarkers = currentCurve.points.map((point) => `<circle cx="${point.x}" cy="${point.y}" r="4" fill="#4f46e5" opacity="0.92" />`).join("");

  svg.innerHTML = `
    <defs>
      <linearGradient id="curve-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#2563eb" />
        <stop offset="60%" stop-color="#7c3aed" />
        <stop offset="100%" stop-color="#e11d48" />
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="${width}" height="${height}" rx="18" fill="transparent" />
    ${gridLines}
    <line x1="${margin.left}" y1="${margin.top + chartHeight}" x2="${margin.left + chartWidth}" y2="${margin.top + chartHeight}" stroke="#94a3b8" stroke-width="1.4" />
    <line x1="${margin.left}" y1="${margin.top}" x2="${margin.left}" y2="${margin.top + chartHeight}" stroke="#94a3b8" stroke-width="1.4" />
    <line x1="${margin.left}" y1="${margin.top + chartHeight}" x2="${margin.left + chartWidth}" y2="${margin.top}" stroke="#94a3b8" stroke-width="2" stroke-dasharray="6 6" />
    <polyline fill="none" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${alternatePolyline}" />
    <polyline fill="none" stroke="url(#curve-gradient)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" points="${currentPolyline}" />
    ${currentMarkers}
    <circle cx="${margin.left + 8}" cy="18" r="5" fill="#4f46e5" />
    <text x="${margin.left + 22}" y="22" fill="#0f172a" font-size="12" font-weight="700">Current mode</text>
    <circle cx="${margin.left + 116}" cy="18" r="5" fill="#cbd5e1" />
    <text x="${margin.left + 130}" y="22" fill="#475569" font-size="12" font-weight="700">Alternate mode</text>
    <text x="${margin.left + chartWidth / 2}" y="${height - 10}" text-anchor="middle" fill="#475569" font-size="13" font-weight="700">Predicted confidence</text>
    <text x="18" y="${margin.top + chartHeight / 2}" transform="rotate(-90 18 ${margin.top + chartHeight / 2})" text-anchor="middle" fill="#475569" font-size="13" font-weight="700">Empirical accuracy</text>
  `;

  dom.reliabilityBadge.textContent = currentCurve.biasLabel;
}

function renderTopPredictions(predictions) {
  dom.topPredictions.innerHTML = predictions
    .map((item) => {
      return `
        <div class="prediction-item">
          <span class="prediction-label">${item.label}</span>
          <span class="prediction-value">${formatProbability(item.prob)}</span>
          <div class="prediction-track" aria-hidden="true">
            <div class="prediction-fill" style="width: ${clamp(item.prob * 100, 0, 100)}%"></div>
          </div>
        </div>
      `;
    })
    .join("");
}

function comparisonTone(ece) {
  if (ece <= 8) return "is-good";
  if (ece <= 16) return "is-mid";
  return "is-poor";
}

function renderModeComparison(result) {
  const modes = ["base", "calibrated"];
  const maxEce = 35;

  dom.modeComparison.innerHTML = modes
    .map((mode) => {
      const profile = result.model.profiles[mode][result.scenario];
      const width = clamp((profile.ece / maxEce) * 100, 8, 100);
      return `
        <div class="comparison-row ${mode === result.mode ? "is-current" : ""}">
          <div class="comparison-main">
            <div class="comparison-copy">
              <strong>${getCalibrationLabel(mode)}</strong>
              <span>Acc ${formatMetricPercent(profile.acc)} | ECE ${formatMetricPercent(profile.ece)}</span>
            </div>
            <div class="comparison-bar">
              <div class="comparison-fill ${comparisonTone(profile.ece)}" style="width: ${width}%"></div>
            </div>
          </div>
          <span class="comparison-tag">${mode === result.mode ? "Current" : "Alt"}</span>
        </div>
      `;
    })
    .join("");

  dom.modeBadge.textContent = "Lower bar means lower ECE";
}

function resetToneTargets() {
  [
    dom.calibrationRating.parentElement,
    dom.reviewAction.parentElement,
    dom.routingBadge,
  ].forEach((element) => {
    element.classList.remove("tone-success", "tone-warning", "tone-danger");
  });
}

function renderResult(result) {
  state.lastResult = result;
  const rating = getRatingFromEce(result.metrics.ece);
  const routing = getRoutingDecision(result.prediction.prob, state.threshold, result.metrics.ece, result.scenario);
  const alternateMode = result.mode === "calibrated" ? "base" : "calibrated";
  const alternateProfile = result.model.profiles[alternateMode][result.scenario];
  const delta = alternateMode === "base"
    ? alternateProfile.ece - result.metrics.ece
    : result.metrics.ece - alternateProfile.ece;

  dom.resultsEmpty.classList.add("hidden");
  dom.resultsContent.classList.remove("hidden");
  updateResultsStatus("Output updated", rating.tone);

  dom.predictedClass.textContent = result.prediction.label;
  dom.predictedDomain.textContent = `${result.modalityLabel} | ${result.model.name}`;
  dom.benchmarkAccuracy.textContent = formatMetricPercent(result.reference.acc);
  dom.accuracyNote.textContent = `${getScenarioLabel(result.scenario)} reference profile`;

  resetToneTargets();
  dom.calibrationRating.textContent = rating.label;
  dom.calibrationRatingNote.textContent = rating.note;
  dom.calibrationRating.parentElement.classList.add(`tone-${rating.tone}`);

  dom.reviewAction.textContent = routing.label;
  dom.reviewActionNote.textContent = `${state.threshold}% escalation threshold`;
  dom.reviewAction.parentElement.classList.add(`tone-${routing.tone}`);

  dom.predictedConfidence.textContent = formatProbability(result.prediction.prob);
  dom.confidenceMeter.style.setProperty("--meter-angle", `${round(result.prediction.prob * 360, 1)}deg`);
  dom.confidenceBadge.textContent = getConfidenceDescriptor(result.prediction.prob);
  dom.confidenceNote.textContent = `${getCalibrationSummary(result.mode)} Gap versus reference accuracy: ${formatMetricPercent(result.metrics.gap)}.`;

  dom.scenarioBadge.textContent = getScenarioLabel(result.scenario);
  dom.metricEce.textContent = formatMetricPercent(result.metrics.ece);
  dom.metricAce.textContent = formatMetricPercent(result.metrics.ace);
  dom.metricMce.textContent = formatMetricPercent(result.metrics.mce);

  if (result.mode === "calibrated") {
    dom.metricDelta.textContent = delta >= 0 ? `-${formatMetricPercent(delta)}` : `+${formatMetricPercent(Math.abs(delta))}`;
    dom.deltaBadge.textContent = "Improvement versus without calibration";
  } else {
    dom.metricDelta.textContent = delta >= 0 ? `${formatMetricPercent(delta)} available in calibrated mode` : `${formatMetricPercent(Math.abs(delta))} higher than calibrated`;
    dom.deltaBadge.textContent = "Compare with calibrated mode";
  }

  dom.metricsFootnote.textContent = "ECE follows the selected reference profile. ACE and MCE are estimated for this single-image front-end demo unless you attach a live backend.";
  dom.routingBadge.textContent = routing.label;
  dom.routingBadge.classList.add(`tone-${routing.tone}`);
  dom.routingNote.textContent = `${result.model.name} on ${result.modalityLabel.toLowerCase()} predicts \"${result.prediction.label}\" with ${formatProbability(result.prediction.prob)} confidence. ${routing.note}`;

  renderTopPredictions(result.predictions);
  renderModeComparison(result);
  drawReliabilityChart(result);
}

async function runDemoInference(payload) {
  const sourceSeed = await getSourceSeed(payload.source);
  const compositeSeed = hashString([
    sourceSeed,
    payload.modality,
    payload.model.id,
    payload.mode,
    payload.scenario,
    state.threshold,
  ].join("|"));

  const profile = payload.model.profiles[payload.mode][payload.scenario];
  const confidence = buildConfidenceTarget(profile, payload.mode, payload.scenario, compositeSeed);
  const predictions = buildPredictions(getModalityData(payload.modality).classes, confidence, compositeSeed);
  const prediction = predictions[0];
  const extraMetrics = estimateAdditionalMetrics(profile.ece, profile.acc, prediction.prob, compositeSeed);

  return {
    modality: payload.modality,
    modalityLabel: getModalityData(payload.modality).label,
    model: payload.model,
    mode: payload.mode,
    scenario: payload.scenario,
    prediction,
    predictions,
    metrics: {
      ece: round(profile.ece, 2),
      ace: extraMetrics.ace,
      mce: extraMetrics.mce,
      gap: extraMetrics.gap,
    },
    reference: {
      acc: round(profile.acc, 2),
      ece: round(profile.ece, 2),
    },
    seed: compositeSeed,
  };
}

async function runApiInference(payload) {
  if (!CONFIG.apiEndpoint || !payload.source || payload.source.kind !== "file") {
    return runDemoInference(payload);
  }

  const body = new FormData();
  body.append("image", payload.source.file);
  body.append("modality", payload.modality);
  body.append("model", payload.model.id);
  body.append("calibration_mode", payload.mode);
  body.append("scenario", payload.scenario);
  body.append("threshold", String(state.threshold));

  const response = await fetch(CONFIG.apiEndpoint, {
    method: "POST",
    body,
  });

  if (!response.ok) {
    throw new Error(`API request failed with status ${response.status}`);
  }

  const data = await response.json();
  const fallback = payload.model.profiles[payload.mode][payload.scenario];
  const extra = estimateAdditionalMetrics(
    data.metrics?.ece ?? fallback.ece,
    data.metrics?.accuracy ?? fallback.acc,
    data.prediction?.prob ?? 0.72,
    hashString(`${payload.model.id}|${payload.mode}|${payload.scenario}|api`),
  );

  return {
    modality: payload.modality,
    modalityLabel: getModalityData(payload.modality).label,
    model: payload.model,
    mode: payload.mode,
    scenario: payload.scenario,
    prediction: data.prediction,
    predictions: data.predictions,
    metrics: {
      ece: round(data.metrics?.ece ?? fallback.ece, 2),
      ace: round(data.metrics?.ace ?? extra.ace, 2),
      mce: round(data.metrics?.mce ?? extra.mce, 2),
      gap: round(extra.gap, 2),
    },
    reference: {
      acc: round(data.metrics?.accuracy ?? fallback.acc, 2),
      ece: round(data.metrics?.ece ?? fallback.ece, 2),
    },
    seed: hashString(`${payload.model.id}|${payload.mode}|${payload.scenario}|api`),
  };
}

async function runCurrentInference(options = {}) {
  if (!state.source) {
    updateResultsStatus("Image required", "warning");
    updateControlStatus("Waiting for image", "warning");
    return;
  }

  const token = ++state.requestToken;
  const model = getModelData(state.modality, state.modelId);
  const showBusy = !options.silent;

  if (showBusy) {
    dom.runButton.disabled = true;
    dom.runButton.textContent = "Updating output...";
    updateControlStatus("Running", "success");
    updateResultsStatus("Processing", "success");
  }

  const payload = {
    modality: state.modality,
    model,
    mode: state.calibrationMode,
    scenario: state.scenario,
    source: state.source,
  };

  try {
    if (showBusy) {
      await new Promise((resolve) => setTimeout(resolve, 260));
    }

    let result;
    try {
      result = await runApiInference(payload);
    } catch (error) {
      console.warn("Falling back to local demo inference", error);
      result = await runDemoInference(payload);
    }

    if (token !== state.requestToken) return;

    renderResult(result);
    updateControlStatus(`${model.name} | ${getCalibrationLabel(state.calibrationMode)}`);
  } catch (error) {
    console.error(error);
    updateResultsStatus("Could not update", "danger");
    updateControlStatus("Check configuration", "danger");
  } finally {
    if (showBusy) {
      dom.runButton.disabled = false;
      dom.runButton.textContent = "Update demo output";
    }
  }
}

function scheduleLiveRefresh(delay = 180) {
  if (!state.source) return;
  clearTimeout(state.refreshTimer);
  state.refreshTimer = setTimeout(() => {
    runCurrentInference({ silent: true });
  }, delay);
}

function handleFileSelection(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    dom.previewDetail.textContent = "Please select a valid image file.";
    updateControlStatus("Image type required", "warning");
    return;
  }
  setPreview({ kind: "file", file });
  updateControlStatus("Image loaded");
  scheduleLiveRefresh(160);
}

function handleSampleSelection(modality, scrollToDemo = false) {
  state.modality = modality;
  dom.modalitySelect.value = modality;
  populateModelOptions(modality);
  renderModelSummary();
  updateHeroStatus();
  updateFocusCards();

  const dataUrl = buildSampleSvg(modality);
  setPreview({
    kind: "sample",
    modality,
    name: getModalityData(modality).sampleName,
    dataUrl,
  });

  updateControlStatus("Sample loaded");
  scheduleLiveRefresh(100);

  if (scrollToDemo) {
    document.getElementById("demo").scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function handleModalityChange(modality) {
  state.modality = modality;
  populateModelOptions(modality);
  renderModelSummary();
  updateHeroStatus();
  updateFocusCards();

  if (!state.source || state.source.kind === "sample") {
    const dataUrl = buildSampleSvg(modality);
    setPreview({
      kind: "sample",
      modality,
      name: getModalityData(modality).sampleName,
      dataUrl,
    });
  }

  scheduleLiveRefresh(100);
}

function setupRevealAnimations() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.16 },
  );

  document.querySelectorAll(".reveal").forEach((element) => observer.observe(element));
}

function initialize() {
  populateModelOptions(state.modality);
  syncSegmentButtons(dom.calibrationMode, "mode", state.calibrationMode);
  syncSegmentButtons(dom.scenarioMode, "scenario", state.scenario);
  updateThresholdUi();
  updateHeroStatus();
  updateFocusCards();
  renderModelSummary();
  setupRevealAnimations();

  dom.focusCards.forEach((card) => {
    card.addEventListener("click", () => {
      handleSampleSelection(card.dataset.focusTarget, true);
    });
  });

  dom.modalitySelect.addEventListener("change", (event) => {
    handleModalityChange(event.target.value);
  });

  dom.modelSelect.addEventListener("change", (event) => {
    state.modelId = event.target.value;
    renderModelSummary();
    scheduleLiveRefresh(100);
  });

  dom.calibrationMode.addEventListener("click", (event) => {
    const button = event.target.closest(".segment-button");
    if (!button) return;
    state.calibrationMode = button.dataset.mode;
    syncSegmentButtons(dom.calibrationMode, "mode", state.calibrationMode);
    renderModelSummary();
    updateHeroStatus();
    scheduleLiveRefresh(100);
  });

  dom.scenarioMode.addEventListener("click", (event) => {
    const button = event.target.closest(".segment-button");
    if (!button) return;
    state.scenario = button.dataset.scenario;
    syncSegmentButtons(dom.scenarioMode, "scenario", state.scenario);
    renderModelSummary();
    scheduleLiveRefresh(100);
  });

  dom.thresholdSlider.addEventListener("input", (event) => {
    state.threshold = Number(event.target.value);
    updateThresholdUi();
    if (state.lastResult) {
      renderResult(state.lastResult);
    }
  });

  dom.browseButton.addEventListener("click", (event) => {
    event.stopPropagation();
    dom.imageInput.click();
  });

  dom.uploadZone.addEventListener("click", () => dom.imageInput.click());
  dom.uploadZone.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      dom.imageInput.click();
    }
  });

  dom.imageInput.addEventListener("change", (event) => {
    const [file] = event.target.files || [];
    handleFileSelection(file);
  });

  ["dragenter", "dragover"].forEach((type) => {
    dom.uploadZone.addEventListener(type, (event) => {
      event.preventDefault();
      dom.uploadZone.classList.add("is-dragover");
    });
  });

  ["dragleave", "dragend", "drop"].forEach((type) => {
    dom.uploadZone.addEventListener(type, (event) => {
      event.preventDefault();
      dom.uploadZone.classList.remove("is-dragover");
    });
  });

  dom.uploadZone.addEventListener("drop", (event) => {
    const [file] = event.dataTransfer?.files || [];
    handleFileSelection(file);
  });

  dom.sampleButtons.forEach((button) => {
    button.addEventListener("click", () => {
      handleSampleSelection(button.dataset.sample);
    });
  });

  dom.demoForm.addEventListener("submit", (event) => {
    event.preventDefault();
    runCurrentInference();
  });

  handleSampleSelection(state.modality);
}

initialize();

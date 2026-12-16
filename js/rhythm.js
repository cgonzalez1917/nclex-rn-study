(function (root) {
  "use strict";
  const Harbor = (root.Harbor = root.Harbor || {});

  // 25 mm/s: one small square (1 mm) is 0.04 s and 4 px. One large square is 0.20 s.
  // 10 mm/mV: 1 mV is 40 px. Intervals are onset to onset so a counted square matches the pattern.
  const PX_PER_SEC = 100;
  const PX_PER_MV = 40;
  const SMALL = 4;
  const LARGE = 20;
  const ECG_SECONDS = 6;
  const ECG_LEFT = 8;
  const ECG_BASELINE = 128;
  const ECG_WIDTH = ECG_LEFT + ECG_SECONDS * PX_PER_SEC + 8;
  const ECG_HEIGHT = 220;

  const CAPTION = "Illustrative drawing for study. It is not a real electrocardiogram and not for diagnosis.";
  const ECG_EXHIBIT_CAPTION = "Study drawing on a 25 mm/s grid. One small square is 0.04 seconds wide, and one large square is 0.20 seconds. The block at the left marks 1 millivolt. Not a diagnostic tracing.";
  const FHR_CAPTION = "Study drawing. The upper line is heart rate and the lower line is contractions. Side numbers are beats per minute. Not a diagnostic tracing.";
  const ECG_ALT = "Cardiac monitor drawing on graph paper. Small squares mark time. This label does not name the rhythm.";
  const FHR_ALT = "Fetal monitor drawing with a heart-rate line above a contraction line. This label does not name the pattern.";

  const PATTERNS = {
    "normal-sinus": { label: "Normal sinus rhythm", rate: 75, min: 60, max: 100, regular: true, p: "upright", pr: 0.16, qrs: 0.08 },
    "sinus-bradycardia": { label: "Sinus bradycardia", rate: 48, min: 32, max: 59, regular: true, p: "upright", pr: 0.16, qrs: 0.08 },
    "sinus-tachycardia": { label: "Sinus tachycardia", rate: 120, min: 101, max: 150, regular: true, p: "upright", pr: 0.16, qrs: 0.08 },
    "atrial-fibrillation": { label: "Atrial fibrillation", rate: 108, min: 48, max: 180, regular: false, p: "fibrillatory", pr: 0, qrs: 0.08 },
    "atrial-flutter": { label: "Atrial flutter", rate: 150, min: 60, max: 160, regular: true, p: "flutter", pr: 0, qrs: 0.08 },
    "svt": { label: "Supraventricular tachycardia", rate: 186, min: 150, max: 220, regular: true, p: "buried", pr: 0, qrs: 0.08 },
    "ventricular-tachycardia": { label: "Ventricular tachycardia", rate: 168, min: 120, max: 220, regular: true, p: "none", pr: 0, qrs: 0.16 },
    "ventricular-fibrillation": { label: "Ventricular fibrillation", rate: 0, min: 0, max: 0, regular: false, p: "none", pr: 0, qrs: 0 },
    "asystole": { label: "Asystole", rate: 0, min: 0, max: 0, regular: true, p: "none", pr: 0, qrs: 0 },
    "first-degree-av-block": { label: "First-degree AV block", rate: 60, min: 45, max: 100, regular: true, p: "upright", pr: 0.28, qrs: 0.08 },
    "second-degree-type-i": { label: "Second-degree AV block type I", rate: 55, min: 30, max: 90, regular: false, p: "upright", pr: 0.16, qrs: 0.08 },
    "second-degree-type-ii": { label: "Second-degree AV block type II", rate: 52, min: 30, max: 90, regular: false, p: "upright", pr: 0.16, qrs: 0.12 },
    "third-degree": { label: "Third-degree AV block", rate: 38, min: 20, max: 60, regular: true, p: "upright", pr: 0, qrs: 0.16 },
    "pvcs": { label: "Sinus rhythm with premature ventricular complexes", rate: 75, min: 60, max: 100, regular: true, p: "upright", pr: 0.16, qrs: 0.08 }
  };

  const FHR_PATTERNS = {
    "category-i": { baseline: 140, variability: "moderate", accel: 1.15, decel: "none" },
    "early-decelerations": { baseline: 140, variability: "moderate", accel: null, decel: "early" },
    "late-decelerations": { baseline: 145, variability: "moderate", accel: null, decel: "late" },
    "variable-decelerations": { baseline: 140, variability: "moderate", accel: null, decel: "variable" },
    "prolonged-deceleration": { baseline: 150, variability: "moderate", accel: null, decel: "prolonged" },
    "minimal-variability": { baseline: 145, variability: "minimal", accel: null, decel: "none" },
    "marked-variability": { baseline: 145, variability: "marked", accel: null, decel: "none" },
    "absent-variability": { baseline: 140, variability: "absent", accel: null, decel: "none" },
    "bradycardia": { baseline: 100, variability: "moderate", accel: null, decel: "none" },
    "category-iii": { baseline: 145, variability: "absent", accel: null, decel: "late" }
  };

  function resolve(rhythm) {
    if (!rhythm || !PATTERNS[rhythm.pattern]) return null;
    const base = PATTERNS[rhythm.pattern];
    const spec = {
      pattern: rhythm.pattern,
      label: base.label,
      rate: base.rate,
      regular: base.regular,
      p: base.p,
      pr: base.pr,
      qrs: base.qrs,
      caption: CAPTION
    };
    if (rhythm.rate != null && rhythm.rate !== "") {
      const rate = Number(rhythm.rate);
      if (!Number.isFinite(rate)) return null;
      if (base.min === 0 && base.max === 0) spec.rate = 0;
      else if (rate < base.min || rate > base.max) return null;
      else spec.rate = rate;
    }
    return spec;
  }

  function calWave() {
    return { type: "cal", onset: 0.04, dur: 0.2, amp: 1 };
  }

  function addSinus(waves, onset, pr, qrsDur, withP) {
    if (withP) waves.push({ type: "p", onset: onset - pr, dur: 0.08, amp: 0.18 });
    waves.push({ type: "qrs", onset: onset, dur: qrsDur, amp: qrsDur > 0.12 ? 1.25 : 1.1 });
    waves.push({ type: "t", onset: onset + qrsDur + 0.06, dur: qrsDur > 0.12 ? 0.2 : 0.16, amp: qrsDur > 0.12 ? -0.35 : 0.3 });
  }

  function buildWaves(spec) {
    const waves = [calWave()];
    const seconds = ECG_SECONDS;
    if (spec.pattern === "asystole") {
      waves.push({ type: "flat", onset: 0, dur: seconds });
      return waves;
    }
    if (spec.pattern === "ventricular-fibrillation") {
      waves.push({ type: "vf", onset: 0.32, dur: seconds });
      return waves;
    }
    if (spec.pattern === "atrial-flutter") {
      waves.push({ type: "flutter", onset: 0.3, period: 0.2, amp: 0.16 });
      const rr = 0.4;
      for (let t = 0.62; t < seconds - 0.2; t += rr) addSinus(waves, t, 0, 0.08, false);
      return waves;
    }
    if (spec.pattern === "atrial-fibrillation") {
      waves.push({ type: "fib", onset: 0.3 });
      const gaps = [0.42, 0.78, 0.5, 0.92, 0.46, 0.7, 0.55];
      let t = 0.58;
      let i = 0;
      while (t < seconds - 0.25) {
        addSinus(waves, t, 0, 0.08, false);
        t += gaps[i % gaps.length];
        i += 1;
      }
      return waves;
    }
    if (spec.pattern === "svt") {
      const rr = 60 / spec.rate;
      for (let t = 0.48; t < seconds - 0.16; t += rr) addSinus(waves, t, 0, 0.08, false);
      return waves;
    }
    if (spec.pattern === "ventricular-tachycardia") {
      const rr = 60 / spec.rate;
      for (let t = 0.48; t < seconds - 0.2; t += rr) addSinus(waves, t, 0, 0.16, false);
      return waves;
    }
    if (spec.pattern === "second-degree-type-i") {
      const cycle = 0.84;
      const prs = [0.16, 0.24, 0.32, null];
      let p = 0.5;
      let i = 0;
      while (p < seconds - 0.12) {
        const pr = prs[i % prs.length];
        waves.push({ type: "p", onset: p, dur: 0.08, amp: 0.18 });
        if (pr != null && p + pr < seconds - 0.28) addSinus(waves, p + pr, pr, 0.08, false);
        p += cycle;
        i += 1;
      }
      return waves;
    }
    if (spec.pattern === "second-degree-type-ii") {
      const cycle = 0.68;
      let p = 0.48;
      let i = 0;
      while (p < seconds - 0.12) {
        waves.push({ type: "p", onset: p, dur: 0.08, amp: 0.18 });
        if (i % 3 !== 2 && p + 0.16 < seconds - 0.28) addSinus(waves, p + 0.16, 0.16, 0.12, false);
        p += cycle;
        i += 1;
      }
      return waves;
    }
    if (spec.pattern === "third-degree") {
      for (let p = 0.42; p < seconds - 0.1; p += 0.64) {
        waves.push({ type: "p", onset: p, dur: 0.08, amp: 0.16 });
      }
      for (let q = 0.95; q < seconds - 0.3; q += 1.6) addSinus(waves, q, 0, 0.16, false);
      return waves;
    }
    const rr = 60 / spec.rate;
    const pr = spec.pr;
    const times = [];
    for (let t = 0.7; t < seconds - 0.3; t += rr) times.push(t);
    if (spec.pattern === "pvcs") {
      [2, 5].forEach(function (index) {
        if (!times[index]) return;
        const early = times[index] - rr * 0.32;
        addSinus(waves, early, 0, 0.16, false);
        times[index] = null;
      });
    }
    times.forEach(function (t) {
      if (t == null) return;
      addSinus(waves, t, pr, spec.qrs, spec.p === "upright");
    });
    return waves;
  }

  function waveVoltage(wave, t) {
    if (wave.type === "cal") {
      if (t < wave.onset || t > wave.onset + wave.dur) return 0;
      const edge = 0.008;
      if (t < wave.onset + edge) return wave.amp * ((t - wave.onset) / edge);
      if (t > wave.onset + wave.dur - edge) return wave.amp * ((wave.onset + wave.dur - t) / edge);
      return wave.amp;
    }
    if (wave.type === "p" || wave.type === "t") {
      if (t < wave.onset || t > wave.onset + wave.dur) return 0;
      const x = (t - wave.onset) / wave.dur;
      return wave.amp * Math.sin(Math.PI * x);
    }
    if (wave.type === "qrs") {
      const u = t - wave.onset;
      if (u < 0 || u > wave.dur) return 0;
      const x = u / wave.dur;
      const amp = wave.amp || 1.1;
      if (x < 0.18) return -0.18 * (x / 0.18);
      if (x < 0.48) return -0.18 + (amp + 0.18) * ((x - 0.18) / 0.3);
      if (x < 0.72) return amp - (amp + 0.28) * ((x - 0.48) / 0.24);
      return -0.28 * (1 - (x - 0.72) / 0.28);
    }
    if (wave.type === "flutter") {
      const phase = ((t - wave.onset) / wave.period) % 1;
      const p = phase < 0 ? phase + 1 : phase;
      return wave.amp * (p < 0.72 ? -0.4 + (p / 0.72) * 1.4 : 1 - ((p - 0.72) / 0.28));
    }
    if (wave.type === "fib") {
      return 0.05 * Math.sin(t * 68) + 0.03 * Math.sin(t * 43 + 0.7);
    }
    if (wave.type === "vf") {
      if (t < wave.onset) return 0;
      return (0.72 * Math.sin(t * 31) + 0.4 * Math.sin(t * 53 + 1.1) + 0.22 * Math.sin(t * 17)) *
        (0.5 + 0.5 * Math.sin(t * 3.2));
    }
    if (wave.type === "flat") return 0.012 * Math.sin(t * 5.5);
    return 0;
  }

  function voltageAt(waves, t) {
    let qrs = false;
    waves.forEach(function (wave) {
      if (wave.type === "qrs" && t >= wave.onset && t <= wave.onset + wave.dur) qrs = true;
    });
    let v = 0;
    waves.forEach(function (wave) {
      if (qrs && (wave.type === "flutter" || wave.type === "fib" || wave.type === "flat")) return;
      v += waveVoltage(wave, t);
    });
    return v;
  }

  function traceEcg(spec) {
    const waves = buildWaves(spec);
    const pts = [];
    const step = 0.004;
    for (let t = 0; t <= ECG_SECONDS; t += step) {
      const x = ECG_LEFT + t * PX_PER_SEC;
      const y = ECG_BASELINE - voltageAt(waves, t) * PX_PER_MV;
      pts.push(x.toFixed(1) + "," + y.toFixed(1));
    }
    const points = pts.join(" ");
    return {
      kind: "ecg",
      pattern: spec.pattern,
      label: spec.label,
      rate: spec.rate,
      caption: spec.caption,
      alt: ECG_ALT,
      width: ECG_WIDTH,
      height: ECG_HEIGHT,
      small: SMALL,
      large: LARGE,
      grid: "ecg",
      points: points,
      channels: [{ points: points, stroke: "#0e5966", width: 1.8 }],
      labels: []
    };
  }

  function fetalVariability(minute, kind) {
    if (kind === "absent") return 0;
    const amp = kind === "minimal" ? 1.2 : kind === "marked" ? 16 : 6;
    return amp * Math.sin(minute * 21) + amp * 0.45 * Math.sin(minute * 9 + 1.1);
  }

  function contractionHeight(minute, peaks) {
    let v = 0;
    peaks.forEach(function (peak) {
      const d = minute - peak;
      if (d < -0.55 || d > 0.55) return;
      v = Math.max(v, Math.cos((d / 0.55) * (Math.PI / 2)));
    });
    return v;
  }

  function decelDepth(minute, spec, peaks) {
    if (spec.decel === "early") {
      let depth = 0;
      peaks.forEach(function (peak) {
        const d = minute - peak;
        if (d < -0.55 || d > 0.55) return;
        depth = Math.max(depth, 28 * Math.cos((d / 0.55) * (Math.PI / 2)));
      });
      return depth;
    }
    if (spec.decel === "late") {
      let depth = 0;
      peaks.forEach(function (peak) {
        const d = minute - (peak + 0.5);
        if (d < -0.55 || d > 0.55) return;
        depth = Math.max(depth, 30 * Math.cos((d / 0.55) * (Math.PI / 2)));
      });
      return depth;
    }
    if (spec.decel === "variable") {
      let depth = 0;
      [0.55, 2.35].forEach(function (center) {
        const d = minute - center;
        if (Math.abs(d) > 0.35) return;
        const x = d / 0.35;
        depth = Math.max(depth, 42 * Math.pow(Math.cos(x * Math.PI / 2), 0.4));
      });
      return depth;
    }
    if (spec.decel === "prolonged") {
      const start = 1.05;
      const end = 3.25;
      if (minute < start || minute > end) return 0;
      const shoulder = 0.18;
      let gate = 1;
      if (minute < start + shoulder) gate = (minute - start) / shoulder;
      else if (minute > end - shoulder) gate = (end - minute) / shoulder;
      return 40 * gate;
    }
    return 0;
  }

  function acceleration(minute, center) {
    if (center == null) return 0;
    const d = Math.abs(minute - center);
    if (d > 0.25) return 0;
    return 20 * Math.cos((d / 0.25) * (Math.PI / 2));
  }

  function traceFhr(pattern) {
    const spec = FHR_PATTERNS[pattern];
    if (!spec) return null;
    const minutes = 4;
    const left = 46;
    const width = 760;
    const height = 340;
    const plotW = width - left - 12;
    const fhrTop = 18;
    const fhrH = 176;
    const bpmMin = 50;
    const bpmMax = 210;
    const ucTop = 230;
    const ucH = 78;
    const peaks = [0.85, 2.85];
    function bpmAt(minute) {
      return spec.baseline +
        fetalVariability(minute, spec.variability) +
        acceleration(minute, spec.accel) -
        decelDepth(minute, spec, peaks);
    }
    function xAt(minute) { return left + (minute / minutes) * plotW; }
    function yBpm(bpm) { return fhrTop + ((bpmMax - bpm) / (bpmMax - bpmMin)) * fhrH; }
    const fhr = [];
    const uc = [];
    const step = 0.008;
    for (let m = 0; m <= minutes; m += step) {
      fhr.push(xAt(m).toFixed(1) + "," + yBpm(bpmAt(m)).toFixed(1));
      const hill = contractionHeight(m, peaks);
      uc.push(xAt(m).toFixed(1) + "," + (ucTop + ucH - 8 - hill * (ucH - 18)).toFixed(1));
    }
    const labels = [
      { x: 8, y: yBpm(180) + 4, text: "180" },
      { x: 8, y: yBpm(160) + 4, text: "160" },
      { x: 8, y: yBpm(110) + 4, text: "110" },
      { x: 8, y: yBpm(80) + 4, text: "80" },
      { x: left, y: height - 8, text: "0 min" },
      { x: xAt(2) - 16, y: height - 8, text: "2 min" },
      { x: xAt(4) - 28, y: height - 8, text: "4 min" },
      { x: left, y: ucTop - 4, text: "UC" }
    ];
    const guides = [
      { y: yBpm(160) },
      { y: yBpm(110) }
    ];
    return {
      kind: "fhr",
      pattern: pattern,
      caption: FHR_CAPTION,
      alt: FHR_ALT,
      width: width,
      height: height,
      grid: "fhr",
      fhrTop: fhrTop,
      fhrH: fhrH,
      ucTop: ucTop,
      ucH: ucH,
      left: left,
      plotW: plotW,
      minutes: minutes,
      channels: [
        { points: fhr.join(" "), stroke: "#0e5966", width: 1.8 },
        { points: uc.join(" "), stroke: "#1d4e89", width: 1.8 }
      ],
      labels: labels,
      guides: guides
    };
  }

  function rhythmTrace(rhythm) {
    const spec = resolve(rhythm);
    if (!spec) return null;
    return traceEcg(spec);
  }

  function stripTrace(strip) {
    if (!strip || (strip.kind !== "ecg" && strip.kind !== "fhr") || !strip.pattern) return null;
    if (strip.kind === "ecg") {
      const drawn = rhythmTrace({ pattern: strip.pattern, rate: strip.rate });
      if (!drawn) return null;
      drawn.caption = ECG_EXHIBIT_CAPTION;
      drawn.alt = ECG_ALT;
      return drawn;
    }
    return traceFhr(strip.pattern);
  }

  Harbor.RHYTHM_PATTERNS = PATTERNS;
  Harbor.FHR_PATTERNS = FHR_PATTERNS;
  Harbor.RHYTHM_CAPTION = CAPTION;
  Harbor.rhythmTrace = rhythmTrace;
  Harbor.stripTrace = stripTrace;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      PATTERNS: PATTERNS,
      FHR_PATTERNS: FHR_PATTERNS,
      CAPTION: CAPTION,
      rhythmTrace: rhythmTrace,
      stripTrace: stripTrace
    };
  }
})(typeof window !== "undefined" ? window : globalThis);

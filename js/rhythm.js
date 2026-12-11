(function (root) {
  "use strict";
  const Harbor = (root.Harbor = root.Harbor || {});

  // Schematic strips for study. Intervals are simplified so the pattern is recognizable.
  // They are not calibrated tracings and must not be used to make a clinical decision.
  const PATTERNS = {
    "normal-sinus": { label: "Normal sinus rhythm", rate: 74, min: 60, max: 100, regular: true, p: "upright", pr: 0.16, qrs: 0.08 },
    "sinus-bradycardia": { label: "Sinus bradycardia", rate: 46, min: 32, max: 59, regular: true, p: "upright", pr: 0.16, qrs: 0.08 },
    "sinus-tachycardia": { label: "Sinus tachycardia", rate: 118, min: 101, max: 150, regular: true, p: "upright", pr: 0.14, qrs: 0.08 },
    "atrial-fibrillation": { label: "Atrial fibrillation", rate: 108, min: 48, max: 180, regular: false, p: "fibrillatory", pr: 0, qrs: 0.08 },
    "atrial-flutter": { label: "Atrial flutter", rate: 150, min: 60, max: 160, regular: true, p: "flutter", pr: 0, qrs: 0.08 },
    "svt": { label: "Supraventricular tachycardia", rate: 186, min: 150, max: 220, regular: true, p: "buried", pr: 0, qrs: 0.08 },
    "ventricular-tachycardia": { label: "Ventricular tachycardia", rate: 168, min: 120, max: 220, regular: true, p: "none", pr: 0, qrs: 0.16 },
    "ventricular-fibrillation": { label: "Ventricular fibrillation", rate: 0, min: 0, max: 0, regular: false, p: "none", pr: 0, qrs: 0 },
    "asystole": { label: "Asystole", rate: 0, min: 0, max: 0, regular: true, p: "none", pr: 0, qrs: 0 },
    "first-degree-av-block": { label: "First-degree AV block", rate: 68, min: 45, max: 100, regular: true, p: "upright", pr: 0.28, qrs: 0.08 },
    "pvcs": { label: "Sinus rhythm with premature ventricular complexes", rate: 76, min: 60, max: 100, regular: true, p: "upright", pr: 0.16, qrs: 0.08 }
  };

  const CAPTION = "Illustrative drawing for study. It is not a real electrocardiogram and not for diagnosis.";

  function gauss(t, center, width, amp) {
    const z = (t - center) / width;
    return amp * Math.exp(-(z * z));
  }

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
      if (base.min === 0 && base.max === 0) {
        spec.rate = 0;
      } else if (rate < base.min || rate > base.max) {
        return null;
      } else {
        spec.rate = rate;
      }
    }
    return spec;
  }

  function beatTimes(spec, seconds) {
    if (spec.pattern === "ventricular-fibrillation" || spec.pattern === "asystole") return [];
    if (spec.pattern === "atrial-fibrillation") {
      const mean = 60 / spec.rate;
      const jitter = [0.68, 1.18, 0.62, 1.32, 0.84, 1.08, 0.74, 1.24, 0.9, 1.14];
      const times = [];
      let t = 0.18;
      let i = 0;
      while (t < seconds - 0.08) {
        times.push({ t: t, kind: "narrow" });
        t += mean * jitter[i % jitter.length];
        i += 1;
      }
      return times;
    }
    const rr = 60 / spec.rate;
    const times = [];
    for (let t = 0.28; t < seconds - 0.12; t += rr) times.push({ t: t, kind: "narrow" });
    if (spec.pattern === "pvcs" && times.length > 4) {
      [2, 5].forEach(function (index) {
        if (!times[index]) return;
        times[index].t -= rr * 0.28;
        times[index].kind = "pvc";
        if (times[index + 1]) times[index + 1].t += rr * 0.22;
      });
    }
    if (spec.pattern === "ventricular-tachycardia") {
      times.forEach(function (beat) { beat.kind = "wide"; });
    }
    return times;
  }

  function flutterWave(t) {
    const phase = (t * 5) % 1;
    if (phase < 0.72) return -0.06 + (phase / 0.72) * 0.26;
    return 0.2 - ((phase - 0.72) / 0.28) * 0.26;
  }

  function voltage(spec, beats, t) {
    if (spec.pattern === "asystole") return 0.012 * Math.sin(t * 5.5);
    if (spec.pattern === "ventricular-fibrillation") {
      return (0.62 * Math.sin(t * 31) + 0.38 * Math.sin(t * 53 + 1.1) + 0.22 * Math.sin(t * 17.5)) *
        (0.55 + 0.45 * Math.sin(t * 3.2));
    }
    let v = 0;
    if (spec.p === "fibrillatory") v += 0.05 * Math.sin(t * 68) + 0.03 * Math.sin(t * 43 + 0.6);
    if (spec.p === "flutter") v += flutterWave(t);
    beats.forEach(function (beat) {
      const u = t - beat.t;
      if (u < -0.45 || u > 0.55) return;
      if (spec.p === "upright" && beat.kind !== "pvc") {
        v += gauss(u, -(spec.pr - 0.04), 0.022, 0.16);
      }
      if (beat.kind === "pvc") {
        v += gauss(u, -0.02, 0.018, 0.35);
        v += gauss(u, 0.03, 0.028, -1.35);
        v += gauss(u, 0.1, 0.03, 0.45);
        return;
      }
      if (beat.kind === "wide") {
        v += gauss(u, -0.02, 0.02, -0.35);
        v += gauss(u, 0.02, 0.03, 1.15);
        v += gauss(u, 0.07, 0.025, 0.55);
        v += gauss(u, 0.12, 0.03, -0.7);
        v += gauss(u, 0.28, 0.05, -0.35);
        return;
      }
      v += gauss(u, -0.018, 0.008, -0.18);
      v += gauss(u, 0.004, 0.011, 1.28);
      v += gauss(u, 0.03, 0.01, -0.32);
      v += gauss(u, 0.22, 0.045, spec.pattern === "svt" ? 0.16 : 0.3);
    });
    return v;
  }

  function trace(spec) {
    const seconds = 6;
    const pxPerSec = 100;
    const pxPerMv = 42;
    const left = 16;
    const baseline = 96;
    const width = 632;
    const height = 168;
    const beats = beatTimes(spec, seconds);
    const pts = [];
    const step = 0.004;
    for (let t = 0; t <= seconds; t += step) {
      const x = left + t * pxPerSec;
      const y = baseline - voltage(spec, beats, t) * pxPerMv;
      pts.push(x.toFixed(1) + "," + y.toFixed(1));
    }
    return {
      pattern: spec.pattern,
      label: spec.label,
      rate: spec.rate,
      caption: spec.caption,
      width: width,
      height: height,
      small: 4,
      large: 20,
      points: pts.join(" ")
    };
  }

  function describe(rhythm) {
    const spec = resolve(rhythm);
    if (!spec) return null;
    return trace(spec);
  }

  Harbor.RHYTHM_PATTERNS = PATTERNS;
  Harbor.RHYTHM_CAPTION = CAPTION;
  Harbor.rhythmTrace = describe;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { PATTERNS: PATTERNS, CAPTION: CAPTION, rhythmTrace: describe };
  }
})(typeof window !== "undefined" ? window : globalThis);

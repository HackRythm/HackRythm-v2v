import { useState, useMemo } from "react";

const SYMPTOMS = [
  { key: "dysmenorrhea", label: "Dysmenorrhea", hint: "Cyclic pelvic pain that starts before or with menstrual bleeding", weight: 2 },
  { key: "dyspareunia", label: "Dyspareunia", hint: "Pain during or after intercourse, especially deep pain", weight: 2 },
  { key: "cyclicBowel", label: "Cyclic bowel symptoms", hint: "Bloating, painful bowel movements that intensify around your period", weight: 1 },
  { key: "cyclicBladder", label: "Cyclic bladder symptoms", hint: "Urinary urgency or pain that intensifies around your period", weight: 1 },
  { key: "chronicPelvicPain", label: "Chronic non-cyclic pelvic pain", hint: "Pain present most days, not tied to the cycle", weight: 1 },
  { key: "infertility", label: "Difficulty conceiving", hint: "12+ months of unprotected attempts without pregnancy", weight: 1 },
  { key: "feverOrDischarge", label: "Fever or unusual discharge", hint: "Suggests an infectious process rather than endometriosis", weight: -2 },
  { key: "bowelHabitChange", label: "Bowel habit changes without pelvic pain link", hint: "Symptoms track with food/stress more than the menstrual cycle", weight: -1 },
];

function interpret(score, checked) {
  if (checked.feverOrDischarge) {
    return {
      level: "differential",
      title: "Consider an infectious differential",
      body:
        "Fever or unusual discharge alongside pelvic symptoms points toward pelvic inflammatory disease (PID) rather than endometriosis. This pattern warrants prompt clinical evaluation, ideally within days, since PID is time-sensitive to treat.",
    };
  }
  if (score >= 4) {
    return {
      level: "high",
      title: "Pattern consistent with an endometriosis workup",
      body:
        "The combination of cyclic pain tied to menstruation, especially alongside deep dyspareunia, is the classic endometriosis pattern. A gynecologist can discuss imaging (transvaginal ultrasound) and, if needed, laparoscopic evaluation.",
    };
  }
  if (score >= 2) {
    return {
      level: "moderate",
      title: "Worth a clinical conversation",
      body:
        "Some cyclic features are present. It's reasonable to track symptoms across 2–3 cycles and bring the pattern to a clinician, who can help distinguish endometriosis from IBS or other causes of cyclic pelvic discomfort.",
    };
  }
  return {
    level: "low",
    title: "Limited cyclic pattern so far",
    body:
      "Few of the classic cyclic markers are checked. If bowel symptoms dominate and shift with diet or stress rather than the menstrual cycle, irritable bowel syndrome (IBS) is a common differential worth discussing with a clinician.",
  };
}

const LEVEL_STYLE = {
  high: "bg-alert/10 border-alert/40",
  differential: "bg-alert/10 border-alert/40",
  moderate: "bg-caution/10 border-caution/40",
  low: "bg-calm/10 border-calm/40",
};

export default function EndoLens() {
  const [checked, setChecked] = useState({});

  const score = useMemo(
    () => SYMPTOMS.reduce((sum, s) => sum + (checked[s.key] ? s.weight : 0), 0),
    [checked]
  );
  const anyChecked = Object.values(checked).some(Boolean);
  const result = anyChecked ? interpret(score, checked) : null;

  function toggle(key) {
    setChecked((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <header>
        <h1 className="font-display text-2xl font-semibold text-ink">EndoLens Triage Tool</h1>
        <p className="text-sm text-muted mt-1">
          A structured symptom check to help frame a conversation with a clinician — not a diagnosis.
        </p>
      </header>

      <div className="bg-panel border border-hairline rounded-xl p-5 panel-texture space-y-1">
        {SYMPTOMS.map((s) => (
          <label
            key={s.key}
            className="flex items-start gap-3 py-3 border-b border-hairline last:border-b-0 cursor-pointer"
          >
            <input
              type="checkbox"
              checked={!!checked[s.key]}
              onChange={() => toggle(s.key)}
              className="mt-1 h-4 w-4 accent-pulse"
            />
            <span>
              <span className="block text-sm text-ink">{s.label}</span>
              <span className="block text-xs text-muted mt-0.5">{s.hint}</span>
            </span>
          </label>
        ))}
      </div>

      {result && (
        <div className={`border rounded-xl p-5 ${LEVEL_STYLE[result.level]}`}>
          <h2 className="font-display font-semibold text-ink mb-2">{result.title}</h2>
          <p className="text-sm text-ink/90 leading-relaxed">{result.body}</p>
        </div>
      )}

      <div className="text-xs text-muted border-t border-hairline pt-4">
        EndoLens is a screening aid, not a diagnostic tool. Endometriosis is confirmed clinically and, often,
        surgically — this checklist only helps organize what to bring to that appointment. Always seek same-day
        care for fever with pelvic pain, heavy bleeding, or sudden severe pain.
      </div>
    </div>
  );
}

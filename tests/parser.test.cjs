const { test } = require("node:test");
const assert = require("node:assert/strict");
const Report = require("../parser.js");
const fs = require("node:fs");
const vm = require("node:vm");
const examples = vm.runInNewContext(
  fs.readFileSync(require.resolve("../examples.js"), "utf8") + "\nexamples;",
);

test("extracts all sections, speaker order, and numbered corrections", () => {
  const r = Report.parse(examples[0]);
  assert.equal(r.name, "Un fin de semana en Madrid");
  assert.equal(r.level, "B1");
  assert.equal(r.date, "2026-12-28");
  assert.equal(r.turns.length, 8);
  assert.equal(r.turns[0].mine, false);
  assert.equal(r.turns[1].mine, true);
  assert.equal(r.practice.length, 3);
  assert.ok(r.assessment.length);
  const linked = r.turns.flatMap((t) => t.parts).filter((p) => p.id);
  assert.deepEqual(
    linked.map((p) => p.id),
    r.items.map((i) => i.id),
  );
  assert.deepEqual(
    linked.map((p) => p.text),
    r.items.map((i) => i.original),
  );
  assert.deepEqual(
    linked.map((p) => p.type),
    [
      "error",
      "natural",
      "error",
      "regional",
      "natural",
      "error",
      "unclear",
      "natural",
    ],
  );
});
test("fenced, continued report, multiline turns, punctuation and escaped pipes", () => {
  const r = Report.parse(
    [
      "```markdown",
      "# Sesión de español: 28 de diciembre de 2026, Una cena, por fin",
      "## Resumen",
      "- **Nivel aproximado (MCER):** B2",
      "## Transcripción",
      "**Yo:** **una cosa** y **la cena**[12]…",
      "¡Vale!",
      "(continúa)",
      "```",
      "```md",
      "## Correcciones",
      "| **12** | la cena | ❓ Error de transcripción | ¿la cena? | Uno \\| dos |",
      "```",
    ].join("\r\n"),
  );
  assert.equal(r.level, "B2");
  assert.equal(r.name, "Una cena, por fin");
  assert.equal(r.items[0].why, "Uno | dos");
  assert.equal(r.items[0].type, "unclear");
  assert.equal(r.turns[0].parts[1].text, "la cena");
  assert.equal(r.turns[0].parts[2].text, "…\n¡Vale!");
});
test("non-reports are skipped and a missing table preserves the transcript", () => {
  assert.equal(Report.parse("## Transcripción\nNo hay conversación"), null);
  const report = Report.parse(
    "## Transcripción\n**Yo:** Hola.\n**Tutor:** ¡Buenas!",
  );
  assert.equal(report.items.length, 0);
  assert.equal(report.turns[1].text, "¡Buenas!");
});
test("dates stay in local calendar time", () => {
  assert.equal(Report.displayDate("2026-12-28"), "28 de diciembre de 2026");
  assert.equal(Report.displayDate("28/12/2026"), "28 de diciembre de 2026");
  assert.equal(Report.displayDate("lunes"), "lunes");
});

test("assessment groups follow report labels and include the summary level once", () => {
  const report = Report.parse(examples[0]);
  assert.deepEqual(
    report.assessment.map((g) => g.name),
    [
      "Nivel",
      "Lo que has hecho bien",
      "Patrones de error",
      "Naturalidad",
      "Progreso",
    ],
  );
  assert.equal(report.assessment[0].lines[0], "B1");
  assert.match(report.assessment[2].lines[0], /\[1\]/);
});
test("assessment headings keep their examples and override the summary level", () => {
  const report = Report.parse(`## Resumen
- Nivel aproximado (MCER): B1
## Transcripción
**Yo:** ¡Hola!
## Valoración general
### Nivel
B1 alto
### Lo que hiciste bien
- **Pasado:** Buen uso del indefinido.
- También usaste el perfecto.
## Para practicar
### Vocabulario
- **Zumo:** Tomé un zumo.`);
  assert.deepEqual(
    report.assessment.map((g) => g.name),
    ["Nivel", "Lo que hiciste bien"],
  );
  assert.equal(report.assessment[0].lines[0], "B1 alto");
  assert.equal(report.assessment[1].lines.length, 2);
  assert.equal(report.practice[0].name, "Vocabulario");
});
test("plain and bold labels retain nested notes and formatted text", () => {
  const report = Report.parse(`## Transcripción
**Yo:** Hola
## Valoración general
- **Lo que hiciste bien:** Usaste **bien el pasado**
  - Ejemplo: fui.
- **Errores**: Repasa [3].
- Naturalidad: Bien.`);
  assert.deepEqual(report.assessment, [
    {
      name: "Lo que hiciste bien",
      lines: ["Usaste **bien el pasado**", "  - Ejemplo: fui."],
    },
    { name: "Errores", lines: ["Repasa [3]."] },
    { name: "Naturalidad", lines: ["Bien."] },
  ]);
});

const germanExamples = vm.runInNewContext(
  fs.readFileSync(require.resolve("../examples.js"), "utf8") +
    "\ngermanExamples;",
);
test("identifies languages by report content and separates German translations", () => {
  const filename = "2026-12-28.md";
  assert.equal(Report.parse(examples[0], filename).language, "es");
  const r = Report.parse(germanExamples[0], filename);
  assert.equal(r.language, "de");
  assert.equal(r.level, "A1+");
  assert.equal(r.name, "Ein Wochenende in Berlin");
  assert.equal(Report.displayDate(r.date, r.language), "28 December 2026");
  assert.equal(
    r.turns[0].text,
    "Hallo! Wie war dein Wochenende? Warst du in Berlin?",
  );
  assert.equal(
    r.turns[0].translation,
    "Hi! How was your weekend? Were you in Berlin?",
  );
  assert.equal(r.turns[1].mine, true);
  assert.equal(r.items[0].better, "Ich bin nach Berlin gefahren.");
  assert.equal(r.items[0].meaning, "I went to Berlin.");
  assert.deepEqual(
    r.items.map((i) => i.type),
    ["error", "error", "natural", "english", "unclear"],
  );
  assert.deepEqual(
    r.assessment.map((g) => g.name),
    [
      "Level",
      "Topic",
      "What I did well",
      "My main error patterns",
      "Comprehension",
    ],
  );
  assert.deepEqual(
    r.practice.map((g) => g.name),
    ["Grammar", "Vocabulary", "For next session"],
  );
});
test("German examples link each learner phrase to its correction and preserve the gloss", () => {
  for (const text of germanExamples) {
    const r = Report.parse(text);
    const links = r.turns
      .filter((t) => t.mine)
      .flatMap((t) => t.parts)
      .filter((p) => p.id);
    assert.deepEqual(
      links,
      r.items.map((i) => ({ id: i.id, text: i.original, type: i.type })),
    );
    assert.ok(r.items.every((i) => i.meaning));
    assert.ok(r.turns.every((t) => (t.mine ? !t.translation : t.translation)));
  }
});
test("German continued reports preserve unannotated lines and optional feedback", () => {
  const r = Report.parse(
    [
      "```markdown",
      "## Transcript",
      "**Tutor:** Was möchtest du?",
      "_What would you like?_",
      "**Me:** **water**[1], bitte.",
      "**Tutor:** Hier, bitte.",
      "(continued)",
      "```",
      "```md",
      "## Corrections",
      "| 1 | water | 🇬🇧 English used | Wasser [water] | Give the German. |",
      "## Overall feedback",
      "- Comprehension: Good.",
      "- Progress: You remembered *bitte*.",
      "```",
    ].join("\n"),
  );
  assert.equal(r.turns[0].translation, "What would you like?");
  assert.equal(r.turns[2].text, "Hier, bitte.");
  assert.equal(r.turns[2].translation, undefined);
  assert.equal(
    r.turns[1].parts.find((part) => part.id === "1").type,
    "english",
  );
  assert.equal(r.assessment[1].name, "Progress");
});

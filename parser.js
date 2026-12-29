// Keep user-supplied content as text. Formatting is applied only at render time.
const Report = (() => {
  const fold = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const plain = (s) => s.replace(/\*\*|__|`/g, "").trim();
  const types = [
    ["error", /❌|\berror\b/],
    ["natural", /💬|natural/],
    ["english", /🇬🇧|english used|english help/],
    ["regional", /🌎|🌍|america|regional|espana/],
    ["unclear", /❓|duda|transcrip|inciert|confus|unclear|poco claro/],
  ];
  function category(text) {
    const symbolic = types.find(([, re]) =>
      re.test(text.replace(/[\p{L} ]/gu, "")),
    );
    return (
      (symbolic || types.find(([, re]) => re.test(fold(text))))?.[0] || "other"
    );
  }

  // Reports use headings, bold labels or plain list labels for assessment topics.
  function assessmentSections(lines, level, topic, german) {
    const groups = [];
    const nonEmpty = lines.filter((line) => line.trim());
    const indent = nonEmpty.length
      ? Math.min(...nonEmpty.map((line) => line.search(/\S/)))
      : 0;
    const hasHeadings = nonEmpty.some((line) => /^#{3,4}\s/.test(line.trim()));
    for (const raw of nonEmpty) {
      const line = raw.slice(indent);
      const title = line.match(/^#{3,4}\s+(.+)$/);
      const text = line.replace(/^(?:[-*+] |\d+[.)] )/, "");
      const label =
        !hasHeadings &&
        !/^\s/.test(line) &&
        (text.match(/^(?:\*\*|__)([^*_]+?):(?:\*\*|__)\s*(.*)$/) ||
          text.match(
            /^(?:\*\*|__)([^*_]+?)(?:\*\*|__)\s*(?:[:–—-]\s*|$)(.*)$/,
          ) ||
          text.match(/^([^:]{1,80}):\s*(.*)$/));
      if (title || label) {
        const name = plain((title || label)[1]).replace(/:$/, "");
        groups.push({ name, lines: label?.[2] ? [label[2]] : [] });
      } else {
        if (!groups.length)
          groups.push({
            name: german ? "Overall feedback" : "Valoración general",
            lines: [],
          });
        groups.at(-1).lines.push(line);
      }
    }
    const contains = (pattern) =>
      groups.some((g) => pattern.test(fold(g.name)));
    if (topic && !contains(/\b(tema|topic)\b/))
      groups.unshift({ name: german ? "Topic" : "Tema", lines: [topic] });
    if (level && !contains(/\b(nivel|mcer|level|cefr)\b/))
      groups.unshift({ name: german ? "Level" : "Nivel", lines: [level] });
    return groups;
  }

  function parse(raw, filename = "") {
    const lines = raw
      .replace(/^\uFEFF/, "")
      .replace(/\r\n?/g, "\n")
      .split("\n");
    const german = lines.some(
      (line) =>
        /^#\s+German session\s*:/i.test(plain(line)) ||
        /^##\s+Transcript$/i.test(plain(line)),
    );
    const sections = {
      summary: [],
      transcript: [],
      corrections: [],
      assessment: [],
      practice: [],
    };
    let section,
      title = "";
    for (const line of lines) {
      const s = line.trim();
      if (/^(```|~~~|\((?:continúa|continued)\))/i.test(s)) continue;
      const heading = plain(s).match(
        /^#\s+(?:Sesión de español|German session)\s*:\s*(.*)/i,
      );
      if (heading) {
        title ||= heading[1];
        continue;
      }
      if (/^##\s/.test(s)) {
        const key = fold(s);
        if (key.includes("resumen") || key.includes("summary"))
          section = "summary";
        else if (key.includes("transcrip")) section = "transcript";
        else if (key.includes("correccion") || key.includes("corrections"))
          section = "corrections";
        else if (key.includes("valoracion") || key.includes("overall feedback"))
          section = "assessment";
        else if (key.includes("para practicar") || key.includes("focus areas"))
          section = "practice";
        else section = null;
      } else if (section) sections[section].push(line);
    }
    const summary = sections.summary.map(plain);
    const field = (re) =>
      summary
        .find((s) => re.test(s))
        ?.split(/:\s*/)
        .slice(1)
        .join(": ") || "";
    const topic = field(/\b(?:Tema|Topic)\s*:/i);
    const level = field(/\b(?:Nivel|Estimated level|Level)[^:]*:/i);
    const dateMatch = title.match(/^(.+?)(?:\s*,\s*|\s+[—–-]\s+)(.+)$/);
    const date =
      dateMatch?.[1] || title || filename.match(/\d{4}-\d{2}-\d{2}/)?.[0] || "";
    const name =
      dateMatch?.[2] ||
      topic ||
      filename.split("/").pop().replace(/\.md$/i, "") ||
      (german ? "German session" : "Sesión de español");

    const turns = [];
    for (const line of sections.transcript) {
      const found = line.match(
        /^\s*(?:[-*>]\s+)?(?:\*\*|__)?(Yo|Me|Tutor)\s*(?:(?:\*\*|__)\s*:|:(?:\*\*|__)?)[ \t]*(.*)$/i,
      );
      if (found)
        turns.push({ mine: fold(found[1]) !== "tutor", text: found[2] });
      else if (turns.length) turns.at(-1).text += "\n" + line;
    }
    if (!turns.length) return null;
    const items = [];
    for (const line of sections.corrections) {
      const cells = line
        .trim()
        .replace(/^\||\|$/g, "")
        .split(/(?<!\\)\|/)
        .map((s) => s.trim().replace(/\\\|/g, "|"));
      if (cells.length < 5) continue;
      const id = plain(cells[0]).replace(/^#|^\[|\]$/g, "");
      if (!/^\d+$/.test(id) || items.some((item) => item.id === id)) continue;
      const [, original, label, better, ...why] = cells;
      const meaning = german && better.match(/^(.+?)\s*\[([^\[\]]+)\]\s*$/);
      items.push({
        id,
        original,
        label,
        type: category(label),
        better: meaning ? meaning[1].trim() : better,
        meaning: meaning ? meaning[2].trim() : "",
        why: why.join(" | "),
      });
    }
    for (const turn of turns) {
      turn.text = turn.text.trim();
      if (german && !turn.mine) {
        const translation = turn.text.match(/\n\s*([*_])(?![*_])(.+?)\1\s*$/);
        if (translation) {
          turn.translation = translation[2].trim();
          turn.text = turn.text.slice(0, translation.index).trimEnd();
        }
      }
      turn.parts = [];
      let start = 0;
      const refs = /\*\*((?:(?!\*\*)[\s\S])+?)\*\*\s*\[(\d+)\]/g;
      for (const match of turn.text.matchAll(refs)) {
        const [, text, id] = match;
        const item = items.find((i) => i.id === id);
        if (!item) continue;
        turn.parts.push(
          { text: turn.text.slice(start, match.index) },
          { text, id, type: item.type },
        );
        start = match.index + match[0].length;
      }
      turn.parts.push({ text: turn.text.slice(start) });
    }
    const practice = [];
    for (const line of sections.practice) {
      const header = line.match(/^###\s+(.*)/);
      if (header) practice.push({ name: plain(header[1]), lines: [] });
      else {
        if (!practice.length && line.trim())
          practice.push({
            name: german ? "Focus areas" : "Para practicar",
            lines: [],
          });
        practice.at(-1)?.lines.push(line);
      }
    }
    return {
      language: german ? "de" : "es",
      name,
      date,
      level,
      topic,
      turns,
      items,
      assessment: assessmentSections(
        sections.assessment,
        level,
        topic !== name ? topic : "",
        german,
      ),
      practice,
      filename,
    };
  }

  function displayDate(date, language = "es") {
    const iso = date.match(/^(\d{4})-(\d\d?)-(\d\d?)$/);
    const eu = date.match(/^(\d\d?)[/.\-](\d\d?)[/.\-](\d{4})$/);
    if (!iso && !eu) return date;
    const day = eu
      ? new Date(+eu[3], +eu[2] - 1, +eu[1])
      : new Date(+iso[1], +iso[2] - 1, +iso[3]);
    return day.toLocaleDateString(language === "de" ? "en-GB" : "es-ES", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
  return { parse, displayDate, fold, plain };
})();
if (typeof module !== "undefined") module.exports = Report;

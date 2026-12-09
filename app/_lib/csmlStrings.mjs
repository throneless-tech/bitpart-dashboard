const KEYWORD_BEFORE = /([A-Za-z_][\w.]*\.to_lowercase\(\))\s*==\s*$/;
const TEXT_BEFORE = /(^|[\s(])(say|whisper|shout)\s*\(?\s*$|Text\(\s*$/;

export const KEYWORD_CONTEXT = "keyword";

export const scanCsml = (source) => {
  const found = [];
  let i = 0;

  while (i < source.length) {
    const c = source[i];

    if (c === "/" && source[i + 1] === "/") {
      const end = source.indexOf("\n", i);
      i = end < 0 ? source.length : end;
      continue;
    }

    if (c !== '"') {
      i++;
      continue;
    }

    let j = i + 1;
    while (j < source.length && source[j] !== '"') {
      if (source[j] === "\\") j++;
      j++;
    }

    const lineStart = source.lastIndexOf("\n", i) + 1;
    const before = source.slice(lineStart, i);
    const value = source.slice(i + 1, j);
    const keyword = before.match(KEYWORD_BEFORE);

    if (keyword) {
      found.push({
        kind: "keyword",
        value,
        start: lineStart + keyword.index,
        end: j + 1,
        subject: keyword[1],
      });
    } else if (TEXT_BEFORE.test(before.trim()) || TEXT_BEFORE.test(before)) {
      found.push({ kind: "text", value, start: i, end: j + 1 });
    }

    i = j + 1;
  }

  return found;
};

const escape = (text) => text.replace(/\\/g, "\\\\").replace(/"/g, '\\"');

export const localizeCsml = (
  source,
  context,
  translate,
  extraKeywords = () => [],
) => {
  let out = "";
  let last = 0;

  for (const item of scanCsml(source)) {
    if (item.kind === "text") {
      const translated = translate(context, item.value);
      if (!translated || translated === item.value) continue;
      out += source.slice(last, item.start) + `"${escape(translated)}"`;
    } else {
      const words = [
        ...new Set([
          item.value,
          translate(KEYWORD_CONTEXT, item.value)?.toLowerCase(),
          ...extraKeywords(item.value),
        ]),
      ].filter(Boolean);
      if (words.length < 2) continue;
      out +=
        source.slice(last, item.start) +
        `(${words.map((w) => `${item.subject} == "${escape(w)}"`).join(" || ")})`;
    }
    last = item.end;
  }

  return out + source.slice(last);
};

const RLM = "\u200F";

// Signal picks each paragraph's direction from its first strong character, so
// lines that start with a name, number or Latin word would show left-to-right.
// A right-to-left mark at the start of every line of bot text prevents that.
export const markRtl = (source) => {
  let out = "";
  let last = 0;

  for (const item of scanCsml(source)) {
    if (item.kind !== "text") continue;
    const marked = item.value
      .split("\n")
      .map((line) => (line.startsWith(RLM) ? line : RLM + line))
      .join("\n");
    out += source.slice(last, item.start) + `"${marked}"`;
    last = item.end;
  }

  return out + source.slice(last);
};

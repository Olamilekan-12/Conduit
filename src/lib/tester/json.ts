export type TokenKind = "key" | "string" | "number" | "literal" | "punct" | "space" | "other";
export type Token = { text: string; kind: TokenKind };

const PATTERN = /\s+|"(?:[^"\\\n]|\\.)*"?|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null|[{}[\],:]|[^\s"{}[\],:]+/gy;

/**
 * Splits text into highlightable tokens. It must work on INVALID JSON, because people type
 * half-finished bodies, and it must be lossless: joining the tokens gives back the exact input, which is
 * what lets a transparent textarea sit on top of the highlighted copy without drifting out of line.
 */
export function tokenizeJson(src: string): Token[] {
  const out: Token[] = [];
  PATTERN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while (PATTERN.lastIndex < src.length && (m = PATTERN.exec(src))) {
    const text = m[0];
    let kind: TokenKind;
    if (/^\s/.test(text)) kind = "space";
    else if (text[0] === '"') kind = /^\s*:/.test(src.slice(PATTERN.lastIndex)) ? "key" : "string";
    else if (/^-?\d/.test(text)) kind = "number";
    else if (text === "true" || text === "false" || text === "null") kind = "literal";
    else if (/^[{}[\],:]$/.test(text)) kind = "punct";
    else kind = "other";
    out.push({ text, kind });
  }
  return out;
}

export type JsonProblem = { message: string; line: number; column: number };

class JsonError extends Error {
  constructor(message: string, readonly index: number) {
    super(message);
  }
}

/**
 * Finds the first syntax error and the exact character it is at. Engine error messages are not a
 * stable API (V8 changed its wording and often omits the position), so this does not use them. It
 * accepts exactly what JSON.parse accepts, which the tests check differentially.
 */
function scan(text: string): void {
  const n = text.length;
  let i = 0;
  const ws = () => {
    while (i < n && (text[i] === " " || text[i] === "\n" || text[i] === "\r" || text[i] === "\t")) i++;
  };
  const fail = (message: string, at = i): never => {
    throw new JsonError(message, at);
  };

  function string() {
    i++;
    while (i < n) {
      const c = text[i];
      if (c === '"') return void i++;
      if (c === "\\") {
        const e = text[i + 1];
        if (e === "u") {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) fail("Invalid \\u escape", i);
          i += 6;
        } else if (e !== undefined && '"\\/bfnrt'.includes(e)) i += 2;
        else fail("Invalid escape sequence", i);
      } else if (c < " ") fail("Control character in string, use \\n instead", i);
      else i++;
    }
    fail("Unterminated string", n);
  }

  function value() {
    ws();
    const c = text[i];
    if (c === undefined) fail("Unexpected end of input", n);
    if (c === "{") {
      i++;
      ws();
      if (text[i] === "}") return void i++;
      for (;;) {
        ws();
        if (text[i] !== '"') fail("Expected a property name in double quotes");
        string();
        ws();
        if (text[i] !== ":") fail("Expected ':' after the property name");
        i++;
        value();
        ws();
        if (text[i] === ",") {
          i++;
          continue;
        }
        if (text[i] === "}") return void i++;
        fail("Expected ',' or '}' after the value");
      }
    } else if (c === "[") {
      i++;
      ws();
      if (text[i] === "]") return void i++;
      for (;;) {
        value();
        ws();
        if (text[i] === ",") {
          i++;
          continue;
        }
        if (text[i] === "]") return void i++;
        fail("Expected ',' or ']' after the value");
      }
    } else if (c === '"') string();
    else if (c === "-" || (c >= "0" && c <= "9")) {
      const m = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
      m.lastIndex = i;
      const r = m.exec(text);
      if (!r) fail("Invalid number");
      i += r![0].length;
    } else {
      for (const lit of ["true", "false", "null"]) if (text.startsWith(lit, i)) return void (i += lit.length);
      fail(`Unexpected character '${c}'`);
    }
  }

  value();
  ws();
  if (i < n) fail("Unexpected content after the JSON value");
}

/** null when the text is empty or valid; otherwise what is wrong and where, as a 1-based line and column. */
export function jsonProblem(text: string): JsonProblem | null {
  if (!text.trim()) return null;
  try {
    scan(text);
    return null;
  } catch (e) {
    if (!(e instanceof JsonError)) throw e;
    const before = text.slice(0, e.index).split("\n");
    return { message: e.message, line: before.length, column: before[before.length - 1].length + 1 };
  }
}

/** Pretty-printed text, or null if it cannot be parsed. */
export function formatJson(text: string): string | null {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return null;
  }
}

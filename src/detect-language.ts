const EXTENSION_MAP: Record<string, string> = {
  js: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  rb: "ruby",
  rs: "rust",
  go: "go",
  java: "java",
  kt: "kotlin",
  swift: "swift",
  c: "c",
  h: "c",
  cpp: "cpp",
  cc: "cpp",
  cxx: "cpp",
  hpp: "cpp",
  cs: "csharp",
  php: "php",
  html: "html",
  htm: "html",
  css: "css",
  scss: "scss",
  less: "less",
  json: "json",
  xml: "xml",
  yaml: "yaml",
  yml: "yaml",
  toml: "toml",
  md: "markdown",
  sql: "sql",
  sh: "shell",
  bash: "shell",
  zsh: "shell",
  ps1: "powershell",
  r: "r",
  lua: "lua",
  pl: "perl",
  dockerfile: "dockerfile",
  graphql: "graphql",
  gql: "graphql",
};

export function detectLanguageFromFilename(filename: string): string | null {
  const lower = filename.toLowerCase();
  if (lower === "dockerfile" || lower.startsWith("dockerfile.")) return "dockerfile";
  if (lower === "makefile" || lower === "gnumakefile") return "makefile";

  const ext = lower.split(".").pop();
  if (ext && ext in EXTENSION_MAP) return EXTENSION_MAP[ext];
  return null;
}

export function detectLanguageFromContent(content: string): string | null {
  const trimmed = content.trimStart();
  if (!trimmed) return null;

  // Shebang line
  const firstLine = trimmed.split("\n")[0];
  if (firstLine.startsWith("#!")) {
    if (/python/.test(firstLine)) return "python";
    if (/node|deno|bun/.test(firstLine)) return "javascript";
    if (/\b(ba)?sh\b|zsh/.test(firstLine)) return "shell";
    if (/ruby/.test(firstLine)) return "ruby";
    if (/perl/.test(firstLine)) return "perl";
  }

  // JSON — starts with { or [ and is valid
  if (/^[\[{]/.test(trimmed)) {
    try {
      JSON.parse(trimmed);
      return "json";
    } catch {
      // not valid JSON, fall through
    }
  }

  // HTML/XML
  if (/^<!doctype\s+html/i.test(trimmed) || /^<html[\s>]/i.test(trimmed)) return "html";
  if (/^<\?xml\s/i.test(trimmed)) return "xml";
  if (/^<[a-z][\s\S]*>/i.test(trimmed) && /<\/[a-z]+>\s*$/i.test(trimmed)) return "xml";

  // YAML — starts with key: value or ---
  if (/^---\s*$/.test(firstLine) || /^[a-zA-Z_][a-zA-Z0-9_]*:\s/.test(firstLine)) {
    const lines = trimmed.split("\n").slice(0, 10);
    const yamlLike = lines.filter((l) => /^\s*[a-zA-Z_#-]/.test(l)).length;
    if (yamlLike >= lines.length * 0.6) return "yaml";
  }

  // SQL
  if (
    /^(SELECT|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|WITH|EXPLAIN)\s/i.test(trimmed)
  ) {
    return "sql";
  }

  // Markdown — starts with # heading or has multiple markdown patterns
  if (/^#{1,6}\s/.test(firstLine)) {
    const lines = trimmed.split("\n").slice(0, 15);
    const mdPatterns = lines.filter((l) =>
      /^#{1,6}\s|^\s*[-*+]\s|^\s*\d+\.\s|^\s*>|^```|^\[.+\]\(.+\)/.test(l)
    ).length;
    if (mdPatterns >= 2) return "markdown";
  }

  const lines = trimmed.split("\n").slice(0, 30);

  // Ruby — def/end blocks, require, class/module with end, symbols, attr_*
  {
    const rubyPatterns = lines.filter((l) =>
      /^\s*(def |end$|class |module |require |require_relative |include |attr_(accessor|reader|writer) |puts |raise |yield|do\s*(\|.*\|)?\s*$|\bend\b)/.test(l)
    ).length;
    if (rubyPatterns >= 2) return "ruby";
  }

  // Python — def/class with colon, import, from...import, print(), indented blocks
  {
    const pyPatterns = lines.filter((l) =>
      /^\s*(def \w+.*:|class \w+.*:|import |from .+ import |print\(|if __name__|raise |except |elif |async def )/.test(l)
    ).length;
    if (pyPatterns >= 2) return "python";
  }

  // JavaScript/TypeScript — const/let/var, function, =>, import from, export
  {
    const jsPatterns = lines.filter((l) =>
      /^\s*(const |let |var |function |import .+ from |export |=>|console\.)/.test(l)
    ).length;
    if (jsPatterns >= 2) {
      // Check for TS-specific patterns: type annotations, interface, type keyword
      const tsPatterns = lines.filter((l) =>
        /^\s*(interface |type |:\s*(string|number|boolean|void|any)\b|<[A-Z]\w*>|as \w)/.test(l)
      ).length;
      return tsPatterns >= 1 ? "typescript" : "javascript";
    }
  }

  // Go — func, package, import, :=
  {
    const goPatterns = lines.filter((l) =>
      /^\s*(func |package |import \(|import "|:=|go |defer |chan )/.test(l)
    ).length;
    if (goPatterns >= 2) return "go";
  }

  // Rust — fn, let mut, use, impl, pub fn, match, enum, struct
  {
    const rustPatterns = lines.filter((l) =>
      /^\s*(fn |pub fn |let mut |use |impl |match |enum |struct |mod |trait |pub struct )/.test(l)
    ).length;
    if (rustPatterns >= 2) return "rust";
  }

  // Java — public class, System.out, import java, void main
  {
    const javaPatterns = lines.filter((l) =>
      /^\s*(public |private |protected |import java|System\.out|void main|@Override|class \w+ (extends|implements))/.test(l)
    ).length;
    if (javaPatterns >= 2) return "java";
  }

  // PHP — <?php, $variables, ->
  {
    const phpPatterns = lines.filter((l) =>
      /^\s*(<\?php|\$\w+\s*=|function \w+\(.*\$|->|namespace |use \\)/.test(l)
    ).length;
    if (phpPatterns >= 2) return "php";
  }

  // Shell — common shell patterns
  {
    const shellPatterns = lines.filter((l) =>
      /^\s*(if \[|fi$|then$|else$|done$|do$|echo |export |source |\w+=["']|case .+ in)/.test(l)
    ).length;
    if (shellPatterns >= 2) return "shell";
  }

  // CSS — check after other languages to avoid false positives from braces
  {
    const cssPatterns = lines.filter((l) =>
      /^\s*(@import|@charset|@media|@keyframes|@font-face|[.#][a-zA-Z][\w-]*\s*\{|[a-z-]+\s*:\s*[^;]+;)/.test(l)
    ).length;
    if (cssPatterns >= 2) return "css";
  }

  return null;
}

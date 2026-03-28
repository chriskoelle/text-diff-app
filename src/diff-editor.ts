import * as monaco from "monaco-editor";
import { detectLanguageFromContent } from "./detect-language";

// Set up Monaco workers
self.MonacoEnvironment = {
  getWorker(_workerId: string, label: string) {
    switch (label) {
      case "json":
        return new Worker(
          new URL(
            "monaco-editor/esm/vs/language/json/json.worker.js",
            import.meta.url,
          ),
          { type: "module" },
        );
      case "css":
      case "scss":
      case "less":
        return new Worker(
          new URL(
            "monaco-editor/esm/vs/language/css/css.worker.js",
            import.meta.url,
          ),
          { type: "module" },
        );
      case "html":
      case "handlebars":
      case "razor":
        return new Worker(
          new URL(
            "monaco-editor/esm/vs/language/html/html.worker.js",
            import.meta.url,
          ),
          { type: "module" },
        );
      case "typescript":
      case "javascript":
        return new Worker(
          new URL(
            "monaco-editor/esm/vs/language/typescript/ts.worker.js",
            import.meta.url,
          ),
          { type: "module" },
        );
      default:
        return new Worker(
          new URL(
            "monaco-editor/esm/vs/editor/editor.worker.js",
            import.meta.url,
          ),
          { type: "module" },
        );
    }
  },
};

export interface DiffStats {
  additions: number;
  deletions: number;
}

export class DiffEditor {
  private editor: monaco.editor.IStandaloneDiffEditor;
  private originalModel: monaco.editor.ITextModel;
  private modifiedModel: monaco.editor.ITextModel;
  private sideBySide = true;
  private ignoreWhitespace = false;
  private wordWrap = false;
  private autoDetect = true;
  private themeMode: "system" | "dark" | "light" = "system";
  private detectTimeout: ReturnType<typeof setTimeout> | null = null;
  private onStatsChange: (stats: DiffStats) => void;
  private onLanguageDetected: ((languageId: string) => void) | null = null;
  private onContentChange: (() => void) | null = null;

  constructor(
    container: HTMLElement,
    onStatsChange: (stats: DiffStats) => void,
  ) {
    this.onStatsChange = onStatsChange;

    const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;

    // Disable all language diagnostics/validation
    /* eslint-disable @typescript-eslint/no-explicit-any */
    const langs = monaco.languages as any;
    langs.typescript?.javascriptDefaults?.setDiagnosticsOptions({
      noSemanticValidation: true,
      noSyntaxValidation: true,
    });
    langs.typescript?.typescriptDefaults?.setDiagnosticsOptions({
      noSemanticValidation: true,
      noSyntaxValidation: true,
    });
    langs.json?.jsonDefaults?.setDiagnosticsOptions({ validate: false });
    langs.css?.cssDefaults?.setOptions({ validate: false });
    langs.css?.lessDefaults?.setOptions({ validate: false });
    langs.css?.scssDefaults?.setOptions({ validate: false });

    this.originalModel = monaco.editor.createModel("", "plaintext");
    this.modifiedModel = monaco.editor.createModel("", "plaintext");

    this.editor = monaco.editor.createDiffEditor(container, {
      automaticLayout: true,
      renderSideBySide: true,
      originalEditable: true,
      minimap: { enabled: true },
      lineNumbers: "on",
      scrollBeyondLastLine: false,
      wordWrap: "off",
      theme: isDark ? "vs-dark" : "vs",
      fontSize: 13,
      padding: { top: 10 },
      renderOverviewRuler: true,
      renderMarginRevertIcon: false,
      renderIndicators: false,
      colorDecorators: true,
      renderLineHighlight: "none",
      glyphMargin: false,
      lineNumbersMinChars: 3,
      overviewRulerLanes: 3,
      renderGutterMenu: false,
      enableSplitViewResizing: true,
      hover: { enabled: false },
      quickSuggestions: false,
      suggestOnTriggerCharacters: false,
      parameterHints: { enabled: false },
      codeLens: false,
      lightbulb: { enabled: monaco.editor.ShowLightbulbIconMode.Off },
      scrollbar: {
        vertical: "auto",
        horizontal: "auto",
        verticalScrollbarSize: 10,
        horizontalScrollbarSize: 10,
        useShadows: false,
      },
      diffWordWrap: "off",
    });

    this.editor.setModel({
      original: this.originalModel,
      modified: this.modifiedModel,
    });

    // Listen for content changes to update diff stats and auto-detect language
    this.originalModel.onDidChangeContent(() => {
      this.updateStats();
      this.debouncedAutoDetect();
      this.onContentChange?.();
    });
    this.modifiedModel.onDidChangeContent(() => {
      this.updateStats();
      this.debouncedAutoDetect();
      this.onContentChange?.();
    });

    // Listen for system dark mode changes
    window
      .matchMedia("(prefers-color-scheme: dark)")
      .addEventListener("change", () => {
        if (this.themeMode === "system") {
          this.applyTheme();
        }
      });
  }

  private updateStats(): void {
    // Small delay to let Monaco compute the diff
    setTimeout(() => {
      const changes = this.editor.getLineChanges();
      if (!changes) {
        this.onStatsChange({ additions: 0, deletions: 0 });
        return;
      }

      let additions = 0;
      let deletions = 0;

      for (const change of changes) {
        if (change.originalEndLineNumber >= change.originalStartLineNumber) {
          deletions +=
            change.originalEndLineNumber - change.originalStartLineNumber + 1;
        }
        if (change.modifiedEndLineNumber >= change.modifiedStartLineNumber) {
          additions +=
            change.modifiedEndLineNumber - change.modifiedStartLineNumber + 1;
        }
      }

      this.onStatsChange({ additions, deletions });
    }, 100);
  }

  setLanguage(languageId: string): void {
    this.autoDetect = false;
    monaco.editor.setModelLanguage(this.originalModel, languageId);
    monaco.editor.setModelLanguage(this.modifiedModel, languageId);
  }

  setLanguageFromDetection(languageId: string): void {
    monaco.editor.setModelLanguage(this.originalModel, languageId);
    monaco.editor.setModelLanguage(this.modifiedModel, languageId);
  }

  enableAutoDetect(): void {
    this.autoDetect = true;
    this.tryAutoDetect();
  }

  onLanguageChange(callback: (languageId: string) => void): void {
    this.onLanguageDetected = callback;
  }

  onContent(callback: () => void): void {
    this.onContentChange = callback;
  }

  getOriginalEditorElement(): HTMLElement | null {
    return this.editor.getOriginalEditor().getDomNode();
  }

  getModifiedEditorElement(): HTMLElement | null {
    return this.editor.getModifiedEditor().getDomNode();
  }

  private debouncedAutoDetect(): void {
    if (this.detectTimeout) clearTimeout(this.detectTimeout);
    this.detectTimeout = setTimeout(() => this.tryAutoDetect(), 300);
  }

  private tryAutoDetect(): void {
    if (!this.autoDetect) return;

    const content =
      this.originalModel.getValue() || this.modifiedModel.getValue();
    if (!content) return;

    const detected = detectLanguageFromContent(content);
    if (detected && detected !== this.originalModel.getLanguageId()) {
      this.setLanguageFromDetection(detected);
      this.onLanguageDetected?.(detected);
    }
  }

  swap(): void {
    const origValue = this.originalModel.getValue();
    const modValue = this.modifiedModel.getValue();
    this.originalModel.setValue(modValue);
    this.modifiedModel.setValue(origValue);
  }

  toggleView(): boolean {
    this.sideBySide = !this.sideBySide;
    this.editor.updateOptions({
      renderSideBySide: this.sideBySide,
      originalEditable: this.sideBySide,
    });
    this.editor.getModifiedEditor().updateOptions({
      readOnly: !this.sideBySide,
    });
    return this.sideBySide;
  }

  isSideBySide(): boolean {
    return this.sideBySide;
  }

  toggleIgnoreWhitespace(): boolean {
    this.ignoreWhitespace = !this.ignoreWhitespace;
    this.editor.updateOptions({ ignoreTrimWhitespace: this.ignoreWhitespace });
    return this.ignoreWhitespace;
  }

  toggleWordWrap(): boolean {
    this.wordWrap = !this.wordWrap;
    const wrapValue = this.wordWrap ? "on" : "off";
    this.editor.updateOptions({ diffWordWrap: wrapValue });
    this.editor.getOriginalEditor().updateOptions({ wordWrap: wrapValue });
    this.editor.getModifiedEditor().updateOptions({ wordWrap: wrapValue });
    return this.wordWrap;
  }

  setTheme(mode: "system" | "dark" | "light"): void {
    this.themeMode = mode;
    this.applyTheme();
  }

  private applyTheme(): void {
    let isDark: boolean;
    if (this.themeMode === "system") {
      isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    } else {
      isDark = this.themeMode === "dark";
    }
    monaco.editor.setTheme(isDark ? "vs-dark" : "vs");
    document.body.setAttribute("data-theme", isDark ? "dark" : "light");
  }

  focusOriginal(): void {
    this.editor.getOriginalEditor().focus();
  }

  focusModified(): void {
    this.editor.getModifiedEditor().focus();
  }

  setOriginalValue(value: string): void {
    this.originalModel.setValue(value);
  }

  setModifiedValue(value: string): void {
    this.modifiedModel.setValue(value);
  }

  isOriginalEmpty(): boolean {
    return this.originalModel.getValue() === "";
  }

  isModifiedEmpty(): boolean {
    return this.modifiedModel.getValue() === "";
  }

  clear(): void {
    this.originalModel.setValue("");
    this.modifiedModel.setValue("");
    this.autoDetect = true;
    monaco.editor.setModelLanguage(this.originalModel, "plaintext");
    monaco.editor.setModelLanguage(this.modifiedModel, "plaintext");
  }

  getLanguages(): monaco.languages.ILanguageExtensionPoint[] {
    return monaco.languages.getLanguages();
  }
}

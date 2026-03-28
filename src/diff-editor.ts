import * as monaco from "monaco-editor";
import { detectLanguageFromContent } from "./detect-language";

// Set up Monaco workers
self.MonacoEnvironment = {
  getWorker(_workerId: string, label: string) {
    switch (label) {
      case "json":
        return new Worker(
          new URL("monaco-editor/esm/vs/language/json/json.worker.js", import.meta.url),
          { type: "module" }
        );
      case "css":
      case "scss":
      case "less":
        return new Worker(
          new URL("monaco-editor/esm/vs/language/css/css.worker.js", import.meta.url),
          { type: "module" }
        );
      case "html":
      case "handlebars":
      case "razor":
        return new Worker(
          new URL("monaco-editor/esm/vs/language/html/html.worker.js", import.meta.url),
          { type: "module" }
        );
      case "typescript":
      case "javascript":
        return new Worker(
          new URL("monaco-editor/esm/vs/language/typescript/ts.worker.js", import.meta.url),
          { type: "module" }
        );
      default:
        return new Worker(
          new URL("monaco-editor/esm/vs/editor/editor.worker.js", import.meta.url),
          { type: "module" }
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
  private autoDetect = true;
  private detectTimeout: ReturnType<typeof setTimeout> | null = null;
  private onStatsChange: (stats: DiffStats) => void;
  private onLanguageDetected: ((languageId: string) => void) | null = null;

  constructor(container: HTMLElement, onStatsChange: (stats: DiffStats) => void) {
    this.onStatsChange = onStatsChange;

    const isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;

    this.originalModel = monaco.editor.createModel("", "plaintext");
    this.modifiedModel = monaco.editor.createModel("", "plaintext");

    this.editor = monaco.editor.createDiffEditor(container, {
      automaticLayout: true,
      renderSideBySide: true,
      enableSplitViewResizing: true,
      originalEditable: true,
      minimap: { enabled: false },
      lineNumbers: "on",
      scrollBeyondLastLine: false,
      wordWrap: "off",
      theme: isDark ? "vs-dark" : "vs",
      fontSize: 13,
      renderOverviewRuler: true,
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
    });
    this.modifiedModel.onDidChangeContent(() => {
      this.updateStats();
      this.debouncedAutoDetect();
    });

    // Listen for dark mode changes
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => {
      monaco.editor.setTheme(e.matches ? "vs-dark" : "vs");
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
          deletions += change.originalEndLineNumber - change.originalStartLineNumber + 1;
        }
        if (change.modifiedEndLineNumber >= change.modifiedStartLineNumber) {
          additions += change.modifiedEndLineNumber - change.modifiedStartLineNumber + 1;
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

  focusOriginal(): void {
    this.editor.getOriginalEditor().focus();
  }

  focusModified(): void {
    this.editor.getModifiedEditor().focus();
  }

  setOriginalValue(value: string): void {
    this.originalModel.setValue(value);
  }

  clear(): void {
    this.originalModel.setValue("");
    this.modifiedModel.setValue("");
    this.autoDetect = true;
  }

  getLanguages(): monaco.languages.ILanguageExtensionPoint[] {
    return monaco.languages.getLanguages();
  }
}

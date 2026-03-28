import { DiffEditor, DiffStats } from "./diff-editor";
import { detectLanguageFromFilename } from "./detect-language";

const POPULAR_LANGUAGES = [
  "plaintext",
  "javascript",
  "typescript",
  "python",
  "json",
  "html",
  "css",
  "markdown",
  "sql",
  "yaml",
  "xml",
  "shell",
  "go",
  "rust",
  "java",
  "cpp",
  "csharp",
  "swift",
  "ruby",
  "php",
];

function init(): void {
  const container = document.getElementById("editor-container")!;
  const languageSelect = document.getElementById("language-select") as HTMLSelectElement;
  const swapBtn = document.getElementById("swap-btn")!;
  const toggleViewBtn = document.getElementById("toggle-view-btn")!;
  const clearBtn = document.getElementById("clear-btn")!;
  const diffStatsEl = document.getElementById("diff-stats")!;

  // Initialize diff editor
  const diffEditor = new DiffEditor(container, (stats: DiffStats) => {
    if (stats.additions === 0 && stats.deletions === 0) {
      diffStatsEl.innerHTML = "";
    } else {
      diffStatsEl.innerHTML =
        `<span class="additions">+${stats.additions}</span> ` +
        `<span class="deletions">-${stats.deletions}</span>`;
    }
  });

  // Populate language selector
  populateLanguages(diffEditor, languageSelect);

  // Update dropdown when language is auto-detected
  diffEditor.onLanguageChange((languageId: string) => {
    languageSelect.value = languageId;
  });

  // Restore saved language preference (default to auto-detect)
  const savedLang = localStorage.getItem("textdiff-language");
  if (savedLang && savedLang !== "auto" && savedLang !== "plaintext") {
    languageSelect.value = savedLang;
    diffEditor.setLanguage(savedLang);
  }

  // Restore saved view mode
  const savedView = localStorage.getItem("textdiff-sidebyside");
  if (savedView === "false") {
    diffEditor.toggleView();
    toggleViewBtn.textContent = "Side by Side";
  }

  // Language selector
  languageSelect.addEventListener("change", () => {
    if (languageSelect.value === "auto") {
      diffEditor.enableAutoDetect();
      localStorage.setItem("textdiff-language", "auto");
    } else {
      diffEditor.setLanguage(languageSelect.value);
      localStorage.setItem("textdiff-language", languageSelect.value);
    }
  });

  // Swap button
  swapBtn.addEventListener("click", () => diffEditor.swap());

  // Toggle view button
  toggleViewBtn.addEventListener("click", () => {
    const isSideBySide = diffEditor.toggleView();
    toggleViewBtn.textContent = isSideBySide ? "Inline" : "Side by Side";
    localStorage.setItem("textdiff-sidebyside", String(isSideBySide));
  });

  // Clear button
  clearBtn.addEventListener("click", () => {
    diffEditor.clear();
    languageSelect.value = "auto";
    localStorage.setItem("textdiff-language", "auto");
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    // Cmd+D: Toggle view
    if (e.metaKey && !e.shiftKey && e.key === "d") {
      e.preventDefault();
      toggleViewBtn.click();
    }
    // Cmd+Shift+S: Swap
    if (e.metaKey && e.shiftKey && e.key === "s") {
      e.preventDefault();
      swapBtn.click();
    }
    // Cmd+1 : Focus left (original) editor
    if (e.metaKey && e.key === "1") {
      e.preventDefault();
      diffEditor.focusOriginal();
    }
    // Cmd+2 : Focus right (modified) editor
    if (e.metaKey && e.key === "2") {
      e.preventDefault();
      diffEditor.focusModified();
    }
  });

  // File drop support
  container.addEventListener("dragover", (e) => {
    e.preventDefault();
    e.stopPropagation();
  });

  container.addEventListener("drop", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      const file = files[0];
      const reader = new FileReader();
      reader.onload = () => {
        const text = reader.result as string;
        diffEditor.setOriginalValue(text);

        const detected = detectLanguageFromFilename(file.name);
        if (detected) {
          diffEditor.setLanguage(detected);
          languageSelect.value = detected;
          localStorage.setItem("textdiff-language", detected);
        }
      };
      reader.readAsText(file);
    }
  });
}

function populateLanguages(
  diffEditor: DiffEditor,
  select: HTMLSelectElement
): void {
  const allLangs = diffEditor.getLanguages();
  const langMap = new Map(allLangs.map((l) => [l.id, l]));

  // Clear existing options
  select.innerHTML = "";

  // Add auto-detect option
  const autoOption = document.createElement("option");
  autoOption.value = "auto";
  autoOption.textContent = "Auto Detect";
  select.appendChild(autoOption);

  // Only show curated languages
  for (const id of POPULAR_LANGUAGES) {
    const lang = langMap.get(id);
    if (lang) {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = lang.aliases?.[0] || id;
      select.appendChild(option);
    }
  }
}

// Initialize when DOM is ready
document.addEventListener("DOMContentLoaded", init);

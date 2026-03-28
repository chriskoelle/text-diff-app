import { DiffEditor, DiffStats } from "./diff-editor";
import { detectLanguageFromFilename } from "./detect-language";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { readTextFile } from "@tauri-apps/plugin-fs";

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
  const settingsBtn = document.getElementById("settings-btn")!;
  const settingsMenu = document.getElementById("settings-menu")!;
  const ignoreWhitespaceCheckbox = document.getElementById("ignore-whitespace") as HTMLInputElement;
  const wordWrapCheckbox = document.getElementById("word-wrap") as HTMLInputElement;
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

  // Placeholder visibility and positioning
  const placeholderLeft = document.getElementById("placeholder-left")!;
  const placeholderRight = document.getElementById("placeholder-right")!;
  const positionPlaceholders = () => {
    const origEl = diffEditor.getOriginalEditorElement();
    const modEl = diffEditor.getModifiedEditorElement();
    const containerRect = container.getBoundingClientRect();
    if (origEl) {
      const rect = origEl.getBoundingClientRect();
      placeholderLeft.style.left = rect.left - containerRect.left + "px";
      placeholderLeft.style.width = rect.width + "px";
    }
    if (modEl) {
      const rect = modEl.getBoundingClientRect();
      placeholderRight.style.left = rect.left - containerRect.left + "px";
      placeholderRight.style.width = rect.width + "px";
    }
  };
  const placeholderInline = document.getElementById("placeholder-inline")!;
  const updatePlaceholders = () => {
    const isSplit = diffEditor.isSideBySide();
    const bothEmpty = diffEditor.isOriginalEmpty() && diffEditor.isModifiedEmpty();
    placeholderLeft.classList.toggle("hidden", !isSplit || !diffEditor.isOriginalEmpty());
    placeholderRight.classList.toggle("hidden", !isSplit || !diffEditor.isModifiedEmpty());
    placeholderInline.classList.toggle("hidden", isSplit || !bothEmpty);
    if (isSplit) positionPlaceholders();
  };
  diffEditor.onContent(updatePlaceholders);
  // Reposition on window resize and split drag
  window.addEventListener("resize", positionPlaceholders);
  // Watch for Monaco DOM changes (split handle drag updates inline styles)
  new MutationObserver(positionPlaceholders).observe(container, {
    attributes: true,
    subtree: true,
    attributeFilter: ["style"],
  });
  // Initial positioning after Monaco renders
  setTimeout(positionPlaceholders, 500);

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

  // View mode elements (always start in split view)
  const viewLabel = document.getElementById("view-label")!;
  const iconSplit = document.getElementById("view-icon-split")!;
  const iconInline = document.getElementById("view-icon-inline")!;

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
    viewLabel.textContent = isSideBySide ? "Inline" : "Split";
    iconInline.style.display = isSideBySide ? "" : "none";
    iconSplit.style.display = isSideBySide ? "none" : "";
    localStorage.setItem("textdiff-sidebyside", String(isSideBySide));
    updatePlaceholders();
  });

  // Settings menu
  settingsBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    settingsMenu.classList.toggle("hidden");
  });
  document.addEventListener("click", (e) => {
    if (!settingsMenu.contains(e.target as Node) && e.target !== settingsBtn) {
      settingsMenu.classList.add("hidden");
    }
  });

  // Ignore whitespace
  const savedWhitespace = localStorage.getItem("textdiff-ignorewhitespace");
  if (savedWhitespace === "true") {
    ignoreWhitespaceCheckbox.checked = true;
    diffEditor.toggleIgnoreWhitespace();
  }
  ignoreWhitespaceCheckbox.addEventListener("change", () => {
    diffEditor.toggleIgnoreWhitespace();
    localStorage.setItem("textdiff-ignorewhitespace", String(ignoreWhitespaceCheckbox.checked));
  });

  // Word wrap
  const savedWrap = localStorage.getItem("textdiff-wordwrap");
  if (savedWrap === "true") {
    wordWrapCheckbox.checked = true;
    diffEditor.toggleWordWrap();
  }
  wordWrapCheckbox.addEventListener("change", () => {
    diffEditor.toggleWordWrap();
    localStorage.setItem("textdiff-wordwrap", String(wordWrapCheckbox.checked));
  });

  // Theme selector
  const themeSelect = document.getElementById("theme-select") as HTMLSelectElement;
  const savedTheme = localStorage.getItem("textdiff-theme") as "system" | "dark" | "light" | null;
  if (savedTheme) {
    themeSelect.value = savedTheme;
    diffEditor.setTheme(savedTheme);
  } else {
    diffEditor.setTheme("system");
  }
  themeSelect.addEventListener("change", () => {
    const theme = themeSelect.value as "system" | "dark" | "light";
    diffEditor.setTheme(theme);
    localStorage.setItem("textdiff-theme", theme);
  });

  // Clear button
  clearBtn.addEventListener("click", () => {
    diffEditor.clear();
    languageSelect.value = "auto";
    localStorage.setItem("textdiff-language", "auto");
    // Reset to split view if in inline
    if (!diffEditor.isSideBySide()) {
      diffEditor.toggleView();
      viewLabel.textContent = "Inline";
      iconInline.style.display = "";
      iconSplit.style.display = "none";
    }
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

  // Toast notification
  const toastEl = document.getElementById("toast")!;
  let toastTimeout: ReturnType<typeof setTimeout> | null = null;
  const showToast = (message: string) => {
    if (toastTimeout) clearTimeout(toastTimeout);
    toastEl.textContent = message;
    toastEl.classList.remove("hidden");
    requestAnimationFrame(() => toastEl.classList.add("visible"));
    toastTimeout = setTimeout(() => {
      toastEl.classList.remove("visible");
      setTimeout(() => toastEl.classList.add("hidden"), 300);
    }, 2000);
  };

  // File drop support via Tauri native drag-drop
  const appWindow = getCurrentWebviewWindow();
  appWindow.onDragDropEvent(async (event) => {
    if (event.payload.type !== "drop") return;
    if (!diffEditor.isSideBySide()) {
      showToast("Switch to split view to drop files");
      return;
    }
    const paths = event.payload.paths;
    if (!paths || paths.length === 0) return;

    const readFile = (path: string) => readTextFile(path);

    const detectAndSetLanguage = (path: string) => {
      const filename = path.split("/").pop() || "";
      const detected = detectLanguageFromFilename(filename);
      if (detected) {
        diffEditor.setLanguage(detected);
        languageSelect.value = detected;
        localStorage.setItem("textdiff-language", detected);
      }
    };

    const droppedOnRight =
      event.payload.position &&
      event.payload.position.x > container.offsetWidth / 2;

    try {
      if (paths.length >= 2) {
        const [left, right] = await Promise.all([
          readFile(paths[0]),
          readFile(paths[1]),
        ]);
        diffEditor.setOriginalValue(left);
        diffEditor.setModifiedValue(right);
        detectAndSetLanguage(paths[0]);
      } else {
        const text = await readFile(paths[0]);
        if (droppedOnRight) {
          diffEditor.setModifiedValue(text);
        } else {
          diffEditor.setOriginalValue(text);
        }
        detectAndSetLanguage(paths[0]);
      }
    } catch (err) {
      console.error("Failed to read dropped file:", err);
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

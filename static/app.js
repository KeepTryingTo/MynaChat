(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);

  // 访问令牌：支持 ?token=xxx 或上次保存的令牌，并自动附加到 /api 请求
  let AUTH_TOKEN = "";
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("token") || "";
    if (fromUrl) {
      AUTH_TOKEN = fromUrl;
      localStorage.setItem("assistant-token", fromUrl);
      params.delete("token");
      const qs = params.toString();
      history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
    } else {
      AUTH_TOKEN = localStorage.getItem("assistant-token") || "";
    }
  } catch (e) {}
  if (AUTH_TOKEN) {
    const originalFetch = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const opts = init ? Object.assign({}, init) : {};
      const url = typeof input === "string" ? input : (input && input.url) || "";
      if (url.indexOf("/api/") !== -1) {
        try {
          const headers = new Headers(opts.headers || {});
          headers.set("Authorization", "Bearer " + AUTH_TOKEN);
          opts.headers = headers;
        } catch (e) {}
      }
      return originalFetch(input, opts);
    };
  }

  const shell = $("#shell");
  const sidebarScrim = $("#sidebarScrim");
  const menuBtn = $("#menuBtn");
  const hideSideBtn = $("#hideSideBtn");
  const newChatBtn = $("#newChatBtn");
  const newChatTop = $("#newChatTop");
  const newCategoryBtn = $("#newCategoryBtn");
  const convList = $("#convList");
  const chatTitle = $("#chatTitle");
  const chat = $("#chat");
  const input = $("#input");
  const sendBtn = $("#sendBtn");
  const composer = $("#composer");
  const themeBtn = $("#themeBtn");
  const themePop = $("#themePop");
  const favBtn = $("#favBtn");
  const favLayer = $("#favLayer");
  const favList = $("#favList");
  const favClose = $("#favClose");
  const toolsBtn = $("#toolsBtn");
  const toolsPop = $("#toolsPop");
  const toolsList = $("#toolsList");
  const langBtn = $("#langBtn");
  const clearBtn = $("#clearBtn");
  const modelSelect = $("#modelSelect");
  const sideModel = $("#sideModel");
  const reloadCfgBtn = $("#reloadCfgBtn");
  const statusDot = $("#statusDot");
  const sideDot = $("#sideDot");
  const warn = $("#warn");
  const attachBtn = $("#attachBtn");
  const onlineBtn = $("#onlineBtn");
  const fileInput = $("#fileInput");
  const attachList = $("#attachList");
  const imageList = $("#imageList");
  const convSearch = $("#convSearch");
  const clearAllBtn = $("#clearAllBtn");
  const micBtn = $("#micBtn");
  const toastEl = $("#toast");
  const editLayer = $("#editLayer");
  const editText = $("#editText");
  const editCopy = $("#editCopy");
  const editCancel = $("#editCancel");
  const editSave = $("#editSave");

  const welcomeHTML = chat.innerHTML;
  const SID_KEY = "weather-chat-sid";
  const THEME_KEY = "weather-theme";
  const ONLINE_KEY = "assistant-online";
  const SIDEBAR_KEY = "assistant-sidebar-hidden";
  const MODEL_KEY = "assistant-model";
  const FAVORITES_KEY = "assistant-favorites";
  const FEEDBACK_KEY = "assistant-feedback";
  const GROUP_STATE_KEY = "assistant-group-state";
  const THEME_CHOICES = {
    dark: "深色",
    light: "白色",
    sepia: "米色",
    mint: "薄荷",
    ocean: "海蓝",
    auto: "跟随系统",
  };
  const RESOLVED_THEMES = new Set(["dark", "light", "sepia", "mint", "ocean"]);

  const state = {
    sid: null,
    sending: false,
    ready: false,
    online: false,
    attachments: [],
    images: [],
    models: [],
    model: "",
    modelVision: false,
    currentTitle: "新对话",
    themeChoice: "dark",
    lastTurn: -1,
    editingTurn: null,
    editingKind: "assistant",
    categories: [],
    floatingMenu: null,
    groupState: {},
    searchQuery: "",
    stopRequested: false,
    toolDefs: [],
    tools: [],
    lang: "zh",
  };

  try {
    const savedGroups = JSON.parse(localStorage.getItem(GROUP_STATE_KEY) || "{}");
    if (savedGroups && typeof savedGroups === "object") {
      state.groupState = savedGroups;
    }
  } catch (e) {}

  const TEXT_EXTS = new Set([
    "txt", "md", "markdown", "csv", "tsv", "json", "jsonl", "yaml", "yml",
    "xml", "html", "htm", "css", "js", "ts", "jsx", "tsx", "py", "java",
    "c", "cpp", "h", "hpp", "go", "rs", "rb", "php", "sh", "bash", "bat",
    "ps1", "sql", "ini", "cfg", "conf", "log", "tex", "r", "m", "swift",
    "kt", "scala", "vue", "svelte",
  ]);
  const MAX_FILE_CHARS = 60_000;
  const MAX_TOTAL_CHARS = 120_000;
  const PARSE_EXTS = new Set(["pdf", "docx"]);
  const PARSE_MAX_BYTES = 20 * 1024 * 1024;
  const DRAFT_KEY = "assistant-draft";

  const mqMobile = window.matchMedia("(max-width: 900px)");
  const mqLight = window.matchMedia("(prefers-color-scheme: light)");

  try {
    state.sid = localStorage.getItem(SID_KEY);
  } catch (e) {}

  // ---------- 文本 / Markdown ----------
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    }[c]));
  }

  function splitCells(line) {
    let s = line.trim();
    if (s.startsWith("|")) s = s.slice(1);
    if (s.endsWith("|")) s = s.slice(0, -1);
    return s.split("|").map((c) => c.trim());
  }

  function isTableSep(line) {
    return /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(line.trim());
  }

  function buildTable(lines, start) {
    const header = splitCells(lines[start]);
    const sep = splitCells(lines[start + 1]);
    if (!header.length || header.length !== sep.length) return null;

    const aligns = sep.map((cell) => {
      const c = cell.trim();
      const left = c.startsWith(":");
      const right = c.endsWith(":");
      if (left && right) return "center";
      if (right) return "right";
      if (left) return "left";
      return "";
    });

    const rows = [];
    let i = start + 2;
    while (i < lines.length) {
      const line = lines[i];
      if (!line.trim() || !line.includes("|")) break;
      rows.push(splitCells(line));
      i++;
    }

    const alignAttr = (a) => (a ? ` style="text-align:${a}"` : "");
    const head = `<thead><tr>${header
      .map((c, k) => `<th${alignAttr(aligns[k])}>${c}</th>`)
      .join("")}</tr></thead>`;
    const body = rows.length
      ? `<tbody>${rows
          .map(
            (r) =>
              `<tr>${header
                .map((_c, k) => `<td${alignAttr(aligns[k])}>${r[k] || ""}</td>`)
                .join("")}</tr>`
          )
          .join("")}</tbody>`
      : "";

    return {
      html: `<div class="table-wrap"><table>${head}${body}</table></div>`,
      next: i,
    };
  }

  function renderBlocks(text) {
    const lines = text.split("\n");
    const out = [];
    const blocks = [];
    let i = 0;

    const push = (html) => {
      blocks.push(html);
      out.push(`\u0002${blocks.length - 1}\u0002`);
    };

    while (i < lines.length) {
      const line = lines[i];

      if (line.includes("|") && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        const table = buildTable(lines, i);
        if (table) {
          push(table.html);
          i = table.next;
          continue;
        }
      }

      const heading = line.match(/^(#{1,6})\s+(.+)$/);
      if (heading) {
        const level = heading[1].length <= 2 ? 3 : 4;
        push(`<h${level}>${heading[2]}</h${level}>`);
        i++;
        continue;
      }

      if (/^(?:>|&gt;)\s?/.test(line)) {
        const quote = [];
        while (i < lines.length && /^(?:>|&gt;)\s?/.test(lines[i])) {
          quote.push(lines[i].replace(/^(?:>|&gt;)\s?/, ""));
          i++;
        }
        push(`<blockquote>${quote.join("<br>")}</blockquote>`);
        continue;
      }

      // 任务列表：- [ ] / - [x]
      if (/^\s*[-*•]\s+\[[ xX]\]\s+/.test(line)) {
        const items = [];
        while (
          i < lines.length &&
          /^\s*[-*•]\s+\[[ xX]\]\s+/.test(lines[i])
        ) {
          const done = /\[[xX]\]/.test(lines[i]);
          const text = lines[i].replace(/^\s*[-*•]\s+\[[ xX]\]\s+/, "");
          items.push(
            `<li class="task-item${done ? " done" : ""}">` +
              `<input type="checkbox" disabled${done ? " checked" : ""}> ` +
              `<span>${text}</span></li>`
          );
          i++;
        }
        push(`<ul class="task-list">${items.join("")}</ul>`);
        continue;
      }

      if (/^\s*[-*•]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*[-*•]\s+/, ""));
          i++;
        }
        push(`<ul>${items.map((x) => `<li>${x}</li>`).join("")}</ul>`);
        continue;
      }

      if (/^\s*\d+[.)]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ""));
          i++;
        }
        push(`<ol>${items.map((x) => `<li>${x}</li>`).join("")}</ol>`);
        continue;
      }

      out.push(line);
      i++;
    }

    return { text: out.join("\n"), blocks };
  }

  function renderMarkdown(text) {
    let s = escapeHtml(text);
    const codeBlocks = [];
    const inlineCode = [];

    s = s.replace(/```([\w-]*)\n?([\s\S]*?)```/g, (_m, lang, code) => {
      const clean = code.replace(/\n$/, "");
      const attr = lang ? ` data-lang="${lang}"` : "";
      codeBlocks.push(`<pre${attr}><code>${clean}</code></pre>`);
      return `\u0000${codeBlocks.length - 1}\u0000`;
    });
    s = s.replace(/`([^`\n]+)`/g, (_m, code) => {
      inlineCode.push(`<code>${code}</code>`);
      return `\u0001${inlineCode.length - 1}\u0001`;
    });

    const blockResult = renderBlocks(s);
    s = blockResult.text;
    const blocks = blockResult.blocks;

    s = s.replace(/\u0002(\d+)\u0002/g, (_m, i) => blocks[+i]);
    s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(
      /\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    );

    // 空行只作为紧凑的段落间隔，避免每个空行都变成一个完整行高
    s = s.replace(/\n[ \t]*\n+/g, "\u0003");
    s = s.replace(/\n/g, "<br>");
    s = s.replace(/\u0003/g, '<span class="para-break"></span>');
    s = s.replace(
      /^(?:<span class="para-break"><\/span>)+|(?:<span class="para-break"><\/span>)+$/g,
      ""
    );
    s = s.replace(
      /<br>\s*(?=<(?:h[3-6]|ul|ol|blockquote|pre|div class="table-wrap"))/g,
      ""
    );
    s = s.replace(
      /(<\/(?:h[3-6]|ul|ol|blockquote|pre|div)>)<br>/g, "$1"
    );
    s = s.replace(
      /(?:<span class="para-break"><\/span>)+(?=<(?:h[3-6]|ul|ol|blockquote|pre|div class="table-wrap"))/g,
      ""
    );
    s = s.replace(
      /(<\/(?:h[3-6]|ul|ol|blockquote|pre|div)>)(?:<span class="para-break"><\/span>)+/g,
      "$1"
    );
    s = s.replace(/(?:<span class="para-break"><\/span>)+(?=\u0000\d+\u0000)/g, "");
    s = s.replace(/(\u0000\d+\u0000)(?:<span class="para-break"><\/span>)+/g, "$1");

    s = s.replace(/\u0000(\d+)\u0000/g, (_m, i) => codeBlocks[+i]);
    s = s.replace(/\u0001(\d+)\u0001/g, (_m, i) => inlineCode[+i]);
    return s;
  }

  // ---------- 滚动 / 通用 ----------
  function nearBottom() {
    return chat.scrollHeight - chat.scrollTop - chat.clientHeight < 140;
  }

  function scrollBottom() {
    chat.scrollTop = chat.scrollHeight;
  }

  function hideWelcome() {
    const w = chat.querySelector(".welcome");
    if (w) w.remove();
  }

  function restoreWelcome() {
    chat.innerHTML = welcomeHTML;
  }

  function rememberSid(sid) {
    if (!sid) return;
    state.sid = sid;
    try {
      localStorage.setItem(SID_KEY, sid);
    } catch (e) {}
  }

  function setBusy(busy) {
    state.sending = busy;
    if (busy) state.stopRequested = false;
    // 生成期间按钮变成「停止」，不真正禁用，便于中断生成
    sendBtn.disabled = false;
    sendBtn.classList.toggle("is-stop", busy);
    sendBtn.setAttribute("aria-label", busy ? "停止生成" : "发送");
    const label = sendBtn.querySelector("span");
    if (label) label.textContent = busy ? "停止" : "发送";
    composer.classList.toggle("is-busy", busy);
  }

  function genSid() {
    try {
      if (window.crypto && crypto.randomUUID) {
        return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
      }
    } catch (e) {}
    return Math.random().toString(36).slice(2, 14).padEnd(12, "0");
  }

  function draftKey() {
    return `${DRAFT_KEY}:${state.sid || "__new__"}`;
  }

  function saveDraft(text) {
    try {
      const value = String(text || "");
      if (value) localStorage.setItem(draftKey(), value);
      else localStorage.removeItem(draftKey());
    } catch (e) {}
  }

  function loadDraft() {
    try {
      return localStorage.getItem(draftKey()) || "";
    } catch (e) {
      return "";
    }
  }

  function saveCurrentDraft() {
    saveDraft(input.value);
  }

  function clearCurrentDraft() {
    saveDraft("");
  }

  async function stopGeneration() {
    if (!state.sending || state.stopRequested) return;
    state.stopRequested = true;
    try {
      await fetch("/api/stop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sid: state.sid }),
      });
      toast("正在停止生成…");
    } catch (e) {
      toast("停止请求失败", "error");
    }
  }

  function setStatus(ok, detail) {
    state.ready = ok;
    [statusDot, sideDot].forEach((dot) => {
      if (!dot) return;
      dot.classList.remove("is-loading", "is-ready", "is-error");
      dot.classList.add(ok ? "is-ready" : "is-error");
      dot.title = ok ? "模型已就绪" : detail || "模型不可用";
    });
    if (ok) {
      warn.hidden = true;
      warn.innerHTML = "";
    }
  }

  function showWarn(html) {
    warn.hidden = false;
    warn.innerHTML = html;
  }

  let toastTimer = null;
  function toast(message, type = "info") {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.className = `toast${type === "error" ? " error" : ""}`;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function formatSize(bytes) {
    if (!bytes && bytes !== 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }

  // ---------- 复制 ----------
  async function copyText(text, btn) {
    const value = String(text || "");
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        throw new Error("clipboard");
      }
    } catch (e) {
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.style.top = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch (err) {}
      ta.remove();
    }
    toast("已复制");
    if (btn) {
      const old = btn.textContent;
      btn.textContent = "已复制";
      setTimeout(() => {
        btn.textContent = old;
      }, 1200);
    }
  }

  function makeCopyButton(text) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-btn";
    btn.textContent = "复制";
    btn.title = "复制这条消息";
    btn.addEventListener("click", () => copyText(text, btn));
    return btn;
  }

  function decorateCodeBlocks(bubble) {
    bubble.querySelectorAll("pre").forEach((pre) => {
      if (pre.closest(".code-block")) return;
      const wrap = document.createElement("div");
      wrap.className = "code-block";
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);
      const lang = pre.dataset ? pre.dataset.lang : "";
      const isMermaid = lang === "mermaid";
      if (lang) {
        wrap.classList.add("has-lang");
        const label = document.createElement("span");
        label.className = "code-lang";
        label.textContent = lang;
        wrap.appendChild(label);
      }
      const codeEl = pre.querySelector("code");
      if (codeEl && lang && !isMermaid) {
        codeEl.classList.add("language-" + lang);
      }
      // 代码行号（纯视觉，不进入复制文本；mermaid 除外）
      if (!isMermaid) {
        const lineCount = (pre.innerText || "").split("\n").length;
        if (lineCount > 1) {
          wrap.classList.add("has-nums");
          const gutter = document.createElement("div");
          gutter.className = "line-nums";
          gutter.setAttribute("aria-hidden", "true");
          gutter.textContent = Array.from(
            { length: lineCount }, (_v, i) => String(i + 1)
          ).join("\n");
          wrap.appendChild(gutter);
        }
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "code-copy";
      btn.textContent = "复制";
      btn.title = "复制代码";
      btn.addEventListener("click", () => copyText(pre.innerText, btn));
      wrap.appendChild(btn);
    });
  }

  // 富文本增强：代码高亮 / Mermaid 图 / LaTeX 公式（依赖 CDN，离线时自动跳过）
  function enhanceRich(bubble) {
    if (!bubble) return;
    // 1) Mermaid：把 ```mermaid 代码块替换为渲染图
    if (window.mermaid) {
      bubble.querySelectorAll('pre[data-lang="mermaid"]').forEach((pre) => {
        const code = pre.innerText || "";
        if (!code.trim()) return;
        const id = "mmd-" + Math.random().toString(36).slice(2);
        try {
          if (!window.__mermaidReady) {
            window.mermaid.initialize({ startOnLoad: false });
            window.__mermaidReady = true;
          }
          const result = window.mermaid.render(id, code);
          if (result && typeof result.then === "function") {
            result
              .then((res) => {
                const holder = document.createElement("div");
                holder.className = "mermaid-diagram";
                holder.innerHTML = res.svg || "";
                const wrap = pre.closest(".code-block") || pre;
                wrap.replaceWith(holder);
              })
              .catch(() => {});
          }
        } catch (e) {}
      });
    }
    // 2) 代码高亮（mermaid 除外）
    if (window.hljs) {
      bubble.querySelectorAll("pre code").forEach((code) => {
        const pre = code.closest("pre");
        if (pre && pre.dataset && pre.dataset.lang === "mermaid") return;
        try {
          window.hljs.highlightElement(code);
        } catch (e) {}
      });
    }
    // 3) LaTeX 公式
    if (window.renderMathInElement) {
      try {
        window.renderMathInElement(bubble, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "\\[", right: "\\]", display: true },
            { left: "$", right: "$", display: false },
            { left: "\\(", right: "\\)", display: false },
          ],
          throwOnError: false,
        });
      } catch (e) {}
    }
  }

  // ---------- 回答操作栏 ----------
  const ICONS = {
    copy: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    like: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v10H4V10h3z"/><path d="M7 10l4.2-6.2a1.8 1.8 0 0 1 3.1 1.4L13.6 9H19a2 2 0 0 1 2 2.3l-1 6.2A2.4 2.4 0 0 1 17.6 20H7"/></svg>',
    dislike: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(180 12 12)"><path d="M7 10v10H4V10h3z"/><path d="M7 10l4.2-6.2a1.8 1.8 0 0 1 3.1 1.4L13.6 9H19a2 2 0 0 1 2 2.3l-1 6.2A2.4 2.4 0 0 1 17.6 20H7"/></g></svg>',
    share: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 16V3"/><path d="M7 8l5-5 5 5"/></svg>',
    speak: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18 6a8 8 0 0 1 0 12"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 6.7"/><path d="M20 4v7h-7"/></svg>',
    dots: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
    star: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3z"/></svg>',
    edit: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/></svg>',
  };

  function hashText(text) {
    let h = 0;
    for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  function plainTextOf(bubble) {
    return (bubble.innerText || bubble.textContent || "").trim();
  }

  function makeIconButton(iconName, title, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "action-btn";
    btn.title = title;
    btn.setAttribute("aria-label", title);
    btn.innerHTML = ICONS[iconName] || "";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      onClick(btn);
    });
    return btn;
  }

  function makeMenuItem(label, iconName, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "action-menu-item";
    btn.innerHTML = `${iconName ? ICONS[iconName] : ""}<span>${escapeHtml(label)}</span>`;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      closeActionMenus();
      onClick(btn);
    });
    return btn;
  }

  function closeActionMenus(except = null) {
    document.querySelectorAll(".action-menu").forEach((menu) => {
      if (menu !== except) menu.hidden = true;
    });
  }

  function toggleActionMenu(menu) {
    const show = menu.hidden;
    closeActionMenus(menu);
    menu.hidden = !show;
  }

  function closeFloatingMenu() {
    if (state.floatingMenu) {
      state.floatingMenu.remove();
      state.floatingMenu = null;
    }
  }

  function openFloatingMenu(anchor, entries) {
    closeFloatingMenu();
    const menu = document.createElement("div");
    menu.className = "floating-menu";
    menu.style.visibility = "hidden";
    entries.forEach((entry) => {
      if (entry.separator) {
        const sep = document.createElement("div");
        sep.className = "floating-menu-sep";
        menu.appendChild(sep);
        return;
      }
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "floating-menu-item";
      if (entry.active) btn.classList.add("is-active");
      if (entry.danger) btn.classList.add("is-danger");
      btn.innerHTML =
        (entry.icon ? ICONS[entry.icon] : "") +
        `<span>${escapeHtml(entry.label)}</span>`;
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        closeFloatingMenu();
        entry.onClick();
      });
      menu.appendChild(btn);
    });
    document.body.appendChild(menu);
    state.floatingMenu = menu;

    const rect = anchor.getBoundingClientRect();
    const width = menu.offsetWidth || 190;
    const height = menu.offsetHeight || 0;
    let left = Math.min(rect.left, window.innerWidth - width - 8);
    left = Math.max(8, left);
    let top = rect.bottom + 6;
    if (top + height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - height - 6);
    }
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;
    menu.style.visibility = "visible";
  }

  function feedbackKey(turn, text) {
    return `${state.sid || "local"}:${turn}:${hashText(text)}`;
  }

  function getFeedback(turn, text) {
    try {
      return localStorage.getItem(FEEDBACK_KEY + ":" + feedbackKey(turn, text)) || "";
    } catch (e) {
      return "";
    }
  }

  function setFeedback(turn, text, value) {
    try {
      const key = FEEDBACK_KEY + ":" + feedbackKey(turn, text);
      if (value) localStorage.setItem(key, value);
      else localStorage.removeItem(key);
    } catch (e) {}
    // 同步到后端，便于统计（失败不影响本地体验）
    try {
      fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sid: state.sid,
          turn,
          text,
          value,
        }),
      }).catch(() => {});
    } catch (e) {}
  }

  function loadFavorites() {
    try {
      const raw = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (e) {
      return [];
    }
  }

  function saveFavorites(items) {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(items));
    } catch (e) {}
  }

  function favoriteKey(turn, text) {
    return `${state.sid || "local"}:${turn}:${hashText(text)}`;
  }

  function isFavorite(turn, text) {
    const key = favoriteKey(turn, text);
    return loadFavorites().some((item) => item.key === key);
  }

  function toggleFavorite(turn, text, btn) {
    const key = favoriteKey(turn, text);
    const items = loadFavorites();
    const idx = items.findIndex((item) => item.key === key);
    if (idx >= 0) {
      items.splice(idx, 1);
      saveFavorites(items);
      if (btn) btn.classList.remove("is-active");
      toast("已取消收藏");
    } else {
      items.unshift({
        key,
        text,
        title: state.currentTitle,
        sid: state.sid,
        turn,
        time: Date.now(),
      });
      saveFavorites(items.slice(0, 200));
      if (btn) btn.classList.add("is-active");
      toast("已收藏");
    }
  }

  function renderFavorites() {
    if (!favList) return;
    const items = loadFavorites();
    if (!items.length) {
      favList.innerHTML = '<div class="empty-conv">还没有收藏内容</div>';
      return;
    }
    favList.innerHTML = items
      .map((item, idx) => {
        const title = escapeHtml(item.title || "对话");
        const preview = escapeHtml(String(item.text || "").slice(0, 400));
        const when = relativeTime((item.time || 0) / 1000);
        return (
          `<div class="fav-item" data-idx="${idx}">` +
          `<div class="fav-meta"><span class="fav-title">${title}</span>` +
          `<span class="fav-time">${escapeHtml(when)}</span></div>` +
          `<div class="fav-text">${preview}</div>` +
          `<div class="fav-actions">` +
          `<button type="button" data-act="open">打开会话</button>` +
          `<button type="button" data-act="copy">复制</button>` +
          `<button type="button" data-act="del" class="danger">删除</button>` +
          `</div></div>`
        );
      })
      .join("");
  }

  function openFavorites() {
    if (!favLayer) return;
    renderFavorites();
    favLayer.hidden = false;
  }

  function closeFavorites() {
    if (favLayer) favLayer.hidden = true;
  }

  async function shareAnswer(text) {
    try {
      if (navigator.share) {
        await navigator.share({ title: "MynaChat 回答", text });
        return;
      }
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
    await copyText(text);
    toast("分享内容已复制");
  }

  let currentUtterance = null;
  let currentSpeakBtn = null;

  function stopSpeaking() {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    if (currentSpeakBtn) currentSpeakBtn.classList.remove("is-active");
    currentSpeakBtn = null;
    currentUtterance = null;
  }

  function toggleSpeak(text, btn) {
    if (!("speechSynthesis" in window)) {
      toast("当前浏览器不支持朗读", "error");
      return;
    }
    if (currentSpeakBtn === btn) {
      stopSpeaking();
      return;
    }
    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "zh-CN";
    utterance.onend = () => {
      if (currentUtterance === utterance) {
        btn.classList.remove("is-active");
        currentUtterance = null;
        currentSpeakBtn = null;
      }
    };
    utterance.onerror = () => {
      if (currentUtterance === utterance) {
        btn.classList.remove("is-active");
        currentUtterance = null;
        currentSpeakBtn = null;
      }
    };
    currentUtterance = utterance;
    currentSpeakBtn = btn;
    btn.classList.add("is-active");
    window.speechSynthesis.speak(utterance);
  }

  async function regenerateMessage(turn, node) {
    if (state.sending) return;
    if (!state.sid) {
      toast("当前会话不可用", "error");
      return;
    }
    if (typeof turn !== "number" || turn < 0) {
      toast("无法定位这条回答");
      return;
    }
    if (!state.model) {
      toast("模型尚未就绪", "error");
      return;
    }
    node.style.display = "none";
    setBusy(true);
    const view = createStreamView();
    try {
      await streamChat("", view, {
        sid: state.sid,
        model: state.model,
        turn,
        tools: selectedToolNames(),
        lang: state.lang,
      }, "/api/regenerate/stream");
      setStatus(true);
    } catch (err) {
      node.style.display = "";
      const detail = err && err.message ? err.message : String(err);
      view.fail(detail);
      setStatus(false, detail);
    } finally {
      setBusy(false);
      // 重新生成可能丢弃后续轮次，重新拉取以保持界面与后端一致
      await reloadCurrentConversation();
      refreshConversations();
    }
  }

  async function deleteTurn(turn) {
    if (!state.sid) {
      toast("当前会话不可用", "error");
      return;
    }
    if (!window.confirm("确定删除这条回答及对应的提问吗？")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/message/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sid: state.sid,
          turn,
          model: state.model,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setBusy(false);
      if (data.empty) {
        startNewChat(false);
      } else {
        await reloadCurrentConversation();
      }
      refreshConversations();
    } catch (err) {
      toast(err && err.message ? err.message : "删除失败", "error");
    } finally {
      setBusy(false);
    }
  }

  function openEditor(text, turn, kind = "assistant") {
    state.editingTurn = turn;
    state.editingKind = kind;
    editText.value = text;
    editLayer.hidden = false;
    editText.focus();
  }

  function closeEditor() {
    editLayer.hidden = true;
    state.editingTurn = null;
    state.editingKind = "assistant";
  }

  function editUserMessage(turn, text) {
    if (state.sending) {
      toast("请等待当前回复完成");
      return;
    }
    openEditor(text, turn, "user");
  }

  async function editUserAndStream(turn, text) {
    if (!state.sid) {
      toast("当前会话不可用", "error");
      return;
    }
    if (!state.model) {
      toast("模型尚未就绪", "error");
      return;
    }
    setBusy(true);
    const view = createStreamView();
    scrollBottom();
    try {
      await streamChat("", view, {
        sid: state.sid,
        model: state.model,
        turn,
        text,
        tools: selectedToolNames(),
        lang: state.lang,
      }, "/api/message/edit-user");
      setStatus(true);
    } catch (err) {
      const detail = err && err.message ? err.message : String(err);
      view.fail(detail);
      setStatus(false, detail);
    } finally {
      setBusy(false);
      // 编辑可能发生在历史轮次，重新拉取以校正顺序与被丢弃的后续轮次
      await reloadCurrentConversation();
    }
  }

  async function saveEditor() {
    if (!state.sid || state.editingTurn === null) {
      toast("当前会话不可用", "error");
      return;
    }
    const text = editText.value.trim();
    if (!text) {
      toast("内容不能为空", "error");
      return;
    }
    const turn = state.editingTurn;
    const kind = state.editingKind;
    if (kind === "user") {
      closeEditor();
      await editUserAndStream(turn, text);
      return;
    }
    editSave.disabled = true;
    try {
      const res = await fetch("/api/message/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sid: state.sid,
          turn,
          text,
          model: state.model,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      closeEditor();
      await reloadCurrentConversation();
      refreshConversations();
      toast("已保存");
    } catch (err) {
      toast(err && err.message ? err.message : "保存失败", "error");
    } finally {
      editSave.disabled = false;
    }
  }

  function buildActions(text, bubble, turn, node) {
    const wrap = document.createElement("div");
    wrap.className = "msg-actions";

    const copyGroup = document.createElement("div");
    copyGroup.className = "action-group";
    const copyMain = makeIconButton("copy", "复制为 Markdown", (btn) => {
      copyText(text, btn);
    });
    const copyChevron = makeIconButton("chevron", "复制选项", () => {
      toggleActionMenu(copyMenu);
    });
    const copyMenu = document.createElement("div");
    copyMenu.className = "action-menu copy-menu";
    copyMenu.hidden = true;
    copyMenu.appendChild(makeMenuItem("复制为 Markdown", null, () => {
      copyText(text);
    }));
    copyMenu.appendChild(makeMenuItem("复制", null, () => {
      copyText(plainTextOf(bubble));
    }));
    copyGroup.appendChild(copyMain);
    copyGroup.appendChild(copyChevron);
    copyGroup.appendChild(copyMenu);
    wrap.appendChild(copyGroup);

    const savedFeedback = getFeedback(turn, text);
    const likeBtn = makeIconButton("like", "有帮助", () => {
      const next = getFeedback(turn, text) === "up" ? "" : "up";
      setFeedback(turn, text, next);
      likeBtn.classList.toggle("is-active", next === "up");
      dislikeBtn.classList.remove("is-active");
      if (next) toast("感谢反馈");
    });
    const dislikeBtn = makeIconButton("dislike", "没有帮助", () => {
      const next = getFeedback(turn, text) === "down" ? "" : "down";
      setFeedback(turn, text, next);
      dislikeBtn.classList.toggle("is-active", next === "down");
      likeBtn.classList.remove("is-active");
      if (next) toast("感谢反馈，我们会继续改进");
    });
    if (savedFeedback === "up") likeBtn.classList.add("is-active");
    if (savedFeedback === "down") dislikeBtn.classList.add("is-active");
    wrap.appendChild(likeBtn);
    wrap.appendChild(dislikeBtn);

    wrap.appendChild(makeIconButton("share", "分享", () => {
      shareAnswer(plainTextOf(bubble));
    }));
    wrap.appendChild(makeIconButton("speak", "朗读", (btn) => {
      toggleSpeak(plainTextOf(bubble), btn);
    }));
    wrap.appendChild(makeIconButton("refresh", "重新生成", () => {
      regenerateMessage(turn, node);
    }));

    const moreGroup = document.createElement("div");
    moreGroup.className = "action-group";
    const moreMenu = document.createElement("div");
    moreMenu.className = "action-menu more-menu";
    moreMenu.hidden = true;

    moreMenu.appendChild(makeMenuItem("转文档编辑", "edit", () => {
      openEditor(text, turn);
    }));
    const favItem = makeMenuItem(
      isFavorite(turn, text) ? "取消收藏" : "收藏",
      "star",
      () => {
        toggleFavorite(turn, text, favItem);
        favItem.querySelector("span").textContent =
          isFavorite(turn, text) ? "取消收藏" : "收藏";
      },
    );
    if (isFavorite(turn, text)) favItem.classList.add("is-active");
    moreMenu.appendChild(favItem);
    moreMenu.appendChild(makeMenuItem("删除", "trash", () => {
      deleteTurn(turn);
    }));

    const moreBtn = makeIconButton("dots", "更多", () => {
      toggleActionMenu(moreMenu);
    });
    moreGroup.appendChild(moreBtn);
    moreGroup.appendChild(moreMenu);
    wrap.appendChild(moreGroup);

    return wrap;
  }

  // ---------- 普通消息 ----------
  function addMessage(role, text, opts = {}) {
    const {
      tools = [], elapsed = null, error = false, files = [], images = [],
      force = false, turn = null,
    } = opts;
    hideWelcome();

    const node = document.createElement("div");
    node.className = `msg ${role}`;

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = role === "user" ? "🧑" : "🤖";

    const wrap = document.createElement("div");
    wrap.className = "bubble-wrap";

    const bubble = document.createElement("div");
    bubble.className = "bubble";
    if (error) bubble.classList.add("is-error");

    if (images.length) {
      const imagesEl = document.createElement("div");
      imagesEl.className = "msg-images";
      images.forEach((img) => {
        const el = document.createElement("img");
        el.src = img.dataUrl || img;
        el.alt = img.name || "图片";
        imagesEl.appendChild(el);
      });
      bubble.appendChild(imagesEl);
    }

    if (files.length) {
      const filesEl = document.createElement("div");
      filesEl.className = "files";
      files.forEach((name) => {
        const chip = document.createElement("span");
        chip.className = "file-chip";
        chip.textContent = `📎 ${name}`;
        filesEl.appendChild(chip);
      });
      bubble.appendChild(filesEl);
    }

    const body = document.createElement("div");
    body.innerHTML = renderMarkdown(text);
    bubble.appendChild(body);
    decorateCodeBlocks(bubble);
    enhanceRich(bubble);
    wrap.appendChild(bubble);

    const meta = document.createElement("div");
    meta.className = "meta";
    const metaBits = [];
    if (tools.length) {
      metaBits.push(
        `<span class="tool-chip">🛠 调用工具 ${tools.map(escapeHtml).join(", ")}</span>`
      );
    }
    if (elapsed !== null && elapsed !== undefined && !error) {
      metaBits.push(`<span>用时 ${escapeHtml(String(elapsed))}s</span>`);
    }
    meta.innerHTML = metaBits.join("");
    if (role === "assistant" && !error) {
      if (typeof turn === "number") {
        state.lastTurn = Math.max(state.lastTurn, turn);
      }
      wrap.appendChild(meta);
      wrap.appendChild(buildActions(text, bubble, turn, node));
    } else {
      if (role === "user" && typeof turn === "number") {
        // 用户消息支持「编辑提问并重发」
        meta.appendChild(makeIconButton("edit", "编辑提问", () => {
          editUserMessage(turn, text);
        }));
      }
      meta.appendChild(makeCopyButton(text));
      wrap.appendChild(meta);
    }

    node.appendChild(avatar);
    node.appendChild(wrap);

    const shouldStick = force || nearBottom();
    chat.appendChild(node);
    if (shouldStick) scrollBottom();
    return node;
  }

  // ---------- 工具详情 / 来源 / 用量 ----------
  function usageLabel(usage, chars) {
    if (usage && (usage.input_tokens || usage.output_tokens || usage.total_tokens)) {
      const input = Number(usage.input_tokens || 0);
      const output = Number(usage.output_tokens || 0);
      const total = Number(usage.total_tokens || input + output);
      return `Token ${input}+${output}=${total}`;
    }
    if (chars) return `约 ${chars} 字`;
    return "";
  }

  function toolDetailsHtml(details) {
    if (!Array.isArray(details) || !details.length) return "";
    const items = details.map((d) => {
      const name = escapeHtml(String(d.name || "tool"));
      const args = String(d.args || "").trim();
      const content = String(d.content || "").trim();
      return (
        `<details class="tool-call"><summary>🛠 ${name}</summary>` +
        (args
          ? `<div class="tool-arg"><b>参数</b><pre>${escapeHtml(args)}</pre></div>`
          : "") +
        (content
          ? `<div class="tool-out"><b>结果</b><pre>${escapeHtml(content)}</pre></div>`
          : "") +
        `</details>`
      );
    });
    return `<div class="tool-details">${items.join("")}</div>`;
  }

  function sourcesHtml(items) {
    if (!Array.isArray(items) || !items.length) return "";
    const cards = items
      .filter((it) => it && it.url)
      .map(
        (it) =>
          `<a class="source-card" href="${escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer">` +
          `<span class="source-title">${escapeHtml(it.title || it.url)}</span>` +
          `<span class="source-url">${escapeHtml(it.url)}</span></a>`
      )
      .join("");
    if (!cards) return "";
    return `<div class="sources"><div class="sources-title">来源</div>${cards}</div>`;
  }

  // ---------- 流式消息 ----------
  function createStreamView() {
    hideWelcome();

    const node = document.createElement("div");
    node.className = "msg assistant";

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = "🤖";

    const wrap = document.createElement("div");
    wrap.className = "bubble-wrap";

    const bubble = document.createElement("div");
    bubble.className = "bubble streaming";
    bubble.innerHTML =
      '<span class="typing-dot"></span>' +
      '<span class="typing-dot"></span>' +
      '<span class="typing-dot"></span>';

    const meta = document.createElement("div");
    meta.className = "meta";
    meta.hidden = true;

    wrap.appendChild(bubble);
    wrap.appendChild(meta);
    node.appendChild(avatar);
    node.appendChild(wrap);
    chat.appendChild(node);
    if (nearBottom()) scrollBottom();

    let raw = "";
    let elapsed = null;
    let finished = false;
    let scheduled = false;
    let usage = null;
    let finalChars = 0;
    const tools = [];
    const toolDetails = [];
    const sources = [];

    function paintStreaming() {
      if (!raw || finished) return;
      bubble.innerHTML =
        renderMarkdown(raw) + '<span class="stream-cursor"></span>';
      if (nearBottom()) scrollBottom();
    }

    function paintMeta(running) {
      const bits = [];
      if (tools.length) {
        bits.push(
          `<span class="tool-chip ${running ? "is-running" : ""}">` +
            `${running ? "🛠 正在调用" : "🛠 已调用"} ` +
            `${tools.map(escapeHtml).join(", ")}</span>`
        );
      }
      if (!running && elapsed !== null) {
        bits.push(`<span>用时 ${escapeHtml(String(elapsed))}s</span>`);
      }
      if (!running) {
        const usageText = usageLabel(usage, finalChars);
        if (usageText) {
          bits.push(`<span class="usage-chip">${escapeHtml(usageText)}</span>`);
        }
      }
      if (bits.length) {
        meta.hidden = false;
        meta.innerHTML = bits.join("");
      }
    }

    return {
      push(text) {
        if (!text || finished) return;
        raw += text;
        if (!scheduled) {
          scheduled = true;
          requestAnimationFrame(() => {
            scheduled = false;
            paintStreaming();
          });
        }
      },
      tool(name) {
        if (!name || tools.includes(name)) return;
        tools.push(name);
        paintMeta(true);
        if (nearBottom()) scrollBottom();
      },
      toolResult(detail) {
        if (!detail || !detail.name) return;
        toolDetails.push(detail);
      },
      addSources(items) {
        if (!Array.isArray(items)) return;
        const seen = new Set(sources.map((s) => s.url));
        items.forEach((it) => {
          if (it && it.url && !seen.has(it.url)) {
            seen.add(it.url);
            sources.push(it);
          }
        });
      },
      finish(sec, turn = null, usageData = null, detailList = null) {
        if (finished) return;
        finished = true;
        if (sec !== null && sec !== undefined) elapsed = sec;
        if (usageData && typeof usageData === "object") usage = usageData;
        if (Array.isArray(detailList) && detailList.length) {
          // 以 done 事件里的完整明细为准，避免与增量事件重复
          toolDetails.length = 0;
          toolDetails.push(...detailList);
        }
        bubble.classList.remove("streaming");
        const finalText = raw || "（模型没有返回内容）";
        finalChars = finalText.length;
        bubble.innerHTML = renderMarkdown(finalText);
        decorateCodeBlocks(bubble);
        enhanceRich(bubble);
        // 工具调用详情 + 来源引用卡片
        const extras = document.createElement("div");
        extras.className = "msg-extras";
        extras.innerHTML =
          toolDetailsHtml(toolDetails) + sourcesHtml(sources);
        if (extras.innerHTML) wrap.insertBefore(extras, meta);
        paintMeta(false);
        meta.hidden = false;
        if (typeof turn === "number") {
          state.lastTurn = Math.max(state.lastTurn, turn);
        }
        wrap.appendChild(buildActions(finalText, bubble, turn, node));
        if (nearBottom()) scrollBottom();
      },
      fail(message) {
        if (finished) return;
        finished = true;
        bubble.classList.remove("streaming");
        if (raw) {
          raw += `\n\n> ⚠️ ${message}`;
          bubble.innerHTML = renderMarkdown(raw);
          bubble.classList.add("is-error");
          decorateCodeBlocks(bubble);
          enhanceRich(bubble);
        } else {
          bubble.classList.add("is-error");
          bubble.innerHTML = renderMarkdown("⚠️ " + message);
        }
        paintMeta(false);
        if (raw) {
          meta.appendChild(makeCopyButton(raw));
          meta.hidden = false;
        }
        if (nearBottom()) scrollBottom();
      },
    };
  }

  // ---------- SSE ----------
  async function streamChat(message, view, payload, endpoint = "/api/chat/stream") {
    const started = performance.now();
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      let data = {};
      try {
        data = await res.json();
      } catch (e) {}
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    if (!res.body) {
      throw new Error("当前浏览器不支持流式响应");
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let sawDone = false;

    const handleBlock = (block) => {
      for (const rawLine of block.split("\n")) {
        const line = rawLine.replace(/\r$/, "");
        if (!line.startsWith("data:")) continue;
        const payloadText = line.slice(5).trim();
        if (!payloadText) continue;
        let evt;
        try {
          evt = JSON.parse(payloadText);
        } catch (e) {
          continue;
        }
        switch (evt.type) {
          case "sid":
            rememberSid(evt.sid);
            break;
          case "token":
            view.push(evt.text);
            break;
          case "tool":
            view.tool(evt.name);
            break;
          case "tool_result":
            if (view.toolResult) view.toolResult(evt);
            break;
          case "sources":
            if (view.addSources) view.addSources(evt.items);
            break;
          case "done":
            view.finish(evt.elapsed, evt.turn, evt.usage, evt.tool_details);
            sawDone = true;
            if (evt.title) setChatTitle(evt.title);
            if (evt.stopped) toast("已停止生成");
            if (evt.compacted) {
              toast("已压缩历史上下文");
              Promise.resolve().then(() => reloadCurrentConversation());
            }
            refreshConversations();
            break;
          case "error":
            throw new Error(evt.error || "生成失败");
          default:
            break;
        }
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let sep;
      while ((sep = buffer.indexOf("\n\n")) >= 0) {
        const block = buffer.slice(0, sep);
        buffer = buffer.slice(sep + 2);
        handleBlock(block);
      }
    }
    buffer += decoder.decode();
    if (buffer.trim()) handleBlock(buffer);

    if (!sawDone) {
      view.finish(((performance.now() - started) / 1000).toFixed(1));
    }
  }

  // ---------- 发送 ----------
  async function send(text) {
    const message = String(text || "").trim();
    if (state.sending) return;
    if (!message && !state.attachments.length && !state.images.length) return;
    if (!state.model) {
      toast("模型尚未就绪，请稍后再试", "error");
      return;
    }
    if (state.images.length && !state.modelVision) {
      toast("当前模型不支持图片输入，请切换到多模态模型", "error");
      return;
    }

    const attachments = state.attachments.map((a) => ({
      name: a.name,
      text: a.text,
    }));
    const images = state.images.map((img) => ({
      name: img.name,
      mime: img.mime,
      data: img.data,
    }));
    const imagePreviews = state.images.map((img) => ({
      name: img.name,
      dataUrl: img.dataUrl,
    }));
    const fileNames = state.attachments.map((a) => a.name);
    const online = state.online;
    const defaultText = state.images.length
      ? "请描述并分析这些图片。"
      : "请阅读附件并总结要点。";
    const effectiveText = message || defaultText;

    // 先清掉当前输入框草稿（此时仍可能挂在 __new__ 键上）
    saveDraft("");
    // 新会话先在本地生成 sid，保证「停止生成」在首帧到达前也能定位
    if (!state.sid) rememberSid(genSid());
    setBusy(true);
    addMessage("user", effectiveText, {
      files: fileNames,
      images: imagePreviews,
      force: true,
    });
    input.value = "";
    autoResize();
    clearAttachments();
    clearImages();

    const view = createStreamView();
    scrollBottom();

    try {
      await streamChat(effectiveText, view, {
        sid: state.sid,
        message,
        model: state.model,
        online,
        attachments,
        images,
        tools: selectedToolNames(),
        lang: state.lang,
      });
      setStatus(true);
    } catch (err) {
      const detail = err && err.message ? err.message : String(err);
      view.fail(detail);
      setStatus(false, detail);
    } finally {
      setBusy(false);
      refreshConversations();
      input.focus();
    }
  }

  // ---------- 会话列表 ----------
  function setChatTitle(title) {
    state.currentTitle = String(title || "新对话").replace(/^📌\s*/, "") || "新对话";
    chatTitle.textContent = state.currentTitle;
    chatTitle.title = state.currentTitle;
  }

  function relativeTime(ts) {
    if (!ts) return "";
    const diff = Math.max(0, Date.now() / 1000 - ts);
    if (diff < 60) return "刚刚";
    if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
    if (diff < 7 * 86400) return `${Math.floor(diff / 86400)} 天前`;
    const d = new Date(ts * 1000);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  }

  function categoryName(id) {
    const cat = state.categories.find((c) => c.id === id);
    return cat ? cat.name : "未分类";
  }

  function convItemHtml(c) {
    const active = c.sid === state.sid ? " active" : "";
    const title = escapeHtml(c.title);
    const pinBadge = c.pinned ? "📌 " : "";
    return (
      `<div class="conv-item${active}" role="button" tabindex="0" data-sid="${escapeHtml(c.sid)}" data-category="${escapeHtml(c.category || "")}" data-pinned="${c.pinned ? "1" : "0"}" title="${title}">` +
      `<div class="conv-main"><div class="conv-title">${pinBadge}${title}</div>` +
      `<div class="conv-time">${escapeHtml(relativeTime(c.updated))}</div></div>` +
      `<button class="conv-more" type="button" data-more="${escapeHtml(c.sid)}" title="分类 / 更多">⋯</button>` +
      `<button class="conv-del" type="button" data-del="${escapeHtml(c.sid)}" title="删除对话">×</button>` +
      `</div>`
    );
  }

  function saveGroupState() {
    try {
      localStorage.setItem(GROUP_STATE_KEY, JSON.stringify(state.groupState));
    } catch (e) {}
  }

  function isGroupCollapsed(catId) {
    const key = catId || "";
    if (Object.prototype.hasOwnProperty.call(state.groupState, key)) {
      return state.groupState[key] === "closed";
    }
    // 未分类、置顶默认展开；自定义分类像文件夹一样默认收起
    return key !== "" && key !== "__pinned__";
  }

  function setGroupState(catId, open) {
    state.groupState[catId || ""] = open ? "open" : "closed";
    saveGroupState();
  }

  function updateGroupDom(catId, open) {
    const group = [...convList.querySelectorAll(".conv-group")]
      .find((g) => (g.dataset.catId || "") === (catId || ""));
    if (!group) return;
    group.classList.toggle("collapsed", !open);
    const head = group.querySelector(".conv-group-head");
    if (head) head.setAttribute("aria-expanded", open ? "true" : "false");
    const folder = group.querySelector(".group-folder");
    if (folder) folder.textContent = open ? "📂" : "📁";
  }

  function toggleGroup(catId) {
    const key = catId || "";
    const nextOpen = isGroupCollapsed(key); // 收起 -> 展开；展开 -> 收起
    setGroupState(key, nextOpen);
    updateGroupDom(key, nextOpen);
  }

  function convGroupHtml(name, catId, items, manage) {
    const open = !isGroupCollapsed(catId);
    const head =
      `<div class="conv-group-head" data-group-id="${escapeHtml(catId)}" role="button" tabindex="0" aria-expanded="${open ? "true" : "false"}">` +
      `<span class="group-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg></span>` +
      `<span class="group-folder">${open ? "📂" : "📁"}</span>` +
      `<span class="group-name">${escapeHtml(name)}</span>` +
      `<span class="group-count">${items.length}</span>` +
      (manage
        ? `<button class="group-more" type="button" data-cat-id="${escapeHtml(catId)}" title="分类操作">⋯</button>`
        : "") +
      `</div>`;
    const body = items.length
      ? items.map(convItemHtml).join("")
      : '<div class="group-empty">暂无对话</div>';
    return `<div class="conv-group${open ? "" : " collapsed"}" data-cat-id="${escapeHtml(catId)}">${head}<div class="conv-group-items">${body}</div></div>`;
  }

  function renderConversations(items) {
    const cats = state.categories;
    const valid = new Set(cats.map((c) => c.id));
    const pinned = items.filter((c) => c.pinned);
    const rest = items.filter((c) => !c.pinned);
    const uncategorized = rest.filter(
      (c) => !c.category || !valid.has(c.category)
    );
    const groups = [];
    // 置顶会话统一显示在顶部
    if (pinned.length) {
      groups.push(convGroupHtml("置顶", "__pinned__", pinned, false));
    }
    if (uncategorized.length || (!cats.length && !pinned.length)) {
      groups.push(convGroupHtml("未分类", "", uncategorized, false));
    }
    cats.forEach((cat) => {
      groups.push(
        convGroupHtml(
          cat.name,
          cat.id,
          rest.filter((c) => c.category === cat.id),
          true
        )
      );
    });
    if (!items.length && !cats.length) {
      convList.innerHTML =
        '<div class="empty-conv">暂无历史对话<br>发送第一条消息后会出现在这里</div>';
      return;
    }
    convList.innerHTML = groups.join("");
  }

  async function refreshConversations() {
    try {
      const res = await fetch("/api/conversations");
      if (!res.ok) return;
      const data = await res.json();
      const items = Array.isArray(data.conversations) ? data.conversations : [];
      state.categories = Array.isArray(data.categories) ? data.categories : [];
      if (state.sid) {
        const cur = items.find((c) => c.sid === state.sid);
        if (cur) {
          const key = cur.category || "";
          if (!Object.prototype.hasOwnProperty.call(state.groupState, key)) {
            state.groupState[key] = "open";
            saveGroupState();
          }
          setChatTitle(cur.title);
        }
      }
      // 搜索框有内容时保持搜索结果，不被普通列表刷新覆盖
      if (convSearch && convSearch.value.trim()) {
        runSearch(convSearch.value);
        return;
      }
      renderConversations(items);
    } catch (e) {}
  }

  async function createCategory(promptText = "新分类名称") {
    const name = window.prompt(promptText, "");
    if (name === null) return null;
    const trimmed = name.trim();
    if (!trimmed) {
      toast("分类名称不能为空", "error");
      return null;
    }
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      if (data.category) setGroupState(data.category.id, true);
      await refreshConversations();
      toast("分类已创建");
      return data.category || null;
    } catch (err) {
      toast(err && err.message ? err.message : "创建分类失败", "error");
      return null;
    }
  }

  async function assignCategory(sid, category) {
    try {
      const res = await fetch("/api/conversation/category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sid, category }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setGroupState(category || "", true);
      await refreshConversations();
      toast(category ? `已移动到「${categoryName(category)}」` : "已移到未分类");
    } catch (err) {
      toast(err && err.message ? err.message : "移动失败", "error");
    }
  }

  async function renameCategory(category) {
    const name = window.prompt("重命名分类", category.name);
    if (name === null) return;
    const trimmed = name.trim();
    if (!trimmed) {
      toast("分类名称不能为空", "error");
      return;
    }
    try {
      const res = await fetch("/api/categories/rename", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: category.id, name: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      await refreshConversations();
      toast("分类已重命名");
    } catch (err) {
      toast(err && err.message ? err.message : "重命名失败", "error");
    }
  }

  async function deleteCategory(category) {
    if (!window.confirm(`删除分类「${category.name}」？其下对话会移到未分类。`)) {
      return;
    }
    try {
      const res = await fetch("/api/categories/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: category.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      delete state.groupState[category.id];
      saveGroupState();
      await refreshConversations();
      toast("分类已删除");
    } catch (err) {
      toast(err && err.message ? err.message : "删除分类失败", "error");
    }
  }

  function conversationTitleOf(sid) {
    const item = [...convList.querySelectorAll(".conv-item")]
      .find((el) => el.dataset.sid === sid);
    const node = item ? item.querySelector(".conv-title") : null;
    return (node ? node.textContent : "对话").replace(/^📌\s*/, "").trim() || "对话";
  }

  async function renameConversation(sid) {
    const current = conversationTitleOf(sid);
    const name = window.prompt("重命名对话", current);
    if (name === null) return;
    const title = name.trim();
    if (!title) {
      toast("标题不能为空", "error");
      return;
    }
    try {
      const res = await fetch("/api/conversation/rename", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sid, title }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      if (sid === state.sid) setChatTitle(data.title || title);
      await refreshConversations();
      toast("已重命名");
    } catch (err) {
      toast(err && err.message ? err.message : "重命名失败", "error");
    }
  }

  async function pinConversation(sid, pinned) {
    try {
      const res = await fetch("/api/conversation/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sid, pinned }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      await refreshConversations();
      toast(pinned ? "已置顶" : "已取消置顶");
    } catch (err) {
      toast(err && err.message ? err.message : "操作失败", "error");
    }
  }

  function downloadText(filename, text) {
    const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportConversation(sid) {
    const title = conversationTitleOf(sid);
    const messages = await fetchHistory(sid);
    if (!messages.length) {
      toast("该会话还没有内容", "error");
      return;
    }
    const stamp = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const dateStr = `${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(stamp.getDate())}`;
    const lines = [
      `# ${title}`,
      "",
      `> 导出时间：${stamp.toLocaleString()}`,
      "",
    ];
    for (const m of messages) {
      if (!m || !m.text) continue;
      lines.push(`## ${m.role === "user" ? "我" : "MynaChat"}`);
      lines.push("");
      lines.push(m.text);
      lines.push("");
    }
    const safe = title.replace(/[\\/:*?"<>|]+/g, "_").slice(0, 60) || "conversation";
    downloadText(`${safe}-${dateStr}.md`, lines.join("\n"));
    toast("已导出 Markdown");
  }

  async function clearAllConversations() {
    if (state.sending) {
      toast("请等待当前回复完成");
      return;
    }
    if (!window.confirm("确定清空全部会话？此操作不可恢复。")) return;
    try {
      const res = await fetch("/api/conversations/clear", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      startNewChat(false);
      await refreshConversations();
      toast(`已清空 ${data.removed || 0} 个会话`);
    } catch (err) {
      toast(err && err.message ? err.message : "清空失败", "error");
    }
  }

  function renderSearchResults(query, results) {
    if (!results.length) {
      convList.innerHTML =
        `<div class="empty-conv">没有找到「${escapeHtml(query)}」相关的对话</div>`;
      return;
    }
    convList.innerHTML = results
      .map((r) => {
        const active = r.sid === state.sid ? " active" : "";
        const snippet = r.snippet
          ? `<div class="conv-snippet">${escapeHtml(r.snippet)}</div>`
          : "";
        return (
          `<div class="conv-item${active}" role="button" tabindex="0" data-sid="${escapeHtml(r.sid)}" data-category="" data-pinned="${r.pinned ? "1" : "0"}" title="${escapeHtml(r.title)}">` +
          `<div class="conv-main"><div class="conv-title">${escapeHtml(r.title)}</div>${snippet}` +
          `<div class="conv-time">${escapeHtml(relativeTime(r.updated))}</div></div>` +
          `</div>`
        );
      })
      .join("");
  }

  let searchTimer = null;
  async function runSearch(query) {
    const q = String(query || "").trim();
    state.searchQuery = q;
    if (!q) {
      refreshConversations();
      return;
    }
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (!res.ok) return;
      const data = await res.json();
      renderSearchResults(q, Array.isArray(data.results) ? data.results : []);
    } catch (e) {}
  }

  function openConversationMenu(sid, anchor) {
    const item = [...convList.querySelectorAll(".conv-item")]
      .find((el) => el.dataset.sid === sid);
    const conv = item ? { category: item.dataset.category || "" } : { category: "" };
    const pinned = !!item && item.dataset.pinned === "1";
    const entries = [];
    entries.push({
      label: "重命名",
      icon: "edit",
      onClick: () => renameConversation(sid),
    });
    entries.push({
      label: pinned ? "取消置顶" : "置顶",
      icon: "star",
      onClick: () => pinConversation(sid, !pinned),
    });
    entries.push({
      label: "导出 Markdown",
      onClick: () => exportConversation(sid),
    });
    entries.push({ separator: true });
    entries.push({
      label: "未分类",
      active: !conv.category,
      onClick: () => assignCategory(sid, ""),
    });
    state.categories.forEach((cat) => {
      entries.push({
        label: cat.name,
        active: conv.category === cat.id,
        onClick: () => assignCategory(sid, cat.id),
      });
    });
    entries.push({ separator: true });
    entries.push({
      label: "新建分类并移动…",
      onClick: async () => {
        const cat = await createCategory();
        if (cat) await assignCategory(sid, cat.id);
      },
    });
    entries.push({ separator: true });
    entries.push({
      label: "删除对话",
      icon: "trash",
      danger: true,
      onClick: () => deleteConversation(sid, sid === state.sid),
    });
    openFloatingMenu(anchor, entries);
  }

  function openCategoryMenu(category, anchor) {
    openFloatingMenu(anchor, [
      {
        label: "重命名分类",
        icon: "edit",
        onClick: () => renameCategory(category),
      },
      {
        label: "删除分类",
        icon: "trash",
        danger: true,
        onClick: () => deleteCategory(category),
      },
    ]);
  }

  async function fetchHistory(sid) {
    try {
      const res = await fetch(`/api/history?sid=${encodeURIComponent(sid)}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.messages) ? data.messages : [];
    } catch (e) {
      return [];
    }
  }

  async function openConversation(sid, title) {
    if (!sid) return;
    stopSpeaking();
    if (state.sending) {
      toast("请等待当前回复完成");
      return;
    }
    if (sid === state.sid && chat.querySelector(".msg")) {
      if (mqMobile.matches) setSidebarHidden(true);
      return;
    }
    rememberSid(sid);
    setChatTitle(title || "对话");
    chat.innerHTML = "";
    state.lastTurn = -1;
    // 恢复该会话未发送的草稿
    input.value = loadDraft();
    autoResize();
    const messages = await fetchHistory(sid);
    if (!messages.length) {
      restoreWelcome();
    } else {
      hideWelcome();
      state.lastTurn = -1;
      for (const m of messages) {
        if (!m || !m.text) continue;
        addMessage(m.role === "user" ? "user" : "assistant", m.text, {
          force: false,
          turn: m.turn,
        });
      }
      scrollBottom();
    }
    refreshConversations();
    if (mqMobile.matches) setSidebarHidden(true);
  }

  async function reloadCurrentConversation() {
    if (!state.sid) {
      startNewChat(false);
      return;
    }
    const messages = await fetchHistory(state.sid);
    state.lastTurn = -1;
    chat.innerHTML = "";
    if (!messages.length) {
      restoreWelcome();
      refreshConversations();
      return;
    }
    hideWelcome();
    for (const m of messages) {
      if (!m || !m.text) continue;
      addMessage(m.role === "user" ? "user" : "assistant", m.text, {
        force: false,
        turn: m.turn,
      });
    }
    scrollBottom();
    refreshConversations();
  }

  async function deleteConversation(sid, isCurrent) {
    if (!sid) return;
    if (state.sending) {
      toast("请等待当前回复完成");
      return;
    }
    if (!window.confirm("确定删除这条对话吗？")) return;
    try {
      await fetch("/api/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sid }),
      });
    } catch (e) {}
    if (isCurrent || sid === state.sid) {
      startNewChat(false);
    }
    refreshConversations();
  }

  function startNewChat(refresh = true) {
    stopSpeaking();
    if (state.sending) {
      toast("请等待当前回复完成");
      return;
    }
    state.sid = null;
    state.lastTurn = -1;
    try {
      localStorage.removeItem(SID_KEY);
    } catch (e) {}
    setChatTitle("新对话");
    chat.innerHTML = welcomeHTML;
    input.value = loadDraft();
    if (convSearch) {
      convSearch.value = "";
      state.searchQuery = "";
    }
    clearAttachments();
    clearImages();
    autoResize();
    if (refresh) refreshConversations();
    if (mqMobile.matches) setSidebarHidden(true);
    input.focus();
  }

  async function deleteCurrent() {
    if (state.sending) return;
    if (!state.sid) {
      startNewChat();
      return;
    }
    await deleteConversation(state.sid, true);
  }

  // ---------- 侧边栏 ----------
  function isSidebarHidden() {
    return shell.classList.contains("sidebar-hidden");
  }

  function setSidebarHidden(hidden, persist = true) {
    shell.classList.toggle("sidebar-hidden", hidden);
    if (persist) {
      try {
        localStorage.setItem(SIDEBAR_KEY, hidden ? "1" : "0");
      } catch (e) {}
    }
  }

  function initSidebar() {
    let saved = null;
    try {
      saved = localStorage.getItem(SIDEBAR_KEY);
    } catch (e) {}
    const hidden = saved === null ? mqMobile.matches : saved === "1";
    setSidebarHidden(hidden, false);
  }

  // ---------- 附件 ----------
  function renderAttachments() {
    if (!state.attachments.length) {
      attachList.hidden = true;
      attachList.innerHTML = "";
      return;
    }
    attachList.hidden = false;
    attachList.innerHTML = state.attachments
      .map(
        (a, i) =>
          `<div class="attach-item">📎 <span class="name" title="${escapeHtml(a.name)}">${escapeHtml(a.name)}</span>` +
          `<span class="size">${escapeHtml(formatSize(a.size))}</span>` +
          `<button class="remove" type="button" data-idx="${i}" title="移除">×</button></div>`
      )
      .join("");
  }

  function clearAttachments() {
    state.attachments = [];
    renderAttachments();
  }

  function arrayBufferToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  async function extractFileText(file, ext) {
    if (TEXT_EXTS.has(ext)) {
      if (file.size > 2 * 1024 * 1024) {
        throw new Error(`${file.name} 超过 2MB 限制`);
      }
      return await file.text();
    }
    // PDF / DOCX 交给后端解析
    if (file.size > PARSE_MAX_BYTES) {
      throw new Error(`${file.name} 超过 20MB 限制`);
    }
    const buffer = await file.arrayBuffer();
    const res = await fetch("/api/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: file.name,
        data: arrayBufferToBase64(buffer),
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `解析失败（HTTP ${res.status}）`);
    return String(data.text || "");
  }

  async function addFiles(files) {
    for (const file of files) {
      const ext = (file.name.split(".").pop() || "").toLowerCase();
      const parsable = PARSE_EXTS.has(ext);
      if (!TEXT_EXTS.has(ext) && !parsable) {
        toast(`暂不支持 ${file.name}，请上传文本 / 代码 / PDF / DOCX`, "error");
        continue;
      }
      let text = "";
      try {
        text = await extractFileText(file, ext);
      } catch (e) {
        toast(e && e.message ? e.message : `读取 ${file.name} 失败`, "error");
        continue;
      }
      if (!text || !text.trim()) {
        toast(`${file.name} 是空文件或未能提取文本`, "error");
        continue;
      }
      if (text.length > MAX_FILE_CHARS) {
        text = text.slice(0, MAX_FILE_CHARS) + "\n...[内容过长已截断]";
      }
      const used = state.attachments.reduce((n, a) => n + a.text.length, 0);
      if (used + text.length > MAX_TOTAL_CHARS) {
        toast("附件总大小超过限制，请减少文件数量", "error");
        break;
      }
      state.attachments.push({ name: file.name, size: file.size, text });
    }
    renderAttachments();
  }

  // ---------- 图片 ----------
  const MAX_IMAGES = 4;
  const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
  const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);

  function readAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error || new Error("read error"));
      reader.readAsDataURL(file);
    });
  }

  function renderImages() {
    if (!state.images.length) {
      imageList.hidden = true;
      imageList.innerHTML = "";
      return;
    }
    imageList.hidden = false;
    imageList.innerHTML = state.images
      .map(
        (img, i) =>
          `<div class="image-item"><img src="${img.dataUrl}" alt="${escapeHtml(img.name)}" />` +
          `<button class="remove" type="button" data-idx="${i}" title="移除">×</button></div>`
      )
      .join("");
  }

  function clearImages() {
    state.images = [];
    renderImages();
  }

  async function addImageFiles(files) {
    if (!state.modelVision) {
      toast("当前模型不支持图片输入，请先切换到多模态模型", "error");
      return;
    }
    for (const file of files) {
      if (!file || !file.type || !file.type.startsWith("image/")) continue;
      if (!IMAGE_TYPES.has(file.type)) {
        toast(`仅支持 PNG / JPEG / WebP / GIF 图片`, "error");
        continue;
      }
      if (state.images.length >= MAX_IMAGES) {
        toast(`单轮最多上传 ${MAX_IMAGES} 张图片`, "error");
        break;
      }
      if (file.size > MAX_IMAGE_BYTES) {
        toast(`${file.name || "图片"} 超过 4MB 限制`, "error");
        continue;
      }
      const usedBytes = state.images.reduce((n, img) => n + (img.size || 0), 0);
      if (usedBytes + file.size > 12 * 1024 * 1024) {
        toast("图片总大小不能超过 12MB", "error");
        break;
      }
      try {
        const dataUrl = await readAsDataURL(file);
        const comma = dataUrl.indexOf(",");
        if (comma < 0) continue;
        const mime = file.type;
        const ext = mime.split("/")[1].replace("jpeg", "jpg");
        const stamp = new Date().toISOString().replace(/[-:T.Z]/g, "").slice(0, 14);
        state.images.push({
          name: file.name || `screenshot-${stamp}.${ext}`,
          mime,
          size: file.size,
          data: dataUrl.slice(comma + 1),
          dataUrl,
        });
      } catch (e) {
        toast("读取图片失败", "error");
      }
    }
    renderImages();
  }

  // ---------- 联网 ----------
  function syncOnline() {
    onlineBtn.classList.toggle("active", state.online);
    onlineBtn.setAttribute("aria-pressed", state.online ? "true" : "false");
    onlineBtn.title = state.online ? "联网搜索已开启" : "联网搜索已关闭";
  }

  function toggleOnline() {
    state.online = !state.online;
    try {
      localStorage.setItem(ONLINE_KEY, state.online ? "1" : "0");
    } catch (e) {}
    syncOnline();
    toast(state.online ? "已开启联网搜索" : "已关闭联网搜索");
  }

  function initOnline() {
    try {
      state.online = localStorage.getItem(ONLINE_KEY) === "1";
    } catch (e) {}
    syncOnline();
  }

  // ---------- 工具开关 ----------
  const TOOLS_KEY = "assistant-tools";

  function selectedToolNames() {
    // 工具列表尚未加载时返回 null，让后端使用默认工具集
    return state.toolDefs.length ? state.tools.slice() : null;
  }

  function saveTools() {
    try {
      localStorage.setItem(TOOLS_KEY, JSON.stringify(state.tools));
    } catch (e) {}
  }

  function renderToolsPop() {
    if (!toolsList) return;
    if (!state.toolDefs.length) {
      toolsList.innerHTML = '<div class="tools-empty">暂无可用工具</div>';
      return;
    }
    toolsList.innerHTML = state.toolDefs
      .map((d) => {
        const checked = state.tools.includes(d.name) ? " checked" : "";
        const danger = d.danger ? ' <span class="tool-danger">风险</span>' : "";
        return (
          `<label class="tool-item"><input type="checkbox" data-tool="${escapeHtml(d.name)}"${checked}>` +
          `<span class="tool-item-main"><span class="tool-item-name">${escapeHtml(d.label || d.name)}${danger}</span>` +
          `<span class="tool-item-desc">${escapeHtml(d.description || "")}</span></span></label>`
        );
      })
      .join("");
  }

  async function loadTools() {
    try {
      const res = await fetch("/api/tools");
      if (!res.ok) return;
      const data = await res.json();
      const defs = Array.isArray(data.tools) ? data.tools : [];
      state.toolDefs = defs;
      let saved = null;
      try {
        saved = JSON.parse(localStorage.getItem(TOOLS_KEY) || "null");
      } catch (e) {}
      const valid = new Set(defs.map((d) => d.name));
      if (Array.isArray(saved)) {
        state.tools = saved.filter((n) => valid.has(n));
      } else {
        state.tools = defs.filter((d) => d.default).map((d) => d.name);
      }
      renderToolsPop();
    } catch (e) {}
  }

  function toggleToolsPop(open) {
    if (!toolsPop) return;
    const show = typeof open === "boolean" ? open : toolsPop.hidden;
    toolsPop.hidden = !show;
    if (toolsBtn) toolsBtn.setAttribute("aria-expanded", show ? "true" : "false");
  }

  // ---------- 回答语言 ----------
  const LANG_KEY = "assistant-lang";

  function applyLang() {
    if (langBtn) langBtn.textContent = state.lang === "en" ? "EN" : "中";
    document.documentElement.setAttribute(
      "lang", state.lang === "en" ? "en" : "zh-CN");
  }

  function initLang() {
    try {
      state.lang = localStorage.getItem(LANG_KEY) === "en" ? "en" : "zh";
    } catch (e) {
      state.lang = "zh";
    }
    applyLang();
  }

  function toggleLang() {
    state.lang = state.lang === "en" ? "zh" : "en";
    try {
      localStorage.setItem(LANG_KEY, state.lang);
    } catch (e) {}
    applyLang();
    syncPlaceholder();
    toast(state.lang === "en" ? "回答语言：English" : "回答语言：中文");
  }

  // ---------- 语音输入（STT） ----------
  let speechRecognition = null;
  let speechBase = "";

  function initSpeech() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR || !micBtn) {
      if (micBtn) micBtn.hidden = true;
      return;
    }
    speechRecognition = new SR();
    speechRecognition.lang = "zh-CN";
    speechRecognition.continuous = false;
    speechRecognition.interimResults = true;
    speechRecognition.onstart = () => {
      speechBase = input.value;
      micBtn.classList.add("is-active");
    };
    speechRecognition.onresult = (e) => {
      let transcript = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        transcript += e.results[i][0].transcript;
      }
      input.value = (speechBase ? speechBase + " " : "") + transcript;
      autoResize();
    };
    speechRecognition.onerror = (e) => {
      micBtn.classList.remove("is-active");
      if (e && e.error && e.error !== "aborted") {
        toast("语音识别失败，请重试", "error");
      }
    };
    speechRecognition.onend = () => {
      micBtn.classList.remove("is-active");
      saveCurrentDraft();
      input.focus();
    };
  }

  function toggleMic() {
    if (!speechRecognition) {
      toast("当前浏览器不支持语音输入", "error");
      return;
    }
    if (micBtn.classList.contains("is-active")) {
      try {
        speechRecognition.stop();
      } catch (e) {}
      micBtn.classList.remove("is-active");
      return;
    }
    try {
      speechRecognition.start();
    } catch (e) {
      toast("无法启动语音输入", "error");
    }
  }

  // ---------- 模型 / 配置 ----------
  async function loadModels() {
    try {
      const res = await fetch("/api/models");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      let models = Array.isArray(data.models) ? data.models : [];
      if (!models.length) {
        models = [{
          name: data.default || "default",
          vision: false,
          default: true,
        }];
      }
      state.models = models;

      let saved = "";
      try {
        saved = localStorage.getItem(MODEL_KEY) || "";
      } catch (e) {}
      const chosen =
        models.find((m) => m.name === saved) ||
        models.find((m) => m.default) ||
        models[0];

      modelSelect.innerHTML = models
        .map((m) => {
          const label = `${m.name}${m.vision ? " · 多模态" : ""}`;
          return `<option value="${escapeHtml(m.name)}">${escapeHtml(label)}</option>`;
        })
        .join("");
      modelSelect.value = chosen.name;
      state.model = chosen.name;
      state.modelVision = !!chosen.vision;
      modelSelect.title = `${chosen.name}${chosen.vision ? "（支持图片）" : "（仅文本）"}`;
      sideModel.textContent = chosen.name;
    } catch (e) {
      modelSelect.innerHTML = '<option value="">模型不可用</option>';
      state.models = [];
      state.model = "";
      state.modelVision = false;
      sideModel.textContent = "模型不可用";
    }
  }

  function selectModel(name) {
    const model = state.models.find((m) => m.name === name);
    if (!model) return;
    state.model = model.name;
    state.modelVision = !!model.vision;
    modelSelect.value = model.name;
    modelSelect.title = `${model.name}${model.vision ? "（支持图片）" : "（仅文本）"}`;
    sideModel.textContent = model.name;
    try {
      localStorage.setItem(MODEL_KEY, model.name);
    } catch (e) {}
    if (!state.modelVision && state.images.length) {
      clearImages();
      toast("已切换为仅文本模型，图片已移除");
    }
    toast(`已切换模型：${model.name}`);
  }

  async function reloadConfig() {
    try {
      const res = await fetch("/api/config/reload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      await loadTools();
      await loadModels();
      await loadConfig();
      toast("配置已重载");
    } catch (err) {
      toast(err && err.message ? err.message : "重载失败", "error");
    }
  }

  async function loadConfig() {
    try {
      const res = await fetch("/api/config");
      const cfg = await res.json();
      if (!state.model && cfg.model) {
        state.model = cfg.model;
        modelSelect.innerHTML =
          `<option value="${escapeHtml(cfg.model)}">${escapeHtml(cfg.model)}</option>`;
        modelSelect.value = cfg.model;
        sideModel.textContent = cfg.model;
      }
      if (cfg.ready && !cfg.agent_error && !cfg.needs_config) {
        setStatus(true);
      } else {
        const detail = cfg.config_warning || cfg.agent_error || cfg.error ||
          "未检测到可用模型配置";
        setStatus(false, detail);
        showWarn(
          `<strong>模型未就绪：</strong>${escapeHtml(String(detail))}<br>` +
            "请检查 <code>.env</code> 中的模型与密钥配置；修复后重启本服务或在侧栏点 ↻ 重载。"
        );
      }
    } catch (e) {
      sideModel.textContent = "服务未连接";
      setStatus(false, "无法读取 /api/config");
      showWarn("<strong>无法连接本地服务。</strong>请确认 server.py 仍在运行。");
    }
  }

  async function loadInitialHistory() {
    if (!state.sid) return;
    const messages = await fetchHistory(state.sid);
    if (!messages.length) {
      state.sid = null;
      try {
        localStorage.removeItem(SID_KEY);
      } catch (e) {}
      return;
    }
    hideWelcome();
    state.lastTurn = -1;
    for (const m of messages) {
      if (!m || !m.text) continue;
      addMessage(m.role === "user" ? "user" : "assistant", m.text, {
        force: false,
        turn: m.turn,
      });
    }
    scrollBottom();
    // 恢复上次未发送的草稿
    input.value = loadDraft();
    autoResize();
  }

  // ---------- 主题 ----------
  function resolveTheme(choice) {
    if (choice === "auto") return mqLight.matches ? "light" : "dark";
    return RESOLVED_THEMES.has(choice) ? choice : "dark";
  }

  function applyTheme(choice, opts = {}) {
    const { persist = true } = opts;
    if (!THEME_CHOICES[choice]) choice = "dark";
    state.themeChoice = choice;
    document.documentElement.setAttribute("data-theme", resolveTheme(choice));
    themeBtn.title = `背景颜色：${THEME_CHOICES[choice]}`;
    themeBtn.setAttribute("aria-label", themeBtn.title);
    document.querySelectorAll(".theme-swatch").forEach((btn) => {
      const active = btn.dataset.themeChoice === choice;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    if (persist) {
      try {
        localStorage.setItem(THEME_KEY, choice);
      } catch (e) {}
    }
  }

  function initTheme() {
    let saved = "dark";
    try {
      saved = localStorage.getItem(THEME_KEY) || "dark";
    } catch (e) {}
    applyTheme(saved, { persist: false });
    mqLight.addEventListener("change", () => {
      if (state.themeChoice === "auto") {
        applyTheme("auto", { persist: false });
      }
    });
  }

  function setThemePopOpen(open) {
    const show = typeof open === "boolean" ? open : themePop.hidden;
    themePop.hidden = !show;
    themeBtn.setAttribute("aria-expanded", show ? "true" : "false");
  }

  // ---------- 输入框 ----------
  function autoResize() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 168) + "px";
  }

  function syncPlaceholder() {
    if (state.lang === "en") {
      input.placeholder = mqMobile.matches
        ? "Message, images or files"
        : "Ask anything, attach files or enable web search";
    } else {
      input.placeholder = mqMobile.matches
        ? "输入问题，可加图片 / 文件"
        : "输入任何问题，可附加文件或开启联网搜索";
    }
    autoResize();
  }

  // ---------- 事件 ----------
  composer.addEventListener("submit", (e) => {
    e.preventDefault();
    if (state.sending) {
      stopGeneration();
      return;
    }
    send(input.value);
  });

  input.addEventListener("input", () => {
    autoResize();
    saveCurrentDraft();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      send(input.value);
    }
  });

  input.addEventListener("paste", (e) => {
    const data = e.clipboardData;
    if (!data) return;
    const files = [];
    for (const item of Array.from(data.items || [])) {
      if (item.kind !== "file") continue;
      const file = item.getAsFile();
      if (file && file.type && file.type.startsWith("image/")) {
        files.push(file);
      }
    }
    if (!files.length) return;
    e.preventDefault();
    addImageFiles(files);
  });

  chat.addEventListener("click", (e) => {
    const chip = e.target.closest(".chip");
    if (chip) send(chip.textContent);
  });

  themeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setThemePopOpen();
  });

  themePop.addEventListener("click", (e) => {
    const btn = e.target.closest(".theme-swatch");
    if (!btn) return;
    applyTheme(btn.dataset.themeChoice);
    setThemePopOpen(false);
  });

  document.addEventListener("click", (e) => {
    if (themePop.hidden) return;
    if (themePop.contains(e.target) || themeBtn.contains(e.target)) return;
    setThemePopOpen(false);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !themePop.hidden) {
      setThemePopOpen(false);
      themeBtn.focus();
    }
  });

  modelSelect.addEventListener("change", () => selectModel(modelSelect.value));

  clearBtn.addEventListener("click", deleteCurrent);
  if (reloadCfgBtn) reloadCfgBtn.addEventListener("click", reloadConfig);
  newChatBtn.addEventListener("click", () => startNewChat());
  newChatTop.addEventListener("click", () => startNewChat());
  newCategoryBtn.addEventListener("click", () => createCategory());

  menuBtn.addEventListener("click", () => {
    const hidden = !isSidebarHidden();
    setSidebarHidden(hidden);
    if (!hidden) refreshConversations();
  });
  hideSideBtn.addEventListener("click", () => setSidebarHidden(true));
  sidebarScrim.addEventListener("click", () => setSidebarHidden(true));

  convList.addEventListener("click", (e) => {
    const more = e.target.closest(".conv-more");
    if (more) {
      e.stopPropagation();
      openConversationMenu(more.dataset.more, more);
      return;
    }
    const groupMore = e.target.closest(".group-more");
    if (groupMore) {
      e.stopPropagation();
      const category = state.categories.find(
        (c) => c.id === groupMore.dataset.catId
      );
      if (category) openCategoryMenu(category, groupMore);
      return;
    }
    const groupHead = e.target.closest(".conv-group-head");
    if (groupHead) {
      e.stopPropagation();
      toggleGroup(groupHead.dataset.groupId || "");
      return;
    }
    const del = e.target.closest(".conv-del");
    if (del) {
      e.stopPropagation();
      deleteConversation(del.dataset.del, del.dataset.del === state.sid);
      return;
    }
    const item = e.target.closest(".conv-item");
    if (!item) return;
    const titleNode = item.querySelector(".conv-title");
    openConversation(item.dataset.sid, titleNode ? titleNode.textContent : "对话");
  });

  convList.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const groupHead = e.target.closest(".conv-group-head");
    if (groupHead && !e.target.closest(".group-more")) {
      e.preventDefault();
      toggleGroup(groupHead.dataset.groupId || "");
      return;
    }
    if (e.target.closest("button")) return;
    const item = e.target.closest(".conv-item");
    if (!item) return;
    e.preventDefault();
    const titleNode = item.querySelector(".conv-title");
    openConversation(item.dataset.sid, titleNode ? titleNode.textContent : "对话");
  });

  attachBtn.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", () => {
    const files = Array.from(fileInput.files || []);
    fileInput.value = "";
    if (!files.length) return;
    const images = files.filter((f) => f.type && f.type.startsWith("image/"));
    const others = files.filter((f) => !f.type || !f.type.startsWith("image/"));
    if (images.length) addImageFiles(images);
    if (others.length) addFiles(others);
  });

  imageList.addEventListener("click", (e) => {
    const btn = e.target.closest(".remove");
    if (!btn) return;
    const idx = Number(btn.dataset.idx);
    if (Number.isInteger(idx) && idx >= 0) {
      state.images.splice(idx, 1);
      renderImages();
    }
  });

  attachList.addEventListener("click", (e) => {
    const btn = e.target.closest(".remove");
    if (!btn) return;
    const idx = Number(btn.dataset.idx);
    if (Number.isInteger(idx) && idx >= 0) {
      state.attachments.splice(idx, 1);
      renderAttachments();
    }
  });

  onlineBtn.addEventListener("click", toggleOnline);
  if (micBtn) micBtn.addEventListener("click", toggleMic);

  if (convSearch) {
    convSearch.addEventListener("input", () => {
      clearTimeout(searchTimer);
      const value = convSearch.value;
      searchTimer = setTimeout(() => runSearch(value), 220);
    });
    convSearch.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        convSearch.value = "";
        runSearch("");
      }
    });
  }
  if (clearAllBtn) clearAllBtn.addEventListener("click", clearAllConversations);

  // drag & drop files onto composer
  ["dragover", "dragenter"].forEach((name) => {
    composer.addEventListener(name, (e) => {
      e.preventDefault();
      composer.style.borderColor = "var(--brand)";
    });
  });
  ["dragleave", "drop"].forEach((name) => {
    composer.addEventListener(name, (e) => {
      e.preventDefault();
      composer.style.borderColor = "";
    });
  });
  composer.addEventListener("drop", (e) => {
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
    if (!files.length) return;
    const images = files.filter((f) => f.type && f.type.startsWith("image/"));
    const others = files.filter((f) => !f.type || !f.type.startsWith("image/"));
    if (images.length) addImageFiles(images);
    if (others.length) addFiles(others);
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".action-group")) closeActionMenus();
    if (state.floatingMenu && !e.target.closest(".floating-menu")) {
      closeFloatingMenu();
    }
  });
  window.addEventListener("scroll", closeFloatingMenu, true);
  window.addEventListener("resize", closeFloatingMenu);

  editCopy.addEventListener("click", () => {
    copyText(editText.value);
  });
  editCancel.addEventListener("click", closeEditor);
  editSave.addEventListener("click", saveEditor);
  editLayer.addEventListener("click", (e) => {
    if (e.target === editLayer) closeEditor();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !editLayer.hidden) closeEditor();
  });

  // ---------- 收藏夹 ----------
  if (favBtn) {
    favBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      openFavorites();
    });
  }
  if (favClose) favClose.addEventListener("click", closeFavorites);
  if (favLayer) {
    favLayer.addEventListener("click", (e) => {
      if (e.target === favLayer) closeFavorites();
    });
  }
  if (favList) {
    favList.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-act]");
      if (!btn) return;
      const itemEl = btn.closest(".fav-item");
      const idx = Number(itemEl && itemEl.dataset.idx);
      const items = loadFavorites();
      if (!Number.isInteger(idx) || idx < 0 || idx >= items.length) return;
      const item = items[idx];
      if (btn.dataset.act === "copy") {
        await copyText(item.text || "");
        return;
      }
      if (btn.dataset.act === "del") {
        items.splice(idx, 1);
        saveFavorites(items);
        renderFavorites();
        toast("已删除收藏");
        return;
      }
      if (btn.dataset.act === "open") {
        closeFavorites();
        if (item.sid) {
          await openConversation(item.sid, item.title || "对话");
        } else {
          toast("该收藏没有关联会话");
        }
      }
    });
  }

  // ---------- 工具开关 / 语言 ----------
  if (toolsBtn) {
    toolsBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleToolsPop();
      if (toolsPop && !toolsPop.hidden) loadTools();
    });
  }
  if (toolsList) {
    toolsList.addEventListener("change", (e) => {
      const cb = e.target.closest("input[data-tool]");
      if (!cb) return;
      const name = cb.dataset.tool;
      if (cb.checked) {
        if (!state.tools.includes(name)) state.tools.push(name);
      } else {
        state.tools = state.tools.filter((n) => n !== name);
      }
      saveTools();
    });
  }
  if (langBtn) langBtn.addEventListener("click", toggleLang);
  document.addEventListener("click", (e) => {
    if (!toolsPop || toolsPop.hidden) return;
    if (toolsPop.contains(e.target) || (toolsBtn && toolsBtn.contains(e.target))) return;
    toggleToolsPop(false);
  });

  // ---------- 快捷键 ----------
  document.addEventListener("keydown", (e) => {
    const key = String(e.key || "").toLowerCase();
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && key === "k") {
      e.preventDefault();
      if (convSearch) convSearch.focus();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && key === "o") {
      e.preventDefault();
      startNewChat();
      return;
    }
    if (e.key === "Escape") {
      if (favLayer && !favLayer.hidden) {
        closeFavorites();
        return;
      }
      if (!themePop.hidden || !editLayer.hidden) return;
      if (state.sending) {
        e.preventDefault();
        stopGeneration();
      }
    }
  });

  // ---------- 启动 ----------
  initTheme();
  initOnline();
  initLang();
  initSpeech();
  initSidebar();
  autoResize();
  syncPlaceholder();
  mqMobile.addEventListener("change", syncPlaceholder);
  loadTools();
  loadModels();
  loadConfig();
  refreshConversations().then(loadInitialHistory);
})();

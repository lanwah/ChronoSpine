window.ChronoSpine = window.ChronoSpine || {};

(function (CS) {
  function normalizeSourceRef(ref) {
    if (!ref || typeof ref !== "object") return null;
    const label = (ref.label || "").trim();
    const url = (ref.url || "").trim() || null;
    const publisher = (ref.publisher || "").trim() || null;
    const occurredAt = (ref.occurredAt || "").trim() || null;
    if (!label && !url && !publisher) return null;
    return {
      label: label || publisher || url || "来源",
      url,
      publisher,
      occurredAt,
    };
  }

  function resolveSourceAt(ref, fallbackAt) {
    const r = normalizeSourceRef(ref);
    if (r?.occurredAt) return r.occurredAt;
    return fallbackAt || null;
  }

  function isApproximateSourceTime(ref) {
    const r = normalizeSourceRef(ref);
    return Boolean(r && !r.occurredAt);
  }

  function normalizeSameTopicEvents(items) {
    if (!Array.isArray(items)) return [];
    return items.map(normalizeSourceRef).filter(Boolean);
  }

  function normalizeProgressItem(item) {
    if (!item || typeof item !== "object") return null;
    const title = (item.title || "").trim();
    const occurredAt = item.occurredAt || "";
    if (!title || !occurredAt) return null;
    return {
      id: item.id || `pg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      occurredAt,
      title,
      summary: (item.summary || "").trim(),
      eventSource: normalizeSourceRef(item.eventSource),
      sameTopicEvents: normalizeSameTopicEvents(item.sameTopicEvents),
    };
  }

  function normalizeProgressList(list) {
    if (!Array.isArray(list)) return [];
    return list.map(normalizeProgressItem).filter(Boolean);
  }

  /** 无官方事件源、仅有同题（第三方）报道 */
  function isThirdPartyOnly(context) {
    const src = normalizeSourceRef(context?.eventSource);
    const topics = normalizeSameTopicEvents(context?.sameTopicEvents);
    return !src && topics.length > 0;
  }

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatPublisherLabel(ref) {
    if (ref.publisher && ref.label) {
      return `${ref.publisher}：${ref.label}`;
    }
    return ref.publisher || ref.label;
  }

  function sourceRefDataAttr(ref) {
    const r = normalizeSourceRef(ref);
    if (!r) return "";
    const encoded = encodeURIComponent(JSON.stringify(r));
    return ` data-action="open-source-ref" data-source-ref="${encoded}"`;
  }

  function renderSourceRefButton(ref, className, extra = "") {
    const r = normalizeSourceRef(ref);
    if (!r) return "";
    const text = escapeHtml(formatPublisherLabel(r));
    const muted = !r.url ? " source-ref-btn--no-url" : "";
    return `<button type="button" class="source-ref-btn ${className}${muted}"${sourceRefDataAttr(r)} title="查看报道详情">${text}${extra}</button>`;
  }

  function renderSourceLinkHtml(ref, className = "source-link") {
    return renderSourceRefButton(ref, className);
  }

  function renderSameTopicChipsHtml(items) {
    const list = normalizeSameTopicEvents(items);
    if (!list.length) {
      return '<span class="text-muted">暂无同题报道</span>';
    }
    return list
      .map((ref) => renderSourceRefButton(ref, "same-topic-chip"))
      .join("");
  }

  function ensureSourceRefDialog() {
    let dlg = document.getElementById("source-ref-dialog");
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.id = "source-ref-dialog";
    dlg.className = "modal-dialog source-ref-dialog";
    dlg.innerHTML = `
      <div class="modal-header">
        <h2 id="source-ref-dialog-title">报道详情</h2>
        <button type="button" class="btn btn-ghost" data-action="close-source-ref">关闭</button>
      </div>
      <div class="source-ref-dialog__body">
        <dl class="source-ref-dialog__meta">
          <div><dt>渠道</dt><dd id="source-ref-publisher">—</dd></div>
          <div><dt>标题</dt><dd id="source-ref-label">—</dd></div>
          <div><dt>链接</dt><dd id="source-ref-url">—</dd></div>
        </dl>
        <p class="field-hint source-ref-dialog__hint" id="source-ref-hint" hidden></p>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-ghost" data-action="close-source-ref">取消</button>
        <button type="button" class="btn btn-primary" id="source-ref-open-btn" data-action="open-source-url">
          在浏览器中打开
        </button>
      </div>`;
    document.body.appendChild(dlg);
    dlg.querySelectorAll("[data-action=close-source-ref]").forEach((btn) => {
      btn.addEventListener("click", () => dlg.close());
    });
    dlg.querySelector("[data-action=open-source-url]")?.addEventListener("click", () => {
      const url = dlg.dataset.openUrl;
      if (!url) return;
      window.open(url, "_blank", "noopener,noreferrer");
    });
    return dlg;
  }

  function openSourceRefDialog(ref) {
    const r = normalizeSourceRef(ref);
    if (!r) return;
    const dlg = ensureSourceRefDialog();
    dlg.querySelector("#source-ref-publisher").textContent = r.publisher || "—";
    dlg.querySelector("#source-ref-label").textContent = r.label || "—";
    const urlEl = dlg.querySelector("#source-ref-url");
    const openBtn = dlg.querySelector("#source-ref-open-btn");
    const hintEl = dlg.querySelector("#source-ref-hint");
    if (r.url) {
      urlEl.innerHTML = `<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener">${escapeHtml(r.url)}</a>`;
      dlg.dataset.openUrl = r.url;
      openBtn.disabled = false;
      if (r.url.includes("example.com")) {
        hintEl.hidden = false;
        hintEl.textContent =
          "当前为演示占位链接（example.com），正式数据将跳转真实报道页。";
      } else {
        hintEl.hidden = true;
        hintEl.textContent = "";
      }
    } else {
      urlEl.textContent = "暂无链接（仅记录标题与渠道）";
      dlg.dataset.openUrl = "";
      openBtn.disabled = true;
      hintEl.hidden = false;
      hintEl.textContent = "该条同题报道未填写 URL，可在编辑节点时补充。";
    }
    dlg.showModal();
  }

  function bindSourceRefClick(root) {
    const scope = root || document;
    if (scope.dataset.sourceRefBound === "1") return;
    scope.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action=open-source-ref]");
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        const raw = btn.getAttribute("data-source-ref") || "";
        const ref = JSON.parse(decodeURIComponent(raw));
        openSourceRefDialog(ref);
      } catch {
        /* ignore */
      }
    });
    scope.dataset.sourceRefBound = "1";
  }

  function sortProgressByTime(progress) {
    const parse = CS.parseNodeInstant || ((n) => new Date(n.occurredAt));
    return [...progress].sort(
      (a, b) => parse({ occurredAt: a.occurredAt }).getTime() -
        parse({ occurredAt: b.occurredAt }).getTime()
    );
  }

  function latestProgress(progress) {
    const sorted = sortProgressByTime(progress);
    return sorted.length ? sorted[sorted.length - 1] : null;
  }

  CS.normalizeSourceRef = normalizeSourceRef;
  CS.resolveSourceAt = resolveSourceAt;
  CS.isApproximateSourceTime = isApproximateSourceTime;
  CS.normalizeSameTopicEvents = normalizeSameTopicEvents;
  CS.normalizeProgressItem = normalizeProgressItem;
  CS.normalizeProgressList = normalizeProgressList;
  CS.isThirdPartyOnly = isThirdPartyOnly;
  CS.renderSourceLinkHtml = renderSourceLinkHtml;
  CS.renderSameTopicChipsHtml = renderSameTopicChipsHtml;
  CS.openSourceRefDialog = openSourceRefDialog;
  CS.bindSourceRefClick = bindSourceRefClick;
  CS.sortProgressByTime = sortProgressByTime;
  CS.latestProgress = latestProgress;
  CS.escapeHtml = escapeHtml;
})(window.ChronoSpine);

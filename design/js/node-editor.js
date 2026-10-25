let dialogEl = null;

function ensureDialog() {
  if (dialogEl) return dialogEl;
  dialogEl = document.getElementById("node-editor-dialog");
  if (dialogEl && !dialogEl.dataset.widthFitBound) {
    dialogEl.dataset.widthFitBound = "1";
    dialogEl.addEventListener("close", () => {
      dialogEl.style.width = "";
    });
  }
  return dialogEl;
}

/** Widen node editor dialog when form content needs more horizontal space (no horizontal scroll). */
function fitNodeEditorDialogWidth(dialog) {
  const form = dialog.querySelector("form");
  if (!form) return;

  const cap = Math.max(320, Math.min(window.innerWidth - 32, 960));
  const floor = Math.min(640, cap);

  dialog.style.width = `${floor}px`;
  form.scrollLeft = 0;

  requestAnimationFrame(() => {
    const overflow = form.scrollWidth - form.clientWidth;
    if (overflow > 1) {
      dialog.style.width = `${Math.min(cap, floor + overflow + 4)}px`;
    }
    form.scrollLeft = 0;
  });
}

function parseTags(raw) {
  return raw
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

window.ChronoSpine = window.ChronoSpine || {};

function readSourceRows(container) {
  const CS = window.ChronoSpine;
  const rows = container.querySelectorAll("[data-source-row]");
  const items = [];
  rows.forEach((row) => {
    const label = row.querySelector("[data-field=label]")?.value.trim() || "";
    const publisher = row.querySelector("[data-field=publisher]")?.value.trim() || "";
    const url = row.querySelector("[data-field=url]")?.value.trim() || "";
    const ref = CS.normalizeSourceRef
      ? CS.normalizeSourceRef({ label, publisher, url })
      : label || publisher || url
        ? { label: label || publisher, publisher: publisher || null, url: url || null }
        : null;
    if (ref) items.push(ref);
  });
  return items;
}

function readProgressCards(container, toLocal) {
  const CS = window.ChronoSpine;
  const cards = container.querySelectorAll("[data-progress-card]");
  const items = [];
  cards.forEach((card) => {
    const id = card.dataset.progressId || `pg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const occurredAt = card.querySelector("[data-field=occurredAt]")?.value || "";
    const title = card.querySelector("[data-field=title]")?.value.trim() || "";
    const summary = card.querySelector("[data-field=summary]")?.value.trim() || "";
    const srcLabel = card.querySelector("[data-field=sourceLabel]")?.value.trim() || "";
    const srcUrl = card.querySelector("[data-field=sourceUrl]")?.value.trim() || "";
    const sameTopicContainer = card.querySelector("[data-same-topic-list]");
    if (!title || !occurredAt) return;
    const item = {
      id,
      occurredAt,
      title,
      summary,
      eventSource:
        srcLabel || srcUrl
          ? { label: srcLabel || "事件源", url: srcUrl || null, publisher: null }
          : null,
      sameTopicEvents: sameTopicContainer ? readSourceRows(sameTopicContainer) : [],
    };
    items.push(CS.normalizeProgressItem ? CS.normalizeProgressItem(item) : item);
  });
  return items.filter(Boolean);
}

function renderSourceRow(ref = {}) {
  return `
    <div class="editor-source-row" data-source-row>
      <input class="input" data-field="label" placeholder="报道标题" value="${ref.label || ""}" />
      <input class="input" data-field="publisher" placeholder="渠道/发布方" value="${ref.publisher || ""}" />
      <input class="input" data-field="url" type="url" placeholder="https://" value="${ref.url || ""}" />
      <button type="button" class="btn btn-ghost btn-icon-only" data-action="remove-source-row" title="删除">×</button>
    </div>`;
}

function renderProgressCard(item, toLocal) {
  const CS = window.ChronoSpine;
  const normalized = CS.normalizeProgressItem ? CS.normalizeProgressItem(item) : item;
  if (!normalized) return "";
  const occurredVal = toLocal
    ? toLocal({ occurredAt: normalized.occurredAt })
    : normalized.occurredAt?.slice(0, 16) || "";
  const sameTopicHtml = (normalized.sameTopicEvents || [])
    .map((ref) => renderSourceRow(ref))
    .join("");
  return `
    <div class="editor-progress-card" data-progress-card data-progress-id="${normalized.id}">
      <div class="editor-progress-card__head">
        <strong>进展条目</strong>
        <button type="button" class="btn btn-ghost btn-icon-only" data-action="remove-progress">×</button>
      </div>
      <div class="field-row-2">
        <div class="field">
          <label>发生时间</label>
          <input class="input" data-field="occurredAt" type="datetime-local" value="${occurredVal}" />
        </div>
        <div class="field">
          <label>标题</label>
          <input class="input" data-field="title" value="${normalized.title || ""}" />
        </div>
      </div>
      <div class="field">
        <label>摘要</label>
        <input class="input" data-field="summary" value="${normalized.summary || ""}" />
      </div>
      <div class="field-row-2">
        <div class="field">
          <label>进展事件源</label>
          <input class="input" data-field="sourceLabel" placeholder="官方说明" value="${normalized.eventSource?.label || ""}" />
        </div>
        <div class="field">
          <label>进展源链接</label>
          <input class="input" data-field="sourceUrl" type="url" value="${normalized.eventSource?.url || ""}" />
        </div>
      </div>
      <div class="field">
        <span class="field label">进展同题报道</span>
        <div data-same-topic-list>${sameTopicHtml}</div>
        <button type="button" class="btn btn-ghost" data-action="add-progress-same-topic">+ 同题报道</button>
      </div>
    </div>`;
}

function bindSourceList(container) {
  container.querySelectorAll("[data-action=remove-source-row]").forEach((btn) => {
    btn.onclick = () => btn.closest("[data-source-row]")?.remove();
  });
}

function bindProgressList(container, toLocal) {
  container.querySelectorAll("[data-action=remove-progress]").forEach((btn) => {
    btn.onclick = () => btn.closest("[data-progress-card]")?.remove();
  });
  container.querySelectorAll("[data-action=add-progress-same-topic]").forEach((btn) => {
    btn.onclick = () => {
      const list = btn.previousElementSibling;
      if (!list?.hasAttribute("data-same-topic-list")) return;
      list.insertAdjacentHTML("beforeend", renderSourceRow());
      bindSourceList(list);
    };
  });
}

function openNodeEditor(opts) {
  const dialog = ensureDialog();
  if (!dialog) return;

  const form = dialog.querySelector("form");
  const titleEl = dialog.querySelector("#node-editor-title");
  const deleteBtn = dialog.querySelector("[data-action=delete]");
  const toLocal = window.ChronoSpine.toDatetimeLocalValue;
  const sameTopicList = dialog.querySelector("#ne-same-topic-list");
  const progressList = dialog.querySelector("#ne-progress-list");

  const node = opts.node || {};
  titleEl.textContent = opts.mode === "create" ? "添加事件节点" : "编辑事件节点";
  deleteBtn.hidden = opts.mode !== "edit";

  const phaseSelect = form.elements.namedItem("phaseId");
  if (phaseSelect) {
    phaseSelect.innerHTML = opts.phases
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((p) => `<option value="${p.id}">${p.name}</option>`)
      .join("");
  }

  const nowLocal = toLocal
    ? toLocal({ occurredAt: new Date().toISOString() })
    : new Date().toISOString().slice(0, 16);

  if (form.occurredAt) {
    form.occurredAt.value = node.occurredAt
      ? toLocal
        ? toLocal(node)
        : node.occurredAt.slice(0, 16)
      : nowLocal;
  }
  form.title.value = node.title || "";
  form.summary.value = node.summary || "";
  form.description.value = node.description || "";
  if (form.eventSourceLabel) {
    form.eventSourceLabel.value = node.eventSource?.label || "";
  }
  if (form.eventSourceUrl) {
    form.eventSourceUrl.value = node.eventSource?.url || node.sourceUrl || "";
  }
  form.importance.value = node.importance || "normal";
  form.tags.value = (node.tags || []).join("、");
  if (phaseSelect) {
    phaseSelect.value = node.phaseId || opts.phases[0]?.id || "";
  }

  if (sameTopicList) {
    sameTopicList.innerHTML = (node.sameTopicEvents || [])
      .map((ref) => renderSourceRow(ref))
      .join("");
    bindSourceList(sameTopicList);
    const addSameTopicBtn = dialog.querySelector("[data-action=add-same-topic]");
    if (addSameTopicBtn) {
      addSameTopicBtn.onclick = () => {
        sameTopicList.insertAdjacentHTML("beforeend", renderSourceRow());
        bindSourceList(sameTopicList);
      };
    }
  }

  if (progressList) {
    progressList.innerHTML = (node.progress || [])
      .map((p) => renderProgressCard(p, toLocal))
      .join("");
    bindProgressList(progressList, toLocal);
    const addProgressBtn = dialog.querySelector("[data-action=add-progress]");
    if (addProgressBtn) {
      addProgressBtn.onclick = () => {
        progressList.insertAdjacentHTML(
          "beforeend",
          renderProgressCard(
            {
              id: `pg-${Date.now()}`,
              occurredAt: form.occurredAt?.value || nowLocal,
              title: "",
              summary: "",
              eventSource: null,
              sameTopicEvents: [],
            },
            toLocal
          )
        );
        bindProgressList(progressList, toLocal);
      };
    }
  }

  form.onsubmit = (e) => {
    e.preventDefault();
    const occurredAt = form.occurredAt?.value || "";
    const srcLabel = form.eventSourceLabel?.value.trim() || "";
    const srcUrl = form.eventSourceUrl?.value.trim() || "";
    const eventSource =
      srcLabel || srcUrl
        ? { label: srcLabel || "事件源", url: srcUrl || null, publisher: null }
        : null;

    const payload = {
      occurredAt,
      occurredOn: occurredAt.slice(0, 10),
      title: form.title.value.trim(),
      summary: form.summary.value.trim(),
      description: form.description.value.trim(),
      eventSource: window.ChronoSpine.normalizeSourceRef
        ? window.ChronoSpine.normalizeSourceRef(eventSource)
        : eventSource,
      sourceUrl: srcUrl || null,
      sameTopicEvents: sameTopicList ? readSourceRows(sameTopicList) : [],
      progress: progressList ? readProgressCards(progressList, toLocal) : [],
      importance: form.importance.value,
      phaseId: phaseSelect ? phaseSelect.value : "",
      tags: parseTags(form.tags.value),
    };
    if (!payload.title || !payload.occurredAt) {
      form.title.focus();
      return;
    }
    opts.onSave(payload);
    dialog.close();
  };

  deleteBtn.onclick = () => {
    if (!opts.onDelete) return;
    if (!confirm("确定删除该节点？原型中仅影响当前会话内存数据。")) return;
    opts.onDelete();
    dialog.close();
  };

  dialog.querySelectorAll("[data-action=cancel]").forEach((btn) => {
    btn.onclick = () => dialog.close();
  });
  fitNodeEditorDialogWidth(dialog);
  dialog.showModal();
  fitNodeEditorDialogWidth(dialog);
}

window.ChronoSpine.openNodeEditor = openNodeEditor;

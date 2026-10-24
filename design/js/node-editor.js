let dialogEl = null;

function ensureDialog() {
  if (dialogEl) return dialogEl;
  dialogEl = document.getElementById("node-editor-dialog");
  return dialogEl;
}

function parseTags(raw) {
  return raw
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * @param {{ mode: 'create'|'edit', node?: object, phases: object[], onSave: Function, onDelete?: Function }} opts
 */
window.ChronoSpine = window.ChronoSpine || {};

function openNodeEditor(opts) {
  const dialog = ensureDialog();
  if (!dialog) return;

  const form = dialog.querySelector("form");
  const titleEl = dialog.querySelector("#node-editor-title");
  const deleteBtn = dialog.querySelector("[data-action=delete]");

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

  form.occurredOn.value = node.occurredOn || new Date().toISOString().slice(0, 10);
  form.title.value = node.title || "";
  form.summary.value = node.summary || "";
  form.description.value = node.description || "";
  form.sourceUrl.value = node.sourceUrl || "";
  form.importance.value = node.importance || "normal";
  form.tags.value = (node.tags || []).join("、");
  if (phaseSelect) {
    phaseSelect.value = node.phaseId || opts.phases[0]?.id || "";
  }

  form.onsubmit = (e) => {
    e.preventDefault();
    const payload = {
      occurredOn: form.occurredOn.value,
      title: form.title.value.trim(),
      summary: form.summary.value.trim(),
      description: form.description.value.trim(),
      sourceUrl: form.sourceUrl.value.trim() || null,
      importance: form.importance.value,
      phaseId: phaseSelect ? phaseSelect.value : "",
      tags: parseTags(form.tags.value),
    };
    if (!payload.title || !payload.occurredOn) {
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

  dialog.querySelector("[data-action=cancel]").onclick = () => dialog.close();
  dialog.showModal();
}

window.ChronoSpine.openNodeEditor = openNodeEditor;

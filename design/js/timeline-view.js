window.ChronoSpine = window.ChronoSpine || {};

const phaseClass = {
  teal: "phase-header--teal",
  amber: "phase-header--amber",
  violet: "phase-header--violet",
};

function compareNodes(a, b, sortAsc) {
  const d = a.occurredOn.localeCompare(b.occurredOn);
  if (d !== 0) return sortAsc ? d : -d;
  return a.sameDayOrder - b.sameDayOrder;
}

function collectTags(nodes) {
  const set = new Set();
  nodes.forEach((n) => n.tags.forEach((t) => set.add(t)));
  return [...set].sort();
}

function cloneData(raw) {
  return typeof structuredClone === "function"
    ? structuredClone(raw)
    : JSON.parse(JSON.stringify(raw));
}

function nextSameDayOrder(nodes, occurredOn) {
  const same = nodes.filter((n) => n.occurredOn === occurredOn);
  if (!same.length) return 0;
  return Math.max(...same.map((n) => n.sameDayOrder)) + 1;
}

function initTimelineView(options = {}) {
  const { readOnly = false } = options;
  const defaultData = window.ChronoSpine.DEMO_TIMELINE;
  const data = cloneData(options.data ?? defaultData);
  const openNodeEditor = window.ChronoSpine.openNodeEditor;
  const downloadTimelineJson = window.ChronoSpine.downloadTimelineJson;

  const state = {
    sortAsc: true,
    keyword: "",
    activeTags: new Set(),
    activePhaseId: "",
    selectedId: null,
  };

  const els = {
    track: document.getElementById("spine-track"),
    detail: document.getElementById("node-detail-panel"),
    search: document.getElementById("filter-keyword"),
    sortToggle: document.getElementById("sort-toggle"),
    tagCloud: document.getElementById("tag-cloud"),
    phaseFilter: document.getElementById("filter-phase"),
    title: document.getElementById("timeline-title"),
    summary: document.getElementById("timeline-summary"),
    nodeCount: document.getElementById("node-count-chip"),
    addNode: document.getElementById("btn-add-node"),
    exportJson: document.getElementById("btn-export-json"),
    sidebar: document.querySelector(".timeline-sidebar"),
    detailPanel: document.querySelector(".timeline-detail"),
  };

  if (els.title) els.title.textContent = data.timeline.title;
  if (els.summary) els.summary.textContent = data.timeline.summary;

  function syncCount() {
    if (els.nodeCount) {
      els.nodeCount.textContent = `演示数据 · ${data.nodes.length} 节点`;
    }
    data.timeline.nodeCount = data.nodes.length;
  }

  function filteredNodes() {
    let list = [...data.nodes];
    const kw = state.keyword.trim().toLowerCase();
    if (kw) {
      list = list.filter(
        (n) =>
          n.title.toLowerCase().includes(kw) ||
          n.summary.toLowerCase().includes(kw) ||
          n.tags.some((t) => t.toLowerCase().includes(kw))
      );
    }
    if (state.activePhaseId) {
      list = list.filter((n) => n.phaseId === state.activePhaseId);
    }
    if (state.activeTags.size) {
      list = list.filter((n) =>
        n.tags.some((t) => state.activeTags.has(t))
      );
    }
    list.sort((a, b) => compareNodes(a, b, state.sortAsc));
    return list;
  }

  function renderPhaseFilter() {
    if (!els.phaseFilter) return;
    const current = state.activePhaseId;
    els.phaseFilter.innerHTML =
      `<option value="">全部阶段</option>` +
      data.phases
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map(
          (p) =>
            `<option value="${p.id}"${p.id === current ? " selected" : ""}>${p.name}</option>`
        )
        .join("");
    els.phaseFilter.onchange = () => {
      state.activePhaseId = els.phaseFilter.value;
      renderTrack();
    };
  }

  function renderTags() {
    if (!els.tagCloud) return;
    const tags = collectTags(data.nodes);
    els.tagCloud.innerHTML = tags
      .map(
        (tag) => `
      <button type="button" data-tag="${tag}" class="${state.activeTags.has(tag) ? "is-active" : ""}">
        <span class="chip">${tag}</span>
      </button>`
      )
      .join("");
    els.tagCloud.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const t = btn.dataset.tag;
        if (state.activeTags.has(t)) state.activeTags.delete(t);
        else state.activeTags.add(t);
        renderTags();
        renderTrack();
      });
    });
  }

  function renderDetail(node) {
    if (!els.detail) return;
    if (!node) {
      els.detail.innerHTML =
        '<p class="empty-state">选择时间轴上的节点查看详情</p>';
      return;
    }
    const source = node.sourceUrl
      ? `<a href="${node.sourceUrl}" target="_blank" rel="noopener">来源链接</a>`
      : "<span>暂无来源链接</span>";
    const editBlock = readOnly
      ? ""
      : `<div class="detail-actions">
          <button type="button" class="btn btn-ghost" data-detail-action="edit">编辑</button>
          <button type="button" class="btn btn-ghost" data-detail-action="delete">删除</button>
        </div>`;
    els.detail.innerHTML = `
      <div class="detail-meta">${node.occurredOn}${
      node.importance === "milestone"
        ? ' · <span class="badge-milestone">里程碑</span>'
        : ""
    }</div>
      <h3>${node.title}</h3>
      <div class="detail-body">${node.description || node.summary}</div>
      <p style="margin-top:1rem;font-size:0.85rem">${source}</p>
      <div style="margin-top:0.75rem;display:flex;flex-wrap:wrap;gap:0.35rem">
        ${node.tags.map((t) => `<span class="chip">${t}</span>`).join("")}
      </div>
      ${editBlock}
    `;

    if (!readOnly) {
      els.detail.querySelector("[data-detail-action=edit]")?.addEventListener(
        "click",
        () => openEditor("edit", node.id)
      );
      els.detail.querySelector("[data-detail-action=delete]")?.addEventListener(
        "click",
        () => deleteNode(node.id)
      );
    }
  }

  function openEditor(mode, nodeId) {
    const node =
      mode === "edit" ? data.nodes.find((n) => n.id === nodeId) : null;
    openNodeEditor({
      mode,
      node,
      phases: data.phases,
      onSave: (payload) => {
        if (mode === "create") {
          const id = `n-${Date.now()}`;
          data.nodes.push({
            id,
            sameDayOrder: nextSameDayOrder(data.nodes, payload.occurredOn),
            ...payload,
          });
          state.selectedId = id;
        } else if (node) {
          Object.assign(node, payload);
        }
        refresh();
      },
      onDelete:
        mode === "edit" && node
          ? () => deleteNode(node.id)
          : undefined,
    });
  }

  function deleteNode(id) {
    if (!confirm("确定删除该节点？原型中仅影响当前会话内存数据。")) return;
    data.nodes = data.nodes.filter((n) => n.id !== id);
    if (state.selectedId === id) state.selectedId = null;
    refresh();
  }

  function refresh() {
    syncCount();
    renderTags();
    renderTrack();
  }

  function renderTrack() {
    if (!els.track) return;
    const nodes = filteredNodes();
    const phaseMap = Object.fromEntries(data.phases.map((p) => [p.id, p]));
    let html = '<div class="spine-line" aria-hidden="true"></div>';
    let lastPhase = null;

    nodes.forEach((node, index) => {
      if (node.phaseId !== lastPhase) {
        lastPhase = node.phaseId;
        const ph = phaseMap[node.phaseId];
        if (ph) {
          html += `<div class="phase-header ${phaseClass[ph.colorToken] || ""}"><span>${ph.name}</span></div>`;
        }
      }
      const side = index % 2 === 0 ? "node-row--right" : "node-row--left";
      const selected = state.selectedId === node.id ? " is-selected" : "";
      const dotClass =
        node.importance === "milestone" ? " node-dot--milestone" : "";
      html += `
        <article class="node-row ${side}" data-node-id="${node.id}">
          <div class="node-card-wrap">
            <div class="node-card card${selected}" tabindex="0" role="button">
              <div class="node-date">${node.occurredOn}</div>
              <h4 class="node-title">${node.title}</h4>
              <p class="node-summary">${node.summary}</p>
              <div class="node-tags">
                ${node.tags.map((t) => `<span class="chip chip--muted">${t}</span>`).join("")}
              </div>
            </div>
          </div>
          <div class="node-dot${dotClass}" aria-hidden="true"></div>
        </article>`;
    });

    if (!nodes.length) {
      html += `<p class="empty-state" style="text-align:center;padding:3rem 0">没有匹配的节点，试试调整筛选条件。</p>`;
    }

    els.track.innerHTML = html;

    els.track.querySelectorAll(".node-card").forEach((card) => {
      const row = card.closest(".node-row");
      const id = row?.dataset.nodeId;
      const node = data.nodes.find((n) => n.id === id);
      const select = () => {
        state.selectedId = id;
        renderTrack();
        renderDetail(node);
        if (els.detailPanel?.classList.contains("is-open")) {
          /* keep panel open on mobile */
        }
      };
      card.addEventListener("click", select);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          select();
        }
      });
    });

    if (state.selectedId) {
      const still = nodes.find((n) => n.id === state.selectedId);
      renderDetail(still || data.nodes.find((n) => n.id === state.selectedId) || null);
    }
  }

  if (els.search) {
    els.search.addEventListener("input", (e) => {
      state.keyword = e.target.value;
      renderTrack();
    });
  }

  if (els.sortToggle) {
    els.sortToggle.addEventListener("click", () => {
      state.sortAsc = !state.sortAsc;
      els.sortToggle.textContent = state.sortAsc ? "时间正序" : "时间倒序";
      els.sortToggle.setAttribute(
        "aria-pressed",
        state.sortAsc ? "true" : "false"
      );
      renderTrack();
    });
  }

  if (!readOnly && els.addNode) {
    els.addNode.disabled = false;
    els.addNode.addEventListener("click", () => openEditor("create"));
  }

  if (els.exportJson) {
    els.exportJson.addEventListener("click", () => {
      downloadTimelineJson({
        timeline: data.timeline,
        phases: data.phases,
        nodes: data.nodes,
      });
    });
  }

  document.querySelectorAll("[data-panel-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.panelToggle;
      const panel =
        target === "sidebar" ? els.sidebar : els.detailPanel;
      panel?.classList.toggle("is-open");
    });
  });

  renderPhaseFilter();
  syncCount();
  renderTags();
  renderTrack();

  return { getData: () => data };
}

window.ChronoSpine.initTimelineView = initTimelineView;

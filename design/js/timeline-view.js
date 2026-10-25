window.ChronoSpine = window.ChronoSpine || {};

const CS = window.ChronoSpine;
const parseNodeInstant = (node) => CS.parseNodeInstant(node);
const formatNodeDateTime = (node) => CS.formatNodeDateTime(node);
const formatInstant = (value) => CS.formatInstant(value);
const normalizeNodeFields = (node) => CS.normalizeNodeFields(node);

const phaseClass = {
  teal: "phase-header--teal",
  amber: "phase-header--amber",
  violet: "phase-header--violet",
};

function compareNodes(a, b, sortAsc) {
  const ta = parseNodeInstant(a).getTime();
  const tb = parseNodeInstant(b).getTime();
  if (ta !== tb) return sortAsc ? ta - tb : tb - ta;
  return a.sameDayOrder - b.sameDayOrder;
}

function collectTags(nodes) {
  const set = new Set();
  nodes.forEach((n) => n.tags.forEach((t) => set.add(t)));
  return [...set].sort();
}

function cloneData(raw) {
  const copy =
    typeof structuredClone === "function"
      ? structuredClone(raw)
      : JSON.parse(JSON.stringify(raw));
  copy.nodes = copy.nodes.map(normalizeNodeFields);
  return copy;
}

function nextSameDayOrder(nodes, occurredAt) {
  const day = occurredAt.slice(0, 10);
  const same = nodes.filter((n) => n.occurredOn === day || n.occurredAt?.startsWith(day));
  if (!same.length) return 0;
  return Math.max(...same.map((n) => n.sameDayOrder)) + 1;
}

function nowInsertAfterIndex(nodes) {
  const now = Date.now();
  for (let i = 0; i < nodes.length; i++) {
    if (parseNodeInstant(nodes[i]).getTime() > now) return i - 1;
  }
  return nodes.length - 1;
}

function renderNowMarkerHtml() {
  const label = formatInstant(new Date());
  return `
    <div class="now-marker-row" id="spine-now-marker" aria-label="当前时间位置">
      <div class="now-marker-hub" aria-hidden="true">
        <span class="now-marker-ring"></span>
        <span class="now-marker-core"></span>
      </div>
      <div class="now-marker-caption">
        <span class="now-marker-label">此刻</span>
        <time class="now-marker-time" datetime="${new Date().toISOString()}">${label}</time>
      </div>
    </div>`;
}

/** 事件源 + 同题，与节点小时间轴同结构的迷你轴（时间轴 1） */
function renderSourceSameTopicItems(context, opts = {}) {
  const sourceLinkClass = opts.sourceLinkClass || "source-link";
  const sameTopicKind = opts.sameTopicKind || "同题事件";
  const emptySourceText = opts.emptySourceText || "暂无官方事件源";
  const compactBadge = Boolean(opts.compactBadge);
  const thirdParty = CS.isThirdPartyOnly(context);
  const badgeClass = compactBadge
    ? "badge-third-party-only badge-third-party-only--compact"
    : "badge-third-party-only";
  const badgeTitle = ' title="暂无官方源，以下为第三方平行报道"';

  return `
    <div class="ctx-tl__item ctx-tl__item--source">
      <div class="ctx-tl__rail" aria-hidden="true"><span class="ctx-tl__dot ctx-tl__dot--source"></span></div>
      <div class="ctx-tl__body">
        <div class="ctx-tl__kind">事件源</div>
        ${
          thirdParty
            ? `<span class="${badgeClass}"${compactBadge ? "" : badgeTitle}>仅第三方报道</span>`
            : ""
        }
        ${
          context.eventSource
            ? CS.renderSourceLinkHtml(context.eventSource, sourceLinkClass)
            : `<span class="text-muted">${emptySourceText}</span>`
        }
      </div>
    </div>
    <div class="ctx-tl__item ctx-tl__item--same-topic">
      <div class="ctx-tl__rail" aria-hidden="true"><span class="ctx-tl__dot"></span></div>
      <div class="ctx-tl__body">
        <div class="ctx-tl__kind">${sameTopicKind}</div>
        <div class="same-topic-wrap">${CS.renderSameTopicChipsHtml(context.sameTopicEvents)}</div>
      </div>
    </div>`;
}

function renderProgressMiniAxis(progressItem) {
  return `
    <div class="node-context-timeline node-context-timeline--nested" aria-label="进展来源小时间轴">
      ${renderSourceSameTopicItems(progressItem, {
        sourceLinkClass: "source-link",
        sameTopicKind: "同题",
        emptySourceText: "暂无官方源",
        compactBadge: true,
      })}
    </div>`;
}

function renderContextProgressRow(progressItem, kindLabel, extraClass) {
  const esc = CS.escapeHtml || ((s) => s);
  return `
    <div class="ctx-tl__item ctx-tl__item--progress ${extraClass || ""}">
      <div class="ctx-tl__rail" aria-hidden="true"><span class="ctx-tl__dot"></span></div>
      <div class="ctx-tl__body">
        <div class="ctx-tl__kind">${kindLabel}</div>
        <time class="ctx-tl__time">${formatInstant(progressItem.occurredAt)}</time>
        <div class="ctx-tl__title">${esc(progressItem.title)}</div>
        ${progressItem.summary ? `<p class="ctx-tl__summary">${esc(progressItem.summary)}</p>` : ""}
        ${renderProgressMiniAxis(progressItem)}
      </div>
    </div>`;
}

function renderNodeContextTimeline(node) {
  const esc = CS.escapeHtml || ((s) => s);
  const sorted = CS.sortProgressByTime(node.progress || []);
  const latest = sorted.length ? sorted[sorted.length - 1] : null;
  const earlier = sorted.length > 1 ? sorted.slice(0, -1) : [];

  let rows = renderSourceSameTopicItems(node, {
    sourceLinkClass: "detail-source-link",
    sameTopicKind: "同题事件",
  });

  earlier.forEach((p) => {
    rows += renderContextProgressRow(p, "事件进展");
  });

  if (latest) {
    rows += `
    <div class="ctx-tl__item ctx-tl__item--progress ctx-tl__item--latest">
      <div class="ctx-tl__rail" aria-hidden="true"><span class="ctx-tl__dot ctx-tl__dot--latest"></span></div>
      <div class="ctx-tl__body">
        <div class="ctx-tl__kind">最新进展</div>
        <time class="ctx-tl__time">${formatInstant(latest.occurredAt)}</time>
        <div class="ctx-tl__title">${esc(latest.title)}</div>
        ${latest.summary ? `<p class="ctx-tl__summary">${esc(latest.summary)}</p>` : ""}
        ${renderProgressMiniAxis(latest)}
      </div>
    </div>`;
  }

  return `<section class="detail-section">
    <h4 class="detail-section-title">节点小时间轴</h4>
    <div class="node-context-timeline" aria-label="节点小时间轴">${rows}</div>
  </section>`;
}

function initTimelineView(options = {}) {
  const { readOnly = false, scrollToNowOnInit = true } = options;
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
    scrollNow: document.getElementById("btn-scroll-now"),
    main: document.querySelector(".timeline-main"),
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

  function scrollToNowMarker(behavior = "smooth") {
    const marker = document.getElementById("spine-now-marker");
    if (marker) {
      marker.scrollIntoView({ block: "center", behavior });
      return;
    }
    els.main?.querySelector(".node-row--now-context")?.scrollIntoView({
      block: "center",
      behavior,
    });
  }

  function selectNodeById(id) {
    const node = data.nodes.find((n) => n.id === id);
    if (!node) return;
    state.selectedId = id;
    renderTrack();
    renderDetail(node);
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

    const thirdPartyBadge = CS.isThirdPartyOnly(node)
      ? ' · <span class="badge-third-party-only">仅第三方报道</span>'
      : "";

    const editBlock = readOnly
      ? ""
      : `<div class="detail-actions">
          <button type="button" class="btn btn-ghost" data-detail-action="edit">编辑</button>
          <button type="button" class="btn btn-ghost" data-detail-action="delete">删除</button>
        </div>`;

    els.detail.innerHTML = `
      <div class="detail-meta">${formatNodeDateTime(node)}${
      node.importance === "milestone"
        ? ' · <span class="badge-milestone">里程碑</span>'
        : ""
    }${thirdPartyBadge}</div>
      <h3>${node.title}</h3>
      <div class="detail-body">${node.description || node.summary}</div>

      ${renderNodeContextTimeline(node)}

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
          data.nodes.push(
            normalizeNodeFields({
              id,
              sameDayOrder: nextSameDayOrder(data.nodes, payload.occurredAt),
              sameTopicEvents: [],
              progress: [],
              ...payload,
            })
          );
          state.selectedId = id;
        } else if (node) {
          Object.assign(node, normalizeNodeFields({ ...node, ...payload }));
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

  function renderNodeRow(node, index, contextFlags) {
    const side = index % 2 === 0 ? "node-row--right" : "node-row--left";
    const selected = state.selectedId === node.id ? " is-selected" : "";
    const dotClass =
      node.importance === "milestone" ? " node-dot--milestone" : "";
    const contextClass = contextFlags.join(" ");
    const latestProgress = CS.latestProgress
      ? CS.latestProgress(node.progress)
      : null;
    const cardThirdParty =
      CS.isThirdPartyOnly(node) && !node.eventSource
        ? '<span class="badge-third-party-only badge-third-party-only--compact">仅第三方</span>'
        : "";

    return `
      <article class="node-row ${side} ${contextClass}" data-node-id="${node.id}">
        <div class="node-card-wrap">
          <div class="node-card card${selected}" tabindex="0" role="button">
            <div class="node-date">${formatNodeDateTime(node)} ${cardThirdParty}</div>
            <h4 class="node-title">${node.title}</h4>
            <p class="node-summary">${node.summary}</p>
            ${
              latestProgress
                ? `<p class="node-progress-hint"><span class="node-progress-hint__label">最新进展</span>${latestProgress.title}</p>`
                : ""
            }
            <div class="node-tags">
              ${node.tags.map((t) => `<span class="chip chip--muted">${t}</span>`).join("")}
            </div>
          </div>
        </div>
        <div class="node-spine-cell">
          <div class="node-connector" aria-hidden="true">
            <span class="node-connector__line"></span>
            <span class="node-connector__chevron"></span>
          </div>
          <div class="node-dot${dotClass}"></div>
        </div>
      </article>`;
  }

  function renderTrack() {
    if (!els.track) return;
    const nodes = filteredNodes();
    const phaseMap = Object.fromEntries(data.phases.map((p) => [p.id, p]));
    let html = '<div class="spine-line" aria-hidden="true"></div>';
    let lastPhase = null;

    const insertAfter = nowInsertAfterIndex(nodes);
    const nowMs = Date.now();
    const contextNodeId =
      insertAfter >= 0 && nodes[insertAfter]
        ? nodes[insertAfter].id
        : null;

    nodes.forEach((node, index) => {
      if (node.phaseId !== lastPhase) {
        lastPhase = node.phaseId;
        const ph = phaseMap[node.phaseId];
        if (ph) {
          html += `<div class="phase-header ${phaseClass[ph.colorToken] || ""}"><span>${ph.name}</span></div>`;
        }
      }

      const flags = [];
      if (node.id === contextNodeId) flags.push("node-row--now-context");
      if (parseNodeInstant(node).getTime() <= nowMs && index === insertAfter) {
        flags.push("node-row--last-before-now");
      }

      if (insertAfter === -1 && index === 0) {
        html += renderNowMarkerHtml();
      }

      html += renderNodeRow(node, index, flags);

      if (index === insertAfter && insertAfter >= 0) {
        html += renderNowMarkerHtml();
      }
    });

    if (!nodes.length) {
      html += renderNowMarkerHtml();
      html += `<p class="empty-state" style="text-align:center;padding:3rem 0">没有匹配的节点，试试调整筛选条件。</p>`;
    } else if (insertAfter === nodes.length - 1 && parseNodeInstant(nodes[nodes.length - 1]).getTime() <= nowMs) {
      /* marker already appended in loop */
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
      };
      card.addEventListener("click", select);
      if (!readOnly && id) {
        card.addEventListener("dblclick", (e) => {
          e.preventDefault();
          select();
          openEditor("edit", id);
        });
      }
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

  if (els.scrollNow) {
    els.scrollNow.addEventListener("click", () => scrollToNowMarker("smooth"));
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

  CS.bindSourceRefClick?.(document.body);

  renderPhaseFilter();
  syncCount();
  renderTags();
  renderTrack();

  if (scrollToNowOnInit) {
    requestAnimationFrame(() => scrollToNowMarker("instant"));
  }

  return { getData: () => data, scrollToNow: scrollToNowMarker };
}

window.ChronoSpine.initTimelineView = initTimelineView;

window.ChronoSpine = window.ChronoSpine || {};

const CS = window.ChronoSpine;
const parseNodeInstant = (node) => CS.parseNodeInstant(node);
const formatNodeDateTime = (node) => CS.formatNodeDateTime(node);
const formatInstant = (value) => CS.formatInstant(value);
const normalizeNodeFields = (node) => CS.normalizeNodeFields(node);

const VIEW_MODE_KEY = "chronoSpine.viewMode";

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

/** 返回「此刻」应插在哪一节点之后的下标；-1 表示插在列表最前。须与当前排序方向一致。 */
function nowInsertAfterIndex(nodes, sortAsc) {
  const now = Date.now();
  if (!nodes.length) return -1;

  if (sortAsc) {
    // 正序：过去 → 此刻 → 未来
    for (let i = 0; i < nodes.length; i++) {
      if (parseNodeInstant(nodes[i]).getTime() > now) return i - 1;
    }
    return nodes.length - 1;
  }

  // 倒序：未来 → 此刻 → 过去
  for (let i = 0; i < nodes.length; i++) {
    if (parseNodeInstant(nodes[i]).getTime() <= now) return i - 1;
  }
  return nodes.length - 1;
}

function renderPhaseHeaderHtml(phase) {
  if (!phase) return "";
  return `<div class="phase-header ${phaseClass[phase.colorToken] || ""}"><span>${phase.name}</span></div>`;
}

function loadViewMode() {
  try {
    return localStorage.getItem(VIEW_MODE_KEY) === "drill" ? "drill" : "sidebar";
  } catch {
    return "sidebar";
  }
}

function saveViewMode(mode) {
  try {
    localStorage.setItem(VIEW_MODE_KEY, mode);
  } catch {
    /* ignore */
  }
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

function renderLatestProgressRow(latest) {
  const esc = CS.escapeHtml || ((s) => s);
  return `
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

/** 侧栏子轴：进展按 sortAsc；事件源/同题块正序置顶、倒序置底（RAW-014） */
function renderNodeContextTimeline(node, sortAsc = true) {
  const sorted = CS.sortProgressByTime(node.progress || []);
  const latest = sorted.length ? sorted[sorted.length - 1] : null;
  const earlier = sorted.length > 1 ? sorted.slice(0, -1) : [];

  const metaRows = renderSourceSameTopicItems(node, {
    sourceLinkClass: "detail-source-link",
    sameTopicKind: "同题事件",
  });

  let progressRows = "";
  if (sortAsc) {
    earlier.forEach((p) => {
      progressRows += renderContextProgressRow(p, "事件进展");
    });
    if (latest) progressRows += renderLatestProgressRow(latest);
  } else {
    if (latest) progressRows += renderLatestProgressRow(latest);
    [...earlier].reverse().forEach((p) => {
      progressRows += renderContextProgressRow(p, "事件进展");
    });
  }

  const rows = sortAsc ? metaRows + progressRows : progressRows + metaRows;

  return `<section class="detail-section">
    <h4 class="detail-section-title">节点小时间轴</h4>
    <div class="node-context-timeline" aria-label="节点小时间轴">${rows}</div>
  </section>`;
}

function formatSpineItemTime(item) {
  if (!item.occurredAt) return "—";
  const label = formatInstant(item.occurredAt);
  return item.approximate ? `约 ${label}` : label;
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
    viewMode: loadViewMode(),
    navStack: [{ type: "main" }],
    selectedKey: null,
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
    navContext: document.getElementById("spine-nav-context"),
    navBack: document.getElementById("btn-spine-back"),
    breadcrumb: document.getElementById("spine-breadcrumb"),
    viewModeButtons: document.querySelectorAll("[data-view-mode]"),
    filterHint: document.getElementById("filter-drill-hint"),
  };

  if (els.title) els.title.textContent = data.timeline.title;
  if (els.summary) els.summary.textContent = data.timeline.summary;

  function getNode(id) {
    return data.nodes.find((n) => n.id === id) || null;
  }

  function getProgress(nodeId, progressId) {
    const node = getNode(nodeId);
    if (!node) return null;
    return (node.progress || []).find((p) => p.id === progressId) || null;
  }

  function currentFrame() {
    return state.navStack[state.navStack.length - 1] || { type: "main" };
  }

  function isDrilled() {
    return state.viewMode === "drill" && state.navStack.length > 1;
  }

  function isMainDrillView() {
    return state.viewMode === "drill" && state.navStack.length === 1;
  }

  function currentSpineItems() {
    const frame = currentFrame();
    if (frame.type === "node") {
      const node = getNode(frame.nodeId);
      return node ? CS.buildNodeSpineItems(node, state.sortAsc) : [];
    }
    if (frame.type === "progress") {
      const node = getNode(frame.nodeId);
      const progress = getProgress(frame.nodeId, frame.progressId);
      if (!node || !progress) return [];
      return CS.buildProgressSpineItems(node, progress, state.sortAsc);
    }
    return [];
  }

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
      list = list.filter((n) => n.tags.some((t) => state.activeTags.has(t)));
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
    const node = getNode(id);
    if (!node) return;
    state.selectedId = id;
    state.selectedKey = null;
    syncTrackSelection();
    renderDetail();
  }

  /** 仅更新选中高亮，避免单击后重绘 DOM 导致双击失效 */
  function syncTrackSelection() {
    if (!els.track) return;
    els.track.querySelectorAll(".node-card.is-selected").forEach((card) => {
      card.classList.remove("is-selected");
    });
    if (state.viewMode === "drill" && !isMainDrillView() && state.selectedKey) {
      els.track
        .querySelector(`[data-spine-key="${state.selectedKey}"] .node-card`)
        ?.classList.add("is-selected");
      return;
    }
    if (state.selectedId) {
      els.track
        .querySelector(`.node-row[data-node-id="${state.selectedId}"] .node-card`)
        ?.classList.add("is-selected");
    }
  }

  function syncViewModeUi() {
    els.viewModeButtons?.forEach((btn) => {
      const active = btn.dataset.viewMode === state.viewMode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function syncDrillUi() {
    const drilled = isDrilled();
    els.navContext?.toggleAttribute("hidden", !drilled);
    els.sidebar?.classList.toggle("is-drill-locked", drilled);
    if (els.filterHint) {
      els.filterHint.hidden = !drilled;
    }
    // RAW-014：排序全局可用；「此刻」仍仅主轴根层有意义
    if (els.sortToggle) els.sortToggle.disabled = false;
    const mainLevel = state.viewMode === "sidebar" || state.navStack.length === 1;
    if (els.scrollNow) els.scrollNow.disabled = !mainLevel;
  }

  function renderBreadcrumb() {
    if (!els.breadcrumb) return;
    const crumbs = [{ label: data.timeline.title, index: 0 }];
    state.navStack.forEach((frame, i) => {
      if (i === 0) return;
      if (frame.type === "node") {
        const node = getNode(frame.nodeId);
        crumbs.push({ label: node?.title || "节点", index: i });
      } else if (frame.type === "progress") {
        const progress = getProgress(frame.nodeId, frame.progressId);
        crumbs.push({ label: progress?.title || "进展", index: i });
      }
    });

    els.breadcrumb.innerHTML = crumbs
      .map(
        (crumb, i) => `
      <li>
        ${
          i === crumbs.length - 1
            ? `<span class="spine-breadcrumb__current" aria-current="page">${CS.escapeHtml(crumb.label)}</span>`
            : `<button type="button" class="spine-breadcrumb__link" data-crumb-index="${crumb.index}">${CS.escapeHtml(crumb.label)}</button>`
        }
      </li>`
      )
      .join("");

    els.breadcrumb.querySelectorAll("[data-crumb-index]").forEach((btn) => {
      btn.addEventListener("click", () => {
        jumpToCrumb(Number(btn.dataset.crumbIndex));
      });
    });
  }

  function jumpToCrumb(index) {
    if (index < 0 || index >= state.navStack.length) return;
    state.navStack = state.navStack.slice(0, index + 1);
    state.selectedKey = null;
    renderCenter();
    renderNavContext();
    renderDetail();
    syncDrillUi();
  }

  function popNav() {
    if (state.navStack.length <= 1) return;
    state.navStack.pop();
    state.selectedKey = null;
    renderCenter();
    renderNavContext();
    renderDetail();
    syncDrillUi();
  }

  function pushNav(frame) {
    state.navStack.push(frame);
    state.selectedKey = null;
    renderCenter();
    renderNavContext();
    renderDetail();
    syncDrillUi();
  }

  function renderNavContext() {
    renderBreadcrumb();
    syncDrillUi();
  }

  function setViewMode(mode) {
    if (mode === state.viewMode) return;
    state.viewMode = mode;
    state.navStack = [{ type: "main" }];
    state.selectedKey = null;
    saveViewMode(mode);
    syncViewModeUi();
    renderCenter();
    renderDetail();
    renderNavContext();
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
      if (isDrilled()) return;
      state.activePhaseId = els.phaseFilter.value;
      renderCenter();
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
        if (isDrilled()) return;
        const t = btn.dataset.tag;
        if (state.activeTags.has(t)) state.activeTags.delete(t);
        else state.activeTags.add(t);
        renderTags();
        renderCenter();
      });
    });
  }

  function renderNodeOverview(node, opts = {}) {
    const esc = CS.escapeHtml || ((s) => s);
    const { showActions = false, heading = "h3" } = opts;
    const thirdPartyBadge = CS.isThirdPartyOnly(node)
      ? ' · <span class="badge-third-party-only">仅第三方报道</span>'
      : "";
    const editBlock =
      showActions && !readOnly
        ? `<div class="detail-actions">
            <button type="button" class="btn btn-ghost" data-detail-action="edit">编辑</button>
            <button type="button" class="btn btn-ghost" data-detail-action="delete">删除</button>
          </div>`
        : "";

    return `
      <div class="detail-meta">${formatNodeDateTime(node)}${
      node.importance === "milestone"
        ? ' · <span class="badge-milestone">里程碑</span>'
        : ""
    }${thirdPartyBadge}</div>
      <${heading}>${esc(node.title)}</${heading}>
      <div class="detail-body">${esc(node.description || node.summary)}</div>
      ${
        node.eventSource
          ? `<section class="detail-section"><h4 class="detail-section-title">事件源</h4>${CS.renderSourceLinkHtml(node.eventSource, "detail-source-link")}</section>`
          : ""
      }
      ${
        node.sameTopicEvents?.length
          ? `<section class="detail-section"><h4 class="detail-section-title">同题事件</h4><div class="same-topic-wrap">${CS.renderSameTopicChipsHtml(node.sameTopicEvents)}</div></section>`
          : ""
      }
      <div style="margin-top:0.75rem;display:flex;flex-wrap:wrap;gap:0.35rem">
        ${node.tags.map((t) => `<span class="chip">${esc(t)}</span>`).join("")}
      </div>
      ${editBlock}`;
  }

  function renderProgressOverview(node, progress) {
    const esc = CS.escapeHtml || ((s) => s);
    const thirdPartyBadge = CS.isThirdPartyOnly(progress)
      ? ' · <span class="badge-third-party-only">仅第三方报道</span>'
      : "";
    return `
      <div class="detail-meta">${formatInstant(progress.occurredAt)}${thirdPartyBadge}</div>
      <h3>${esc(progress.title)}</h3>
      ${progress.summary ? `<div class="detail-body">${esc(progress.summary)}</div>` : ""}
      <p class="field-hint">所属节点：${esc(node.title)}</p>
      ${
        progress.eventSource
          ? `<section class="detail-section"><h4 class="detail-section-title">事件源</h4>${CS.renderSourceLinkHtml(progress.eventSource, "detail-source-link")}</section>`
          : CS.isThirdPartyOnly(progress)
            ? `<section class="detail-section"><span class="badge-third-party-only">仅第三方报道</span></section>`
            : ""
      }
      ${
        progress.sameTopicEvents?.length
          ? `<section class="detail-section"><h4 class="detail-section-title">同题事件</h4><div class="same-topic-wrap">${CS.renderSameTopicChipsHtml(progress.sameTopicEvents)}</div></section>`
          : ""
      }`;
  }

  function renderSpineItemDetail(item) {
    const esc = CS.escapeHtml || ((s) => s);
    const time = formatSpineItemTime(item);

    if (item.kind === "source" || item.kind === "sameTopic") {
      const ref = item.payload.ref;
      const kindName = item.kind === "source" ? "事件源" : "同题事件";
      return `
        <div class="detail-meta">${kindName} · ${time}</div>
        <h3>${esc(item.title)}</h3>
        <section class="detail-section">
          <h4 class="detail-section-title">报道信息</h4>
          <dl class="source-ref-dialog__meta detail-dl">
            <div><dt>渠道</dt><dd>${esc(ref.publisher || "—")}</dd></div>
            <div><dt>标题</dt><dd>${esc(ref.label || "—")}</dd></div>
            <div><dt>链接</dt><dd>${ref.url ? `<a href="${esc(ref.url)}" target="_blank" rel="noopener">${esc(ref.url)}</a>` : "—"}</dd></div>
          </dl>
          ${CS.renderSourceLinkHtml(ref, "detail-source-link")}
        </section>`;
    }

    if (item.kind === "progress" || item.kind === "latestProgress") {
      const { node, progress } = item.payload;
      return `
        <div class="detail-meta">${item.kindLabel} · ${time}</div>
        <h3>${esc(progress.title)}</h3>
        ${progress.summary ? `<div class="detail-body">${esc(progress.summary)}</div>` : ""}
        <p class="field-hint">所属节点：${esc(node.title)}</p>
        ${
          progress.eventSource
            ? `<section class="detail-section"><h4 class="detail-section-title">事件源</h4>${CS.renderSourceLinkHtml(progress.eventSource, "detail-source-link")}</section>`
            : CS.isThirdPartyOnly(progress)
              ? `<section class="detail-section"><span class="badge-third-party-only">仅第三方报道</span></section>`
              : ""
        }
        ${
          progress.sameTopicEvents?.length
            ? `<section class="detail-section"><h4 class="detail-section-title">同题事件</h4><div class="same-topic-wrap">${CS.renderSameTopicChipsHtml(progress.sameTopicEvents)}</div></section>`
            : ""
        }
        ${
          item.drillable
            ? `<p class="field-hint drill-hint">双击该条目可下钻查看来源时间轴</p>`
            : ""
        }`;
    }

    return `<p class="empty-state">暂无详情</p>`;
  }

  function renderSidebarDetail(node) {
    if (!els.detail) return;
    if (!node) {
      els.detail.innerHTML =
        '<p class="empty-state">选择时间轴上的节点查看详情</p>';
      return;
    }

    els.detail.innerHTML =
      renderNodeOverview(node, { showActions: true }) +
      renderNodeContextTimeline(node, state.sortAsc);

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

  function renderDrillDetail() {
    if (!els.detail) return;
    const frame = currentFrame();

    if (frame.type === "main") {
      const node = state.selectedId ? getNode(state.selectedId) : null;
      if (!node) {
        els.detail.innerHTML =
          '<p class="empty-state">选择时间轴上的节点查看详情</p>';
        return;
      }
      els.detail.innerHTML = renderNodeOverview(node, {
        showActions: true,
        heading: "h3",
      });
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
      return;
    }

    if (frame.type === "node") {
      const node = getNode(frame.nodeId);
      if (!node) {
        els.detail.innerHTML = '<p class="empty-state">节点不存在</p>';
        return;
      }
      if (!state.selectedKey) {
        els.detail.innerHTML = renderNodeOverview(node, { heading: "h3" });
        return;
      }
      const item = CS.findSpineItemByKey(
        CS.buildNodeSpineItems(node, state.sortAsc),
        state.selectedKey
      );
      els.detail.innerHTML = item
        ? renderSpineItemDetail(item)
        : '<p class="empty-state">条目不存在</p>';
      return;
    }

    if (frame.type === "progress") {
      const node = getNode(frame.nodeId);
      const progress = getProgress(frame.nodeId, frame.progressId);
      if (!node || !progress) {
        els.detail.innerHTML = '<p class="empty-state">进展不存在</p>';
        return;
      }
      if (!state.selectedKey) {
        els.detail.innerHTML = renderProgressOverview(node, progress);
        return;
      }
      const item = CS.findSpineItemByKey(
        CS.buildProgressSpineItems(node, progress, state.sortAsc),
        state.selectedKey
      );
      els.detail.innerHTML = item
        ? renderSpineItemDetail(item)
        : '<p class="empty-state">条目不存在</p>';
    }
  }

  function renderDetail() {
    if (state.viewMode === "sidebar") {
      renderSidebarDetail(state.selectedId ? getNode(state.selectedId) : null);
    } else {
      renderDrillDetail();
    }
  }

  function openEditor(mode, nodeId) {
    const node = mode === "edit" ? getNode(nodeId) : null;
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
        mode === "edit" && node ? () => deleteNode(node.id) : undefined,
    });
  }

  function deleteNode(id) {
    if (!confirm("确定删除该节点？原型中仅影响当前会话内存数据。")) return;
    data.nodes = data.nodes.filter((n) => n.id !== id);
    if (state.selectedId === id) state.selectedId = null;
    state.navStack = [{ type: "main" }];
    state.selectedKey = null;
    refresh();
  }

  function refresh() {
    syncCount();
    renderTags();
    renderCenter();
    renderDetail();
    renderNavContext();
  }

  /**
   * 主轴下钻各层共用的节点行（与大轴 EventNode 卡片同构）。
   * 侧栏子轴模式的右侧「节点小时间轴」不走此路径。
   */
  function renderAxisNodeRow(view, index) {
    const esc = CS.escapeHtml || ((s) => s);
    const side = index % 2 === 0 ? "node-row--right" : "node-row--left";
    const selected = view.selected ? " is-selected" : "";
    const drillable = Boolean(view.drillable);
    const drillClass = drillable ? " node-card--drillable" : "";
    const rowDrillClass = drillable ? " node-row--drillable" : "";
    const dotClass = [
      view.importance === "milestone" ? "node-dot--milestone" : "",
      drillable ? "node-dot--drillable" : "",
    ]
      .filter(Boolean)
      .join(" ");
    const contextClass = (view.contextFlags || []).filter(Boolean).join(" ");
    const cardThirdParty = view.thirdPartyOnly
      ? '<span class="badge-third-party-only badge-third-party-only--compact">仅第三方</span>'
      : "";
    const cardDrillBadge = drillable
      ? `<span class="badge-drillable" title="双击进入子事件轴"><span class="badge-drillable__glyph" aria-hidden="true"></span>可下钻</span>`
      : "";
    const summaryHtml = view.summary
      ? `<p class="node-summary">${esc(view.summary)}</p>`
      : "";
    const latestHtml = view.latestProgressTitle
      ? `<p class="node-progress-hint"><span class="node-progress-hint__label">最新进展</span>${esc(view.latestProgressTitle)}</p>`
      : "";
    const tags = view.tags || [];
    const tagsHtml = tags.length
      ? `<div class="node-tags">${tags
          .map((t) => `<span class="chip chip--muted">${esc(t)}</span>`)
          .join("")}</div>`
      : "";
    const drillHintHtml = drillable
      ? `<p class="node-drill-hint"><span class="node-drill-hint__glyph" aria-hidden="true"></span>双击进入子事件</p>`
      : "";
    const extraAttrs = view.extraAttrs ? ` ${view.extraAttrs}` : "";
    const cardTitle = drillable ? ' title="双击进入子事件轴"' : "";

    return `
      <article class="node-row ${side} ${contextClass}${rowDrillClass}" ${view.rowAttr}="${esc(view.rowKey)}"${extraAttrs}>
        <div class="node-card-wrap">
          <div class="node-card card${selected}${drillClass}" tabindex="0" role="button"${cardTitle}>
            <div class="node-date">${view.dateHtml} ${cardThirdParty}${cardDrillBadge}</div>
            <h4 class="node-title">${esc(view.title)}</h4>
            ${summaryHtml}
            ${latestHtml}
            ${tagsHtml}
            ${drillHintHtml}
          </div>
        </div>
        <div class="node-spine-cell">
          <div class="node-connector" aria-hidden="true">
            <span class="node-connector__line"></span>
            <span class="node-connector__chevron"></span>
          </div>
          <div class="node-dot${dotClass ? ` ${dotClass}` : ""}"></div>
        </div>
      </article>`;
  }

  function renderNodeRow(node, index, contextFlags) {
    const latestProgress = CS.latestProgress
      ? CS.latestProgress(node.progress)
      : null;
    return renderAxisNodeRow(
      {
        rowAttr: "data-node-id",
        rowKey: node.id,
        dateHtml: formatNodeDateTime(node),
        title: node.title,
        summary: node.summary,
        tags: node.tags || [],
        importance: node.importance,
        thirdPartyOnly: CS.isThirdPartyOnly(node) && !node.eventSource,
        latestProgressTitle: latestProgress ? latestProgress.title : null,
        selected: state.selectedId === node.id,
        // 仅主轴下钻且确有子条目时显示可下钻标识
        drillable:
          state.viewMode === "drill" && CS.hasDrillAxisChildren(node),
        contextFlags,
      },
      index
    );
  }

  /** 下钻层：同构节点集合 → 与主轴相同的节点行样式 */
  function renderSpineItemRow(item, index) {
    return renderAxisNodeRow(
      {
        rowAttr: "data-spine-key",
        rowKey: item.key,
        extraAttrs: `data-drillable="${item.drillable ? "1" : "0"}"`,
        dateHtml: formatSpineItemTime(item),
        title: item.title,
        summary: item.summary,
        tags: item.tags || (item.kindLabel ? [item.kindLabel] : []),
        importance: item.importance || "normal",
        thirdPartyOnly: Boolean(item.thirdPartyOnly),
        latestProgressTitle: item.latestProgressTitle || null,
        selected: state.selectedKey === item.key,
        drillable: Boolean(item.drillable),
        contextFlags: [],
      },
      index
    );
  }

  function renderMainTrack() {
    const nodes = filteredNodes();
    const phaseMap = Object.fromEntries(data.phases.map((p) => [p.id, p]));
    let html = '<div class="spine-line" aria-hidden="true"></div>';

    const insertAfter = nowInsertAfterIndex(nodes, state.sortAsc);
    const nowMs = Date.now();
    const contextNodeId =
      insertAfter >= 0 && nodes[insertAfter] ? nodes[insertAfter].id : null;

    // 正序：阶段头在段首；倒序：阶段头在段尾（整段镜像，顶/底对调）
    nodes.forEach((node, index) => {
      const phaseStarts =
        index === 0 || node.phaseId !== nodes[index - 1].phaseId;
      const phaseEnds =
        index === nodes.length - 1 || node.phaseId !== nodes[index + 1].phaseId;

      if (state.sortAsc && phaseStarts) {
        html += renderPhaseHeaderHtml(phaseMap[node.phaseId]);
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

      if (!state.sortAsc && phaseEnds) {
        html += renderPhaseHeaderHtml(phaseMap[node.phaseId]);
      }
    });

    if (!nodes.length) {
      html += renderNowMarkerHtml();
      html += `<p class="empty-state" style="text-align:center;padding:3rem 0">没有匹配的节点，试试调整筛选条件。</p>`;
    }

    return html;
  }

  function renderDrillTrack() {
    const items = currentSpineItems();
    let html = '<div class="spine-line" aria-hidden="true"></div>';
    if (!items.length) {
      html += `<p class="empty-state" style="text-align:center;padding:3rem 0">该层暂无条目。</p>`;
      return html;
    }
    items.forEach((item, index) => {
      html += renderSpineItemRow(item, index);
    });
    return html;
  }

  function renderCenter() {
    if (!els.track) return;
    const frame = currentFrame();
    if (state.viewMode === "sidebar" || frame.type === "main") {
      els.track.innerHTML = renderMainTrack();
    } else {
      els.track.innerHTML = renderDrillTrack();
    }
  }

  function handleSpineClick(e) {
    if (e.target.closest("[data-action=open-source-ref]")) return;

    const spineRow = e.target.closest("[data-spine-key]");
    if (spineRow && state.viewMode === "drill" && !isMainDrillView()) {
      state.selectedKey = spineRow.dataset.spineKey;
      syncTrackSelection();
      renderDetail();
      return;
    }

    const nodeRow = e.target.closest(".node-row[data-node-id]");
    if (!nodeRow) return;
    const id = nodeRow.dataset.nodeId;
    if (!getNode(id)) return;
    state.selectedId = id;
    state.selectedKey = null;
    syncTrackSelection();
    renderDetail();
  }

  function handleSpineDblClick(e) {
    if (e.target.closest("[data-action=open-source-ref]")) return;

    const spineRow = e.target.closest("[data-spine-key]");
    if (spineRow && state.viewMode === "drill" && !isMainDrillView()) {
      e.preventDefault();
      const key = spineRow.dataset.spineKey;
      const item = CS.findSpineItemByKey(currentSpineItems(), key);
      if (item?.drillable && item.payload?.progress) {
        pushNav({
          type: "progress",
          nodeId: item.payload.node.id,
          progressId: item.payload.progress.id,
        });
      }
      return;
    }

    const nodeRow = e.target.closest(".node-row[data-node-id]");
    if (!nodeRow) return;
    const id = nodeRow.dataset.nodeId;
    const node = getNode(id);
    if (state.viewMode === "drill" && isMainDrillView() && node) {
      e.preventDefault();
      state.selectedId = id;
      if (!CS.hasDrillAxisChildren(node)) return;
      pushNav({ type: "node", nodeId: id });
      return;
    }
    if (!readOnly && state.viewMode === "sidebar") {
      e.preventDefault();
      state.selectedId = id;
      syncTrackSelection();
      renderDetail();
      openEditor("edit", id);
    }
  }

  function handleSpineKeydown(e) {
    const card = e.target.closest(".node-card");
    if (!card || (e.key !== "Enter" && e.key !== " ")) return;
    e.preventDefault();
    card.click();
  }

  if (els.search) {
    els.search.addEventListener("input", (e) => {
      if (isDrilled()) return;
      state.keyword = e.target.value;
      renderCenter();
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
      renderCenter();
      renderDetail();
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

  els.viewModeButtons?.forEach((btn) => {
    btn.addEventListener("click", () => {
      setViewMode(btn.dataset.viewMode === "drill" ? "drill" : "sidebar");
    });
  });

  els.navBack?.addEventListener("click", popNav);

  document.querySelectorAll("[data-panel-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.panelToggle;
      const panel = target === "sidebar" ? els.sidebar : els.detailPanel;
      panel?.classList.toggle("is-open");
    });
  });

  if (els.track) {
    els.track.addEventListener("click", handleSpineClick);
    els.track.addEventListener("dblclick", handleSpineDblClick);
    els.track.addEventListener("keydown", handleSpineKeydown);
  }

  CS.bindSourceRefClick?.(document.body);

  renderPhaseFilter();
  syncCount();
  renderTags();
  syncViewModeUi();
  renderCenter();
  renderDetail();
  renderNavContext();

  if (scrollToNowOnInit) {
    requestAnimationFrame(() => scrollToNowMarker("instant"));
  }

  return { getData: () => data, scrollToNow: scrollToNowMarker };
}

window.ChronoSpine.initTimelineView = initTimelineView;

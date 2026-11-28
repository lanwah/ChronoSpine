window.ChronoSpine = window.ChronoSpine || {};

(function (CS) {
  const KIND_ORDER = { source: 0, sameTopic: 1, progress: 2, latestProgress: 3 };

  function instantMs(value) {
    if (!value) return 0;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? 0 : d.getTime();
  }

  function compareSpineItems(a, b, sortAsc = true) {
    const ta = instantMs(a.occurredAt);
    const tb = instantMs(b.occurredAt);
    if (ta !== tb) return sortAsc ? ta - tb : tb - ta;
    return (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9);
  }

  function formatPublisherLabel(ref) {
    if (ref.publisher && ref.label) {
      return `${ref.publisher}：${ref.label}`;
    }
    return ref.publisher || ref.label || "来源";
  }

  /** 上下文是否含可下钻子条目（事件源 / 同题 / 进展） */
  function hasDrillAxisChildren(context) {
    if (!context || typeof context !== "object") return false;
    const src = CS.normalizeSourceRef
      ? CS.normalizeSourceRef(context.eventSource)
      : context.eventSource;
    if (src) return true;
    const topics = CS.normalizeSameTopicEvents
      ? CS.normalizeSameTopicEvents(context.sameTopicEvents)
      : context.sameTopicEvents || [];
    if (Array.isArray(topics) && topics.length) return true;
    if (Array.isArray(context.progress) && context.progress.length) return true;
    return false;
  }

  /**
   * 主轴下钻层的同构节点视图：字段对齐 EventNode 卡片所需形状，
   * 另附 kind/payload 供详情与下钻导航（侧栏子轴模式不使用本结构）。
   */
  function makeDrillAxisNode(fields) {
    return {
      key: fields.key,
      occurredAt: fields.occurredAt || null,
      approximate: Boolean(fields.approximate),
      title: fields.title || "",
      summary: fields.summary || "",
      tags: Array.isArray(fields.tags) ? fields.tags : [],
      importance: fields.importance || "normal",
      thirdPartyOnly: Boolean(fields.thirdPartyOnly),
      latestProgressTitle: fields.latestProgressTitle || null,
      drillable: Boolean(fields.drillable),
      kind: fields.kind,
      kindLabel: fields.kindLabel || "",
      payload: fields.payload || null,
    };
  }

  function pushSourceItem(items, keyPrefix, ref, fallbackAt, scope) {
    const normalized = CS.normalizeSourceRef(ref);
    if (!normalized) return;
    items.push(
      makeDrillAxisNode({
        key: keyPrefix,
        kind: "source",
        kindLabel: "事件源",
        occurredAt: CS.resolveSourceAt(normalized, fallbackAt),
        approximate: CS.isApproximateSourceTime(ref),
        title: formatPublisherLabel(normalized),
        summary: normalized.url ? "官方来源" : "官方来源（无链接）",
        tags: ["事件源"],
        importance: "normal",
        drillable: false,
        payload: { scope, ref: normalized, ...scope },
      })
    );
  }

  function pushSameTopicItems(items, keyPrefix, list, fallbackAt, scope) {
    (list || []).forEach((raw, i) => {
      const ref = CS.normalizeSourceRef(raw);
      if (!ref) return;
      items.push(
        makeDrillAxisNode({
          key: `${keyPrefix}:${i}`,
          kind: "sameTopic",
          kindLabel: "同题事件",
          occurredAt: CS.resolveSourceAt(ref, fallbackAt),
          approximate: CS.isApproximateSourceTime(raw),
          title: formatPublisherLabel(ref),
          summary: ref.publisher || "第三方报道",
          tags: ["同题事件"],
          importance: "normal",
          drillable: false,
          payload: { scope, ref, ...scope },
        })
      );
    });
  }

  function buildNodeSpineItems(node, sortAsc = true) {
    const items = [];
    const fallbackAt = node.occurredAt;
    const latest = CS.latestProgress(node.progress);

    if (node.eventSource) {
      pushSourceItem(items, `source:${node.id}:main`, node.eventSource, fallbackAt, {
        node,
      });
    }

    pushSameTopicItems(items, `same-topic:${node.id}`, node.sameTopicEvents, fallbackAt, {
      node,
    });

    CS.sortProgressByTime(node.progress || []).forEach((progress) => {
      const isLatest = latest && progress.id === latest.id;
      items.push(
        makeDrillAxisNode({
          key: `progress:${node.id}:${progress.id}`,
          kind: isLatest ? "latestProgress" : "progress",
          kindLabel: isLatest ? "最新进展" : "事件进展",
          occurredAt: progress.occurredAt,
          approximate: false,
          title: progress.title,
          summary: progress.summary || "",
          tags: [isLatest ? "最新进展" : "事件进展"],
          importance: isLatest ? "milestone" : "normal",
          thirdPartyOnly: CS.isThirdPartyOnly(progress) && !progress.eventSource,
          drillable: hasDrillAxisChildren(progress),
          payload: { node, progress },
        })
      );
    });

    return items.sort((a, b) => compareSpineItems(a, b, sortAsc));
  }

  function buildProgressSpineItems(node, progressItem, sortAsc = true) {
    const items = [];
    const fallbackAt = progressItem.occurredAt;

    if (progressItem.eventSource) {
      pushSourceItem(
        items,
        `source:${node.id}:${progressItem.id}:main`,
        progressItem.eventSource,
        fallbackAt,
        { node, progress: progressItem }
      );
    }

    pushSameTopicItems(
      items,
      `same-topic:${node.id}:${progressItem.id}`,
      progressItem.sameTopicEvents,
      fallbackAt,
      { node, progress: progressItem }
    );

    return items.sort((a, b) => compareSpineItems(a, b, sortAsc));
  }

  function findSpineItemByKey(items, key) {
    return items.find((item) => item.key === key) || null;
  }

  CS.compareSpineItems = compareSpineItems;
  CS.hasDrillAxisChildren = hasDrillAxisChildren;
  CS.makeDrillAxisNode = makeDrillAxisNode;
  CS.buildNodeSpineItems = buildNodeSpineItems;
  CS.buildProgressSpineItems = buildProgressSpineItems;
  CS.findSpineItemByKey = findSpineItemByKey;
})(window.ChronoSpine);

window.ChronoSpine = window.ChronoSpine || {};

(function (CS) {
  const KIND_ORDER = { source: 0, sameTopic: 1, progress: 2, latestProgress: 3 };

  function instantMs(value) {
    if (!value) return 0;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? 0 : d.getTime();
  }

  function compareSpineItems(a, b) {
    const ta = instantMs(a.occurredAt);
    const tb = instantMs(b.occurredAt);
    if (ta !== tb) return ta - tb;
    return (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9);
  }

  function formatPublisherLabel(ref) {
    if (ref.publisher && ref.label) {
      return `${ref.publisher}：${ref.label}`;
    }
    return ref.publisher || ref.label || "来源";
  }

  function pushSourceItem(items, keyPrefix, ref, fallbackAt, scope) {
    const normalized = CS.normalizeSourceRef(ref);
    if (!normalized) return;
    items.push({
      key: keyPrefix,
      kind: "source",
      occurredAt: CS.resolveSourceAt(normalized, fallbackAt),
      approximate: CS.isApproximateSourceTime(ref),
      kindLabel: "事件源",
      title: formatPublisherLabel(normalized),
      summary: normalized.url ? "官方来源" : "官方来源（无链接）",
      drillable: false,
      payload: { scope, ref: normalized, ...scope },
    });
  }

  function pushSameTopicItems(items, keyPrefix, list, fallbackAt, scope) {
    (list || []).forEach((raw, i) => {
      const ref = CS.normalizeSourceRef(raw);
      if (!ref) return;
      items.push({
        key: `${keyPrefix}:${i}`,
        kind: "sameTopic",
        occurredAt: CS.resolveSourceAt(ref, fallbackAt),
        approximate: CS.isApproximateSourceTime(raw),
        kindLabel: "同题事件",
        title: formatPublisherLabel(ref),
        summary: ref.publisher || "第三方报道",
        drillable: false,
        payload: { scope, ref, ...scope },
      });
    });
  }

  function buildNodeSpineItems(node) {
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
      items.push({
        key: `progress:${node.id}:${progress.id}`,
        kind: isLatest ? "latestProgress" : "progress",
        occurredAt: progress.occurredAt,
        approximate: false,
        kindLabel: isLatest ? "最新进展" : "事件进展",
        title: progress.title,
        summary: progress.summary || "",
        drillable: true,
        payload: { node, progress },
      });
    });

    return items.sort(compareSpineItems);
  }

  function buildProgressSpineItems(node, progressItem) {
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

    return items.sort(compareSpineItems);
  }

  function findSpineItemByKey(items, key) {
    return items.find((item) => item.key === key) || null;
  }

  CS.compareSpineItems = compareSpineItems;
  CS.buildNodeSpineItems = buildNodeSpineItems;
  CS.buildProgressSpineItems = buildProgressSpineItems;
  CS.findSpineItemByKey = findSpineItemByKey;
})(window.ChronoSpine);

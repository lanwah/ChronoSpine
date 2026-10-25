window.ChronoSpine = window.ChronoSpine || {};

(function (CS) {
  function parseNodeInstant(node) {
    if (node.occurredAt) {
      const d = new Date(node.occurredAt);
      if (!Number.isNaN(d.getTime())) return d;
    }
    if (node.occurredOn) {
      const d = new Date(`${node.occurredOn}T12:00:00`);
      if (!Number.isNaN(d.getTime())) return d;
    }
    return new Date(0);
  }

  function formatNodeDateTime(node) {
    const d = parseNodeInstant(node);
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    const h = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${y}-${mo}-${da} ${h}:${mi}`;
  }

  function formatInstant(isoOrDate) {
    const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    const h = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${y}-${mo}-${da} ${h}:${mi}`;
  }

  function toDatetimeLocalValue(node) {
    const d = parseNodeInstant(node);
    const y = d.getFullYear();
    const mo = String(d.getMonth() + 1).padStart(2, "0");
    const da = String(d.getDate()).padStart(2, "0");
    const h = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    return `${y}-${mo}-${da}T${h}:${mi}`;
  }

  function normalizeNodeFields(node) {
    const n = { ...node };
    if (!n.occurredAt && n.occurredOn) {
      n.occurredAt = `${n.occurredOn}T12:00`;
    }
    if (n.occurredAt && !n.occurredOn) {
      n.occurredOn = n.occurredAt.slice(0, 10);
    }
    if (n.sourceUrl && !n.eventSource) {
      n.eventSource = CS.normalizeSourceRef
        ? CS.normalizeSourceRef({ label: "来源链接", url: n.sourceUrl })
        : { label: "来源链接", url: n.sourceUrl };
    } else if (CS.normalizeSourceRef) {
      n.eventSource = CS.normalizeSourceRef(n.eventSource);
    }
    if (CS.normalizeSameTopicEvents) {
      const raw = n.sameTopicEvents;
      n.sameTopicEvents = Array.isArray(raw)
        ? CS.normalizeSameTopicEvents(raw)
        : [];
    } else {
      n.sameTopicEvents = n.sameTopicEvents || [];
    }
    delete n.relatedEventIds;
    if (CS.normalizeProgressList) {
      n.progress = CS.normalizeProgressList(n.progress);
    } else {
      n.progress = n.progress || [];
    }
    return n;
  }

  CS.parseNodeInstant = parseNodeInstant;
  CS.formatNodeDateTime = formatNodeDateTime;
  CS.formatInstant = formatInstant;
  CS.toDatetimeLocalValue = toDatetimeLocalValue;
  CS.normalizeNodeFields = normalizeNodeFields;
})(window.ChronoSpine);

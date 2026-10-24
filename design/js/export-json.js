/**
 * 将当前时间轴数据导出为 JSON 文件（浏览器端下载）。
 * @param {object} payload - { timeline, phases, nodes }
 * @param {string} [fileName]
 */
window.ChronoSpine = window.ChronoSpine || {};

function downloadTimelineJson(payload, fileName) {
  const name =
    fileName ||
    `chronospine-${payload.timeline?.id || "export"}-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

window.ChronoSpine.downloadTimelineJson = downloadTimelineJson;

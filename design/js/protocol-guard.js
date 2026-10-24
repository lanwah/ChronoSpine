/** 可选：file:// 下仅提示，不再阻断（脚本已改为非 module，支持直接打开 HTML） */
(function () {
  if (location.protocol !== "file:") return;
  console.info(
    "[ChronoSpine] 当前为 file:// 预览。若脚本未更新，请用 design/scripts/preview.ps1 或硬刷新 (Ctrl+F5)。"
  );
})();

/* 鏡頭：跟著玩家，不超出地圖邊界；地圖比畫面小時置中。單位是像素。
   viewW / viewH 會在視窗改變大小時由 view.js 更新。 */
export function createCamera(viewW, viewH) {
  const cam = {
    x: 0, y: 0, viewW, viewH,
    /* pad：地圖外多畫了幾像素的景（樹林），鏡頭可以看到那裡 */
    follow(px, py, mapW, mapH, pad = 0) {
      const vw = cam.viewW, vh = cam.viewH;
      cam.x = mapW + pad * 2 <= vw ? (mapW - vw) / 2 : Math.max(-pad, Math.min(mapW + pad - vw, px - vw / 2));
      cam.y = mapH + pad * 2 <= vh ? (mapH - vh) / 2 : Math.max(-pad, Math.min(mapH + pad - vh, py - vh / 2));
      cam.x = Math.round(cam.x) + 0; cam.y = Math.round(cam.y) + 0;   // + 0：把 -0 變成 0
    },
  };
  return cam;
}

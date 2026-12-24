/* ============================================================
   素材出處：選單的「素材來源」和換裝頁都讀這份。
   用了新素材要在這裡加一筆，並補進 assets/CREDITS.md（完整名單）
============================================================ */
export const credits = [
  { id: 'lpc', name: 'LPC Revised', url: 'https://github.com/ElizaWy/LPC', by: 'Eliza Wyatt (DeathsDarling)、Lanea Zimmerman (Sharm)、Hyptosis、BlueCarrot16、Demetrius 等', license: 'OGA-BY 3.0', licenseUrl: 'https://static.opengameart.org/OGA-BY-3.0.txt',
    used: '地面、水岸、樹木花草、岩石、房子、家具、料理與海鮮', changed: '裁切、拼接、改色' },
  { id: 'superpowers', name: 'Superpowers Asset Packs', url: 'https://github.com/sparklinlabs/superpowers-asset-packs', by: 'Pixel-boy（Sparklin Labs）', license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    used: '現成角色、店長與荷官、撲克牌花色、骰子、酒瓶、天空', changed: '放大、補畫腿和鞋子、改色' },
  { id: 'cubic11', name: 'Cubic 11 俐方體', url: 'assets/fonts/OFL.txt', by: 'ACh-K', license: 'SIL OFL 1.1', licenseUrl: 'assets/fonts/OFL.txt', used: '全站字型', changed: '' },
];
export const creditOf = (id) => credits.find((c) => c.id === id);

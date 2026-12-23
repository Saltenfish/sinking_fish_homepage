/* ============================================================
   換裝系統的選項。畫法在 systems/avatarArt.js（每個 id 對應一種畫法）。
   ・id 上線後不要改名（存檔靠它記住）
   ・顏色可以自由加；玩家也能用調色盤選任意顏色
============================================================ */
export const avatarParts = {
  bangs: { name: '瀏海', options: [{ id: 'blunt', name: '齊瀏海' }, { id: 'side', name: '旁分' }, { id: 'middle', name: '中分' }, { id: 'spiky', name: '刺刺' }, { id: 'slick', name: '露額頭' }, { id: 'cover', name: '遮一眼' }] },
  length: { name: '長度', options: [{ id: 'short', name: '短髮' }, { id: 'ear', name: '耳下' }, { id: 'shoulder', name: '及肩' }, { id: 'waist', name: '及腰' }, { id: 'knee', name: '超長' }] },
  tie: { name: '綁法', options: [{ id: 'down', name: '放下來' }, { id: 'pony', name: '馬尾' }, { id: 'twin', name: '雙馬尾' }, { id: 'bun', name: '丸子頭' }, { id: 'buns', name: '雙丸子' }] },
  top: { name: '上衣', options: [{ id: 'tee', name: '短袖' }, { id: 'hoodie', name: '連帽衣' }, { id: 'sailor', name: '水手服' }, { id: 'overall', name: '吊帶' }, { id: 'dress', name: '洋裝' }, { id: 'robe', name: '長袍' }] },
  bottom: { name: '下身', options: [{ id: 'pants', name: '長褲' }, { id: 'shorts', name: '短褲' }, { id: 'skirt', name: '裙子' }] },
  extra: { name: '配件', options: [{ id: 'none', name: '不戴' }, { id: 'cat', name: '貓耳' }, { id: 'bow', name: '蝴蝶結' }, { id: 'flower', name: '小花' }, { id: 'glasses', name: '眼鏡' }, { id: 'straw', name: '草帽' }, { id: 'duck', name: '頭上小鴨' }] },
};

export const avatarColors = {
  skin: { name: '膚色', swatches: ['#ffe0c4', '#f8c8a0', '#e8a878', '#c98456', '#9a5c3c', '#6e402c'] },
  hair: { name: '髮色', swatches: ['#3b2a36', '#6b4030', '#a8623a', '#e2a84a', '#f4dc9a', '#d9483f', '#f28aa8', '#a57be0', '#5a7fe0', '#48b8b0', '#7cc06a', '#e8e4f0'] },
  eyes: { name: '眼睛', swatches: ['#2a1722', '#5a3220', '#2f5fb0', '#2f8a5a', '#7a3fb0', '#b03040'] },
  top: { name: '上衣顏色', swatches: ['#f6efe0', '#4a4458', '#d9483f', '#f0a03c', '#f4d35e', '#6fae52', '#3fa39a', '#4f86d6', '#8a63c9', '#f09ab8'] },
  bottom: { name: '下身顏色', swatches: ['#4a4a78', '#3a3542', '#7a4e36', '#b04038', '#d8a048', '#55804a', '#3f7f96', '#7a5ab0', '#e39ab4', '#efe6d4'] },
  extra: { name: '配件顏色', swatches: ['#d9483f', '#f28aa8', '#f4d35e', '#5a7fe0', '#48b8b0', '#a57be0', '#3b2a36', '#f6efe0'] },
};

export const defaultLook = Object.freeze({ bangs: 'side', length: 'shoulder', tie: 'down', top: 'hoodie', bottom: 'pants', extra: 'none',
  skinColor: '#ffe0c4', hairColor: '#6b4030', eyesColor: '#2a1722', topColor: '#4f86d6', bottomColor: '#4a4a78', extraColor: '#d9483f' });

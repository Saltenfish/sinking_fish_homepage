/* ============================================================
   永久升級（在商店的「升級」分頁購買，買了就一直有效）
   prices：每一級的價格，陣列長度就是最高等級
   目前程式認得的升級：
     farm_plots  擴建農地：每一級多 step 塊田（農田最多 CONFIG.FARM_MAX_PLOTS 塊）
     sprinkler   自動灑水器：田永遠是濕的，不用再澆水
============================================================ */
export const upgrades = [
  { id: 'farm_plots', icon: 'item.crop_turnip', name: '擴建農地', desc: '每次多開墾 3 塊田。', prices: [150, 300, 600, 1200], step: 3 },
  { id: 'sprinkler', icon: 'item.growth_tonic', name: '自動灑水器', desc: '裝好之後，所有的田永遠保持濕潤，不用再澆水。', prices: [500] },
];

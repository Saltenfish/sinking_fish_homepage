/* 營地大鍋的食譜。
   欄位：id、dish（做出來的料理，items.js 裡 cat 是 dish）、cost（材料 {物品id: 數量}；寫 any_fish 代表「任一種魚」，會先用最便宜的）
   料理的賣價要比材料的賣價總和高，開機檢查會擋下賠本的食譜 */
export const recipes = [
  { id: 'r_fish', dish: 'dish_fish', cost: { any_fish: 1 } },
  { id: 'r_soup', dish: 'dish_soup', cost: { mush_brown: 2, crop_turnip: 1 } },
  { id: 'r_salad', dish: 'dish_salad', cost: { crop_turnip: 3, mush_gold: 1 } },
  { id: 'r_rice', dish: 'dish_rice', cost: { mush_morel: 1, mush_gold: 1, crop_turnip: 1 } },
  { id: 'r_sea', dish: 'dish_sea', cost: { fish_lobster: 1, fish_squid: 1, shell_scallop: 1 } },
  { id: 'r_pie', dish: 'dish_pie', cost: { crop_star: 1, crop_turnip: 2 } },
];

/* 每日委託：每天從這張表挑三張貼在委託板上（同一天每個人看到的都一樣，午夜換新）。
   欄位：id、who（委託人）、item（要什麼）、n（[最少, 最多] 個）、text（說什麼，{n} 會換成數量）
   報酬自動算：賣價 × 數量 × REWARD_RATE + REWARD_BASE */
export const REWARD_RATE = 1.7, REWARD_BASE = 12, PER_DAY = 3;
export const ALL_DONE_REWARD = { growth_tonic: 1 };        // 一天三張都完成的額外謝禮
export const requests = [
  { id: 'q_turnip', who: '商店老闆', item: 'crop_turnip', n: [2, 4], text: '晚餐想煮湯，幫我收 {n} 顆蕪菁好嗎？' },
  { id: 'q_small', who: '橘貓', item: 'fish_small', n: [2, 3], text: '喵。（牠在紙上畫了 {n} 條魚。）' },
  { id: 'q_koi', who: '池邊的老人', item: 'fish_koi', n: [1, 2], text: '想看看 {n} 條花鯉，牠們白天比較好釣。' },
  { id: 'q_leafp', who: '做書籤的人', item: 'leaf_pink', n: [2, 4], text: '許願樹的櫻粉落葉，{n} 片就好。' },
  { id: 'q_leaft', who: '做書籤的人', item: 'leaf_teal', n: [2, 4], text: '這次想用青綠色的，{n} 片。' },
  { id: 'q_shell', who: '海邊的小孩', item: 'shell_scallop', n: [2, 3], text: '我想排一個愛心，還差 {n} 個扇貝！' },
  { id: 'q_star', who: '海邊的小孩', item: 'shell_star', n: [1, 2], text: '有沒有看到海星？我要 {n} 個。' },
  { id: 'q_mushb', who: '營地的廚師', item: 'mush_brown', n: [2, 4], text: '褐菇用完了，樹林裡找得到，{n} 朵。' },
  { id: 'q_mushg', who: '營地的廚師', item: 'mush_gold', n: [2, 3], text: '金菇 {n} 朵，拜託了。' },
  { id: 'q_coin', who: '賭場的荷官', item: 'coin_old', n: [1, 2], text: '我收藏古幣。{n} 枚，不問來源。' },
  { id: 'q_grill', who: '肚子餓的旅人', item: 'dish_fish', n: [1, 2], text: '聞到營地的香味……可以分我 {n} 份烤魚嗎？' },
  { id: 'q_soup', who: '感冒的人', item: 'dish_soup', n: [1, 1], text: '好想喝一碗熱熱的蘑菇湯。' },
  { id: 'q_tai', who: '商店老闆', item: 'fish_tai', n: [1, 2], text: '客人指名要海裡的藍鯛，{n} 條。' },
  { id: 'q_fly', who: '怕黑的人', item: 'bug_firefly', n: [1, 2], text: '晚上走路好暗，想要 {n} 隻螢火蟲陪我。' },
];

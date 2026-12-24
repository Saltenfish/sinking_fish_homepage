/* ============================================================
   物品資料
   欄位：id、name、cat（seed 種子 / crop 作物 / forage 採集 / fish 漁獲 / bug 昆蟲 / treasure 寶物 / dish 料理 / misc 其他）、desc
        sell（可省略）：在商店賣掉一個可以拿到多少金幣；沒寫就是不能賣
============================================================ */
export const items = [
  { id: 'feed', name: '魚飼料', cat: 'misc', desc: '聞起來不怎麼樣。也許哪裡的水邊有誰會喜歡。' },

  { id: 'fertilizer', name: '肥料', cat: 'misc', desc: '對成長中的作物用，直接長大一截。每株限用一次。' },
  { id: 'growth_tonic', name: '生長藥水', cat: 'misc', desc: '對成長中的作物用，直接長大一半。可以重複使用。' },
  { id: 'bait', name: '魚餌', cat: 'misc', desc: '釣魚時自動使用，魚會比較快上鉤。' },

  { id: 'seed_turnip', name: '蕪菁種子', cat: 'seed', desc: '長得快，適合新手。' },
  { id: 'seed_star', name: '星星果種子', cat: 'seed', desc: '稀有，要等比較久。' },
  { id: 'crop_turnip', name: '蕪菁', cat: 'crop', desc: '圓滾滾。', sell: 12 },
  { id: 'crop_star', name: '星星果', cat: 'crop', desc: '晚上會微微發光。', sell: 150 },

  { id: 'fish_small', name: '小溪魚', cat: 'fish', desc: '溪裡最常見的魚。', sell: 8 },
  { id: 'fish_koi', name: '花鯉', cat: 'fish', desc: '白天比較活躍。', sell: 25 },
  { id: 'fish_odd', name: '顏色不太對的魚', cat: 'fish', desc: '牠用一種「你認真？」的眼神看你。夜裡才釣得到。', sell: 60 },

  // 海裡的（棧橋）
  { id: 'fish_tai', name: '藍鯛', cat: 'fish', desc: '海裡最常見的魚，鰭很漂亮。', sell: 14 },
  { id: 'fish_squid', name: '花枝', cat: 'fish', desc: '拉上來的時候噴了你一臉墨。', sell: 22 },
  { id: 'fish_lobster', name: '龍蝦', cat: 'fish', desc: '牠夾住了釣線，不是釣線勾住牠。', sell: 40 },
  { id: 'fish_sword', name: '旗魚', cat: 'fish', desc: '力氣很大，白天偶爾會靠近岸邊。', sell: 95 },
  { id: 'fish_jelly', name: '月光水母', cat: 'fish', desc: '只在晚上浮上來，自己會發光。', sell: 70 },

  { id: 'mush_brown', name: '褐菇', cat: 'forage', desc: '蘑菇林裡到處都有，煮湯很香。', sell: 6 },
  { id: 'mush_gold', name: '金菇', cat: 'forage', desc: '小小一叢，圓圓的。', sell: 10 },
  { id: 'mush_morel', name: '羊肚菇', cat: 'forage', desc: '少見的好東西，廚師看到會眼睛一亮。', sell: 28 },

  { id: 'dish_fish', name: '烤魚', cat: 'dish', desc: '外面焦焦的，裡面很嫩。吃了走路變快。', sell: 24 },
  { id: 'dish_soup', name: '蘑菇湯', cat: 'dish', desc: '冷的時候喝最好。吃了走路變快。', sell: 40 },
  { id: 'dish_salad', name: '田園沙拉', cat: 'dish', desc: '自己種的特別甜。吃了走路變快。', sell: 72 },
  { id: 'dish_rice', name: '羊肚菇飯', cat: 'dish', desc: '掀開鍋蓋的時候，貓也來了。吃了走路變快。', sell: 85 },
  { id: 'dish_sea', name: '海鮮鍋', cat: 'dish', desc: '整個海灘都聞得到。吃了走路變快。', sell: 130 },
  { id: 'dish_pie', name: '星星果派', cat: 'dish', desc: '切開的時候會發光。吃了走路變快。', sell: 260 },

  { id: 'bug_firefly', name: '螢火蟲', cat: 'bug', desc: '黃昏之後才出現。要慢慢靠近。', sell: 15 },
  { id: 'bug_glow', name: '發光甲蟲', cat: 'bug', desc: '深夜才看得到，很稀有。', sell: 45 },

  { id: 'leaf_pink', name: '櫻粉落葉', cat: 'treasure', desc: '許願樹的葉子。', sell: 3 },
  { id: 'leaf_purple', name: '紫藤落葉', cat: 'treasure', desc: '許願樹的葉子。', sell: 3 },
  { id: 'leaf_teal', name: '青綠落葉', cat: 'treasure', desc: '許願樹的葉子。', sell: 3 },
  { id: 'leaf_gold', name: '金黃落葉', cat: 'treasure', desc: '許願樹的葉子，比較少見。', sell: 12 },
  { id: 'coin_old', name: '古幣', cat: 'treasure', desc: '看不懂上面的字。', sell: 30 },
  { id: 'shell', name: '貝殼', cat: 'treasure', desc: '為什麼溪邊會有貝殼？', sell: 10 },
  { id: 'shell_scallop', name: '扇貝', cat: 'treasure', desc: '沙灘上撿的，還有一點海的味道。', sell: 9 },
  { id: 'shell_star', name: '海星', cat: 'treasure', desc: '曬乾的海星，五個角都很完整。', sell: 16 },
  { id: 'shell_pearl', name: '珍珠', cat: 'treasure', desc: '打開貝殼才發現的，很少見。', sell: 80 },
];

/* 掉落表：weight 越大越常出現；item: null 代表落空；phases 限定時段（dawn 清晨 / day 白天 / dusk 黃昏 / night 夜晚），不填就是全天 */

/* 釣魚（每一列需要 id） */
export const fish = [
  { id: 'f_small', item: 'fish_small', weight: 60 },
  { id: 'f_koi', item: 'fish_koi', weight: 25, phases: ['day', 'dusk'] },
  { id: 'f_odd', item: 'fish_odd', weight: 6, phases: ['night', 'dawn'] },
  { id: 'f_coin', item: 'coin_old', weight: 5 },
];

export const loot = {
  /* 搖許願樹 */
  tree: [
    { item: 'leaf_pink', weight: 30 },
    { item: 'leaf_purple', weight: 30 },
    { item: 'leaf_teal', weight: 30 },
    { item: 'leaf_gold', weight: 8 },
    { item: 'feed', weight: 25 },
  ],
  /* 草叢 */
  bush: [
    { item: null, weight: 50 },
    { item: 'seed_turnip', weight: 35 },
    { item: 'seed_star', weight: 5 },
    { item: 'feed', weight: 10 },
  ],
  /* 捕蟲（黃昏與夜晚才有蟲） */
  bugs: [
    { item: 'bug_firefly', weight: 80, phases: ['dusk', 'night'] },
    { item: 'bug_glow', weight: 20, phases: ['night'] },
  ],
  /* 挖掘點 */
  dig: [
    { item: 'coin_old', weight: 30 },
    { item: 'shell', weight: 30 },
    { item: 'seed_star', weight: 15 },
    { item: 'seed_turnip', weight: 25 },
  ],
  /* 海釣（棧橋） */
  sea: [
    { item: 'fish_tai', weight: 48 },
    { item: 'fish_squid', weight: 22 },
    { item: 'fish_lobster', weight: 12 },
    { item: 'fish_sword', weight: 5, phases: ['dawn', 'day'] },
    { item: 'fish_jelly', weight: 14, phases: ['dusk', 'night'] },
    { item: 'shell_pearl', weight: 2 },
  ],
  /* 蘑菇林 */
  mushroom: [
    { item: 'mush_brown', weight: 60 },
    { item: 'mush_gold', weight: 30 },
    { item: 'mush_morel', weight: 10 },
  ],
  /* 沙灘 */
  beach: [
    { item: 'shell_scallop', weight: 50 },
    { item: 'shell_star', weight: 25 },
    { item: 'shell', weight: 20 },
    { item: 'shell_pearl', weight: 5 },
  ],
  /* 餵過貓、鴨子之後的回禮（每天一次） */
  cat: [
    { item: 'fish_small', weight: 30 },
    { item: 'coin_old', weight: 25 },
    { item: 'seed_star', weight: 10 },
    { item: 'mush_morel', weight: 15 },
    { item: 'leaf_gold', weight: 20 },
  ],
  duck: [
    { item: 'bait', weight: 40 },
    { item: 'shell_scallop', weight: 35 },
    { item: 'shell_pearl', weight: 10 },
    { item: 'seed_turnip', weight: 15 },
  ],
};

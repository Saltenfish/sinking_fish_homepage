/* 角色外觀：記在 save.data.settings.skin。資料被刪或存檔不合法時回到第一個 */
export function createSkins({ save, bus, skins }) {
  const list = skins.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string');
  const api = {
    list: () => list.slice(),
    current() { const cur = save.data.settings.skin; return list.some((s) => s.id === cur) ? cur : list[0]?.id ?? 'default'; },
    set(id) {
      if (!list.some((s) => s.id === id)) return false;
      save.data.settings.skin = id;
      save.commit();
      bus.emit('skin:changed', { id });
      return true;
    },
  };
  return api;
}

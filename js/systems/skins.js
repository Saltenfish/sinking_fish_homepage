/* 角色外觀：現成角色記在 save.data.settings.skin；自己搭配的記在 settings.look，這時 skin 是 'custom'。
   資料被刪或存檔不合法時回到第一個 */
import { normalizeLook } from './avatarArt.js';

export const CUSTOM = 'custom';
export function createSkins({ save, bus, skins }) {
  const list = skins.filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string');
  const api = {
    list: () => list.slice(),
    current() { const cur = save.data.settings.skin; return cur === CUSTOM || list.some((s) => s.id === cur) ? cur : list[0]?.id ?? 'default'; },
    set(id) {
      if (!list.some((s) => s.id === id)) return false;
      save.data.settings.skin = id;
      save.commit();
      bus.emit('skin:changed', { id });
      return true;
    },
    look: () => normalizeLook(save.data.settings.look),
    /* 改一部分的搭配，並且換成自訂角色 */
    wear(part) {
      save.data.settings.look = normalizeLook({ ...api.look(), ...part });
      save.data.settings.skin = CUSTOM;
      save.commit();
      bus.emit('skin:changed', { id: CUSTOM });
      return api.look();
    },
  };
  return api;
}

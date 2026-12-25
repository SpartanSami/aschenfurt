// Tresore (freiwillig): In fünf Abschnitten steht je einer, der Code versteckt sich in der Nähe.
// placeSafe setzt Schrank und Tastenfeld, safeEntry liefert den Ablauf beim Benutzen.
export function placeSafe(L, id, x, z, rot = 0) {
  L.prop('safe', x, z, { rot, id });
  L.interact(id, x + Math.sin(rot) * 0.3, z + Math.cos(rot) * 0.3, { prompt: 'Tresor', y: L.grid.heightAt(x, z) + 0.45, radius: 1.35, repeat: true, enabled: (g) => !g.state.flags['safe:' + id] });
}
// Inhalt direkt einstecken: { ammo, bandage, medkit, pills, scalpel }
export function loot(c, o) {
  const g = c.g, got = [];
  if (o.ammo) { const n = Math.max(2, Math.round(o.ammo * (g.difficulty.ammoMul || 1))); g.weapon.addAmmo(n); got.push(n + ' Patronen'); g.hud.showAmmo(); }
  for (const [k, name] of [['bandage', 'Verband'], ['medkit', 'Verbandskasten'], ['pills', 'Schmerzmittel'], ['scalpel', 'Skalpell']]) { let n = o[k] || 0, m = 0; while (n-- > 0 && g.inventory.canAdd(k)) { g.inventory.add(k); m++; } if (m) got.push((m > 1 ? m + '× ' : '') + name); }
  c.sound('pickup', null, { vol: 0.7 }); g.hud.pickup(got.join(' · ') || 'Nichts Brauchbares');
}
export function safeEntry(id, o) {
  return {
    id: 's_' + id, when: 'interact:' + id, once: false, do: async (c, obj) => {
      const ok = await c.keypad({ title: o.title || 'Tresor', code: o.code, safe: id, note: c.get(o.known) ? o.note : o.ask, hint: o.hint });
      if (!ok) return;
      c.flag('safe:' + id);
      const p = obj.pos; c.sound('safe_open', [p.x, p.y, p.z], { vol: 0.9 });
      await c.wait(1.1);
      loot(c, o.loot);
      if (o.then) await o.then(c);
    },
  };
}

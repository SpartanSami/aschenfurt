// Dokumentenansicht (Patientenakten, E-Mails, Laborberichte, Notizen). Pausiert das Spiel beim Lesen.
import { DOCS } from '../data/story/documents.js';

export class DocViewer {
  constructor(game, root) {
    this.game = game;
    this.el = document.createElement('div');
    this.el.className = 'doc-view';
    root.appendChild(this.el);
    this.openId = null;
    this.resolve = null;
    // Schließen: Knopf oben rechts, Zeile unten oder Tipp neben das Blatt
    this.el.addEventListener('click', (e) => { if (e.target.closest('.doc-close, .doc-x') || e.target === this.el) this.close(); });
  }
  open(id, o = {}) {
    const d = DOCS[id];
    if (!d) { console.warn('Dokument fehlt', id); return Promise.resolve(); }
    this.openId = id;
    this.game.phone.addDoc(id);
    if ((this.game.phone.data.docs || []).length >= 15) this.game.ach.unlock('akten');
    if (!this.game.state.flags['read:' + id]) { this.game.state.flags['read:' + id] = true; if (!o.fromPhone) this.game.hud.toast('Dokument im Telefon gespeichert'); }
    const fmt = (t) => t.replace(/\n/g, '<br>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/~~(.+?)~~/g, '<s>$1</s>').replace(/\[\[(.+?)\]\]/g, '<span class="redact">$1</span>');
    const body = d.body.split('\n\n').map((p) => {
      if (p.startsWith('> ')) return `<blockquote>${fmt(p.slice(2))}</blockquote>`;
      // „# Überschrift“ gilt nur für die erste Zeile, der Rest des Absatzes ist normaler Text
      if (p.startsWith('# ')) { const [t, ...rest] = p.slice(2).split('\n'); return `<h4>${fmt(t)}</h4>${rest.length ? `<p>${fmt(rest.join('\n'))}</p>` : ''}`; }
      return `<p>${fmt(p)}</p>`;
    }).join('');
    this.el.innerHTML = `<div class="paper ${d.kind || 'file'}"><button class="doc-x" aria-label="Schließen">✕</button><div class="doc-head"><small>${d.where || ''}</small><h2>${d.title}</h2></div><div class="doc-body">${body}</div><div class="doc-close">${this.game.input.touchMode ? 'Schließen' : this.game.input.key('interact') + ' Schließen'}</div></div>`;
    this.el.classList.add('show');
    this.game.audio.play('paper', { vol: 0.6 });
    this.game.setModal('doc');
    if (this.game.state.flags['read:' + id] === true) this.game.story.onEvent('read:' + id);
    return new Promise((res) => { this.resolve = res; });
  }
  isOpen() { return !!this.openId; }
  close() {
    if (!this.openId) return;
    const id = this.openId;
    this.openId = null;
    this.el.classList.remove('show');
    this.game.audio.play('paper', { vol: 0.4, rate: 1.2 });
    this.game.setModal(null);
    this.game.story.onEvent('closed:' + id);
    if (this.resolve) { const r = this.resolve; this.resolve = null; r(); }
  }
  update(input, dt = 1 / 60) {
    if (!this.openId) return;
    if (input.pressed('interact') || input.rawPressed('Escape') || input.pressed('phone') || input.rawPressed('Mouse0') || input.rawPressed('Mouse2') || input.padPressed('crouch') || input.padPressed('pause')) {
      for (const a of ['interact', 'phone', 'crouch', 'pause', 'fire', 'aim']) input.consume(a);
      this.close(); return;
    }
    const b = this.el.querySelector('.doc-body');
    if (b) {
      const v = (input.down('back') ? 1 : 0) - (input.down('forward') ? 1 : 0) + input.rs.y * 1.4;
      if (v) b.scrollTop += v * 620 * dt; if (input.wheel) b.scrollTop += input.wheel * 60;
    }
  }
}

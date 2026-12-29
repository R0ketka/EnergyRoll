/* EnergyRoll — свой фон окна победителя для отдельных участников */
'use strict';
(function () {
  const BACKGROUNDS = { b0thot1: 'b0thot1.jpg' };
  const box = document.getElementById('modal-content'), name = document.getElementById('winner-name');
  if (!box || !name) return;

  const css = document.createElement('style');
  css.textContent = `
#modal-content.vip-bg { background-color: #000; background-position: center; background-size: contain; background-repeat: no-repeat; }
/* кнопки и поля поверх картинки — непрозрачные и яркие */
#modal-content.vip-bg button, #modal-content.vip-bg a.winner-check-btn { background: #10261c !important; color: #fff !important; border: 2px solid #4dffa0 !important; opacity: 1; box-shadow: 0 2px 10px rgba(0,0,0,.8); }
#modal-content.vip-bg button:hover:not(:disabled), #modal-content.vip-bg a.winner-check-btn:hover { background: #1c4a34 !important; }
#modal-content.vip-bg .site-buttons button.site-btn.active:not(:disabled) { background: #4dffa0 !important; color: #04150c !important; }
#modal-content.vip-bg button:disabled { opacity: .75; border-color: #7a8a82 !important; color: #c5d0ca !important; filter: none; }
#modal-content.vip-bg #reroll-btn, #modal-content.vip-bg .modal-actions .btn-primary { background: #e63858 !important; border-color: #fff !important; }
#modal-content.vip-bg input { background: rgba(0,0,0,.9) !important; color: #fff !important; border: 2px solid #4dffa0 !important; }
#modal-content.vip-bg input::placeholder { color: #c5d0ca; }
#modal-content.vip-bg .modal-site-label, #modal-content.vip-bg .modal-payout-label, #modal-content.vip-bg .modal-payout-currency, #modal-content.vip-bg h2, #modal-content.vip-bg h3 { color: #fff; text-shadow: 0 0 4px #000, 0 1px 3px #000; }`;
  document.head.appendChild(css);

  function update() {
    const login = String(state.currentWinner || '').toLowerCase();
    const file = !box.classList.contains('spinning') && BACKGROUNDS[login];
    box.classList.toggle('vip-bg', !!file);
    // затемнение поверх картинки, чтобы текст оставался читаемым
    box.style.backgroundImage = file ? `linear-gradient(rgba(0,0,0,.5), rgba(0,0,0,.5)), url("${file}")` : '';
  }
  new MutationObserver(update).observe(name, { childList: true, characterData: true, subtree: true });
  new MutationObserver(() => { if (box.classList.contains('spinning') === box.classList.contains('vip-bg')) update(); })
    .observe(box, { attributes: true, attributeFilter: ['class'] });
})();
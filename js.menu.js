(function () {
  const user = Store.get('gitm_user');
  if (!user) { window.location.href = 'index.html'; return; }

  document.getElementById('opName').textContent = user;

  document.getElementById('logoutBtn').addEventListener('click', () => {
    Store.remove('gitm_user');
    window.location.href = 'index.html';
  });

  const modal = document.getElementById('modal');
  const mTitle = document.getElementById('modalTitle');
  const mBody = document.getElementById('modalBody');

  function openModal(title, html) {
    mTitle.textContent = title;
    mBody.innerHTML = html;
    modal.classList.remove('hidden');
  }
  function closeModal() { modal.classList.add('hidden'); }
  document.getElementById('modalClose').addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  document.querySelectorAll('.menu-card').forEach(card => {
    card.addEventListener('click', () => {
      const action = card.dataset.action;
      if (action === 'play') {
        window.location.href = 'game.html';
      } else if (action === 'howto') {
        openModal('Field Manual', `
          <h4>🎯 Objective</h4>
          <p>Reach the <b>EXIT</b> without being spotted by guards while possessing a physical device.</p>
          <h4>👻 Ghost Mode</h4>
          <p>You are a disembodied AI. Move freely with the mouse. Click any IoT device to possess it.</p>
          <h4>🔌 Devices</h4>
          <ul>
            <li><b>Coffee Maker</b> — Overheats, triggers nearby sprinkler.</li>
            <li><b>Sprinkler</b> — Creates a water zone that distracts guards.</li>
            <li><b>Robotic Vacuum</b> — Ride it to move physically (you can be seen!).</li>
            <li><b>Fridge</b> — Opens loudly, lures guards to investigate.</li>
            <li><b>PA System</b> — Broadcasts announcement, sends all guards to one spot.</li>
            <li><b>Door</b> — Unlocks for a short window.</li>
          </ul>
          <h4>⚡ Energy</h4>
          <p>Possessing and activating devices costs energy. It regenerates slowly in ghost mode.</p>
          <h4>⚠ Detection</h4>
          <p>Guards cannot see you in ghost form. But if you ride the vacuum, you become physical — stay out of their vision cones!</p>
          <h4>🎮 Controls</h4>
          <ul>
            <li><b>Mouse</b> — Move ghost</li>
            <li><b>Click</b> — Possess device</li>
            <li><b>E</b> — Activate device ability</li>
            <li><b>Space</b> — Release possession</li>
            <li><b>R</b> — Restart level</li>
          </ul>
        `);
      } else if (action === 'stats') {
        const s = Store.get('gitm_stats', { runs: 0, escapes: 0, bestChaos: 0 });
        openModal('Operator Stats', `
          <p><b>Runs:</b> ${s.runs}</p>
          <p><b>Successful Escapes:</b> ${s.escapes}</p>
          <p><b>Best Chaos Score:</b> ${s.bestChaos}</p>
          <p style="margin-top:16px;color:#7a8aa3;font-size:12px;">Stats update after each run.</p>
        `);
      } else if (action === 'credits') {
        openModal('Credits', `
          <p><b>Ghost in the Machine</b></p>
          <p>A stealth sandbox puzzle prototype.</p>
          <p style="margin-top:12px;">Engine: Vanilla HTML5 Canvas</p>
          <p>Vibe: <i>Hello Neighbor × Deus Ex × Untitled Goose Game</i></p>
          <p style="margin-top:16px;color:#7a8aa3;font-size:12px;">Built with care · 2026</p>
        `);
      }
    });
  });
})();
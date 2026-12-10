/* Packet receipts are observed from committed, already public round state. */
function packetSnapshot(game, mode) {
  if (mode === 'home' || !game?.r) return null;
  const {pk, pkHolder, n} = game.r;
  return {
    key: JSON.stringify([mode, game.code, n]),
    holders: [0, 1].map(t => pk?.[t] && [t,t+2].includes(pkHolder?.[t]) ? pkHolder[t] : -1)
  };
}
function newPacketReceipts(before, after) {
  if (!before || !after || before.key !== after.key) return [];
  return after.holders.flatMap((seat,t) => seat >= 0 && before.holders[t] < 0 ? [seat] : []);
}
const packetIcon = () => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="m8 17-2.2.6a2 2 0 0 1-2.45-1.4L1.7 9.9A2 2 0 0 1 3.1 7.5L7 6.4"/><rect x="8" y="4" width="12" height="16" rx="2.8"/><path d="m14 8 2.6 4-2.6 4-2.6-4z"/></svg>';
const packetHolderBadge = () => '<span class="pk-mark" aria-label="معاه الباكييه">'+packetIcon()+'</span>';
let packetPrevious = null, packetRows = [], packetSequence = 0, packetTimer;
let packetPainted = '';
function paintPacketNotice() {
  window.clearTimeout(packetTimer);
  const next = packetSnapshot(S.G, S.mode), now = Date.now();
  const events = newPacketReceipts(packetPrevious, next);
  if (packetPrevious?.key !== next?.key) packetRows = [];
  packetPrevious = next;
  packetRows = packetRows.filter(row => row.until > now && next?.holders[row.seat % 2] === row.seat);
  for (const seat of events) packetRows.push({seat, id: ++packetSequence, until: now + 4300});
  const target = $('#packet-notice');
  if (!target) return;
  const stamp = language + ':' + packetRows.map(row => row.id).join(',');
  if (packetPainted !== stamp) {
    packetPainted = stamp;
    // Player and team names are added as text, not parsed as HTML.
    target.replaceChildren(...packetRows.map(({seat}) => {
      const row = document.createElement('div'), icon = document.createElement('span');
      const text = document.createElement('div'), mark = document.createElement('strong');
      const who = document.createElement('div'), player = document.createElement('bdi'), team = document.createElement('bdi');
      row.className = 'packet-receipt side-' + seat % 2;
      icon.className = 'packet-receipt-icon'; icon.innerHTML = packetIcon();
      text.className = 'packet-receipt-text';
      mark.textContent = tr('الباكيه اتاخد');
      player.textContent = nameOf(seat); team.textContent = tName(seat % 2);
      player.dir = team.dir = 'auto';
      who.append(player, document.createTextNode(' · '), team);
      text.append(mark,who); row.append(icon,text);
      return row;
    }));
  }
  if (packetRows.length) packetTimer = setTimeout(paintPacketNotice, Math.max(10, Math.min(...packetRows.map(row => row.until)) - now));
}

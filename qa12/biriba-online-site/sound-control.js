/* Sound is local to the device; the switch never sends a match action. */
function soundControl(compact=false) {
  const enabled=cardAudioEnabled();
  const speaker='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9v6h4l5 4V5L7 9H3z"/>'+(enabled?'<path d="M15 9a4 4 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11"/>':'<path d="m16 10 5 5m0-5-5 5"/>')+'</svg>';
  return `<button class="sound-control${compact?' is-compact':''}" data-act="setCardSound" type="button" role="switch" aria-checked="${enabled}" aria-label="صوت الكروت"><span class="sound-control-icon">${speaker}</span><span class="sound-control-copy"><strong>صوت الكروت</strong>${compact?'':'<small>تقليب وسحب ورمي الورق</small>'}</span><span class="sound-control-track" aria-hidden="true"></span></button>`;
}
function cueHomeCards(delaysMs) {
  cardAudioCancelHome();
  delaysMs.forEach((delay,index)=>cardAudioHome(index,delay));
}

let soundTestMessage='', soundTestRequest=0;
function settingsBuildId() {
  const native=!!globalThis.Capacitor?.isNativePlatform?.();
  const runtime=native?(globalThis.Capacitor.getPlatform?.()||'native'):ROOM_API?(location.hostname.endsWith('.workers.dev')?'Cloudflare online':'Web online'):'Web offline';
  return 'QA13 • '+runtime;
}
function soundSettingsView() {
  return `<div class="sound-settings">${soundControl()}<button class="btn sound-test" data-act="testCardSound" type="button" ${cardAudioEnabled()?'':'disabled'}>جرّب الصوت</button><p class="sound-test-status" role="status" aria-live="polite">${soundTestMessage}</p><small class="build-id" dir="ltr">${settingsBuildId()}</small></div>`;
}
function updateSoundTest(msg) {
  soundTestMessage=msg;
  const status=$('.sound-test-status');
  if(status)status.textContent=tr(msg);
}
function runSoundTest() {
  if(!cardAudioEnabled()) return;
  const id=++soundTestRequest;
  updateSoundTest('بشغّل عيّنة…');
  // Stay inside the actual button click so iOS can start the media.
  try {
    Promise.resolve(cardAudioTest()).then(ok=>{
      if(id===soundTestRequest && cardAudioEnabled())updateSoundTest(ok?'التشغيل بدأ. لو مش سامع، علّي صوت الميديا.':'الصوت ما بدأش. اضغط جرّب الصوت تاني.');
    },()=>{if(id===soundTestRequest)updateSoundTest('الصوت ما بدأش. اضغط جرّب الصوت تاني.');});
  } catch { if(id===soundTestRequest)updateSoundTest('الصوت ما بدأش. اضغط جرّب الصوت تاني.'); }
}

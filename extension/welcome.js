// ─── Claude Usage Monitor: Welcome ───────────────────────────────────────────
// Opened by the worker on install only. Each step reads the same storage the
// popup does and ticks itself off live. Alerts need a permission, and so
// does the bar in Firefox; both take a click on an extension page. In Chrome and
// Edge the bar is already on, and this page says so and how to turn it off.

const SIGN_IN_URL    = 'https://claude.ai/login';
const CHAT_URL       = 'https://claude.ai/new';
const CLAUDE_TABS    = 'https://claude.ai/*';
const PAGE_BAR_PERMS = { origins: [CLAUDE_TABS], permissions: ['scripting'] };
const NOTIF_PERMS    = { permissions: ['notifications'] };
const PIN_CHECK_MS   = 2000;

// Dates follow the UI language only where the UI is translated; otherwise an
// English UI would show, say, Arabic or Russian dates (12 store-only locales).
// UI_REGIONAL are the translations with a region in their folder name: they
// match only exactly (a browser in zh-HK would find no zh_HK and no zh).
const UI_LANG = chrome.i18n.getUILanguage();
const UI_BASES = ['es', 'de', 'fr', 'it', 'ja', 'ko'];
const UI_REGIONAL = ['pt-BR', 'zh-CN', 'zh-TW'];
const LOCALE = (UI_REGIONAL.includes(UI_LANG) || UI_BASES.includes(UI_LANG.split('-')[0])) ? UI_LANG : 'en-US';

function msg(key, ...subs) {
  return chrome.i18n.getMessage(key, subs.map(String)) || key;
}

document.documentElement.lang = LOCALE === 'en-US' ? 'en' : UI_LANG;
document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = msg(el.dataset.i18n); });

const $ = id => document.getElementById(id);

function setStep(stepEl, state) {
  if (stepEl) stepEl.dataset.state = state;
}

function setStatus(el, key) {
  el.textContent = key ? msg(key) : '';
  el.hidden = !key;
}

function permissionGranted(perms) {
  return new Promise((resolve) => {
    chrome.permissions.contains(perms, (granted) => {
      void chrome.runtime.lastError;
      resolve(Boolean(granted));
    });
  });
}

function refresh(source) {
  chrome.runtime.sendMessage({ type: 'REFRESH', source }, () => { void chrome.runtime.lastError; });
}

// ── (a) Claude session ───────────────────────────────────────────────────────
// lastRefresh is the worker's latest attempt, so a sign-in it just failed on
// wins over an older reading; any reading at all means the login works.

const signStep   = $('stepSign');
const signStatus = $('signStatus');
const signBtn    = $('signBtn');
const signRetry  = $('signRetry');

function signState({ claudeUsage, authBackoff, lastRefresh }) {
  const reason = lastRefresh?.reason;
  if (reason === 'auth-failed') return 'needed';
  if (claudeUsage || reason === 'ok' || reason === 'free-plan') return 'ok';
  if ((authBackoff?.fails ?? 0) > 0) return 'needed';
  if (!lastRefresh) return 'checking';
  if (reason === 'org-not-found') return 'org';
  return 'fail';
}

const SIGN_VIEW = {
  checking: { step: 'wait', text: 'wcSignChecking' },
  ok:       { step: 'done', text: 'wcSignOk' },
  needed:   { step: 'warn', text: 'wcSignNeeded', sign: true },
  org:      { step: 'warn', text: 'emptyOrgTitle', retry: true },
  fail:     { step: 'warn', text: 'emptyFailTitle', retry: true },
};

// A window whose reset has passed is at 0% until the next reading, as on the icon.
function windowPct(bucket) {
  const pct = bucket?.percentage;
  if (typeof pct !== 'number' || !Number.isFinite(pct)) return null;
  return bucket.resetTime && bucket.resetTime <= Date.now() ? 0 : Math.round(pct);
}

// Signed in: the first reading itself, once there is one, instead of a bare
// "Signed in". A Free account with nothing read yet gets what stands between
// it and its first figure, as the icon's tooltip says it.
function signedInLine({ claudeUsage, claudePlan, streamMiss }, barOn) {
  if (claudeUsage) {
    const session = windowPct(claudeUsage.session);
    const weekly = windowPct(claudeUsage.weekly);
    const parts = [];
    if (session !== null) parts.push(msg('barTitle', msg('nbSession'), session));
    if (weekly !== null) parts.push(msg('barTitle', msg('nbWeekly'), weekly));
    return parts.length ? parts.join(' · ') : null;
  }
  if (claudePlan?.label !== 'Free') return null;
  return !barOn ? msg('tipFreeBarOff') : streamMiss ? msg('barFreeMissed') : msg('barFreeWaiting');
}

function renderSign(stored, barOn) {
  const state = signState(stored);
  const view = SIGN_VIEW[state];
  setStep(signStep, view.step);
  const line = state === 'ok' ? signedInLine(stored, barOn) : null;
  if (line) {
    signStatus.textContent = msg('wcSignNow', line);
    signStatus.hidden = false;
  } else {
    setStatus(signStatus, view.text);
  }
  signBtn.hidden = !view.sign;
  signRetry.hidden = !view.retry;
}

signBtn.addEventListener('click', () => {
  chrome.tabs.create({ url: SIGN_IN_URL, active: true });
});

signRetry.addEventListener('click', () => refresh('manual'));

// Back on this tab with the step still open: read now, past the backoff,
// instead of on the next tick minutes away. The sign-in may have happened in
// any tab, not only the one the button above opens.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && signStep.dataset.state !== 'done') refresh('manual');
});

// ── (b) On-page bar ──────────────────────────────────────────────────────────

const barStep   = $('stepBar');
const barBtn    = $('barBtn');
const barStatus = $('barStatus');
const barNote   = $('barNote');
const freeNote  = $('freeNote');

// On the Free plan the bar needs the reply reader, which is never on by default.
function barWorks(pageBar, plan) {
  return Boolean(pageBar?.enabled) && !(pageBar.reader === false && plan?.label === 'Free');
}

// 'waiting' is on with nothing to show yet: the Free plan before a message.
function renderBar(state) {
  const on = state === 'on' || state === 'waiting';
  setStep(barStep, on ? 'done' : 'todo');
  barBtn.hidden = on;
  setStatus(barStatus, state === 'on' ? 'wcBarOn' : state === 'waiting' ? 'wcBarOnFree' : state === 'denied' ? 'wcBarDenied' : null);
}

async function renderBarFromStorage() {
  const { pageBar, claudePlan, claudeUsage } = await chrome.storage.local.get(['pageBar', 'claudePlan', 'claudeUsage']);
  const on = barWorks(pageBar, claudePlan) && await permissionGranted(PAGE_BAR_PERMS);
  const waiting = claudePlan?.label === 'Free' && !claudeUsage;
  barNote.textContent = msg(on && pageBar.reader === false ? 'wcBarNoteDefault' : 'wcBarNote');
  if (on) renderBar(waiting ? 'waiting' : 'on');
  else if (barStep.dataset.state === 'done') renderBar('off');   // turned off since
}

// claude.ai with the bar: an open tab if there is one (the worker injects the
// bar into it), a new chat otherwise. Done brings it to the front.
async function focusClaude() {
  try {
    const [tab] = await chrome.tabs.query({ url: CLAUDE_TABS });
    if (tab) {
      await chrome.tabs.update(tab.id, { active: true });
      await chrome.windows.update(tab.windowId, { focused: true });
      return;
    }
  } catch { /* fall back to a new tab */ }
  chrome.tabs.create({ url: CHAT_URL, active: true });
}

// Chrome grants the bar without a prompt, so jumping to claude.ai on the click
// skipped the confirmation and left the pin and alerts steps in a background
// tab. A chat is opened behind this one instead (unless claude.ai is already
// open), and Done is what goes there.
async function openClaudeInBackground() {
  try {
    const [tab] = await chrome.tabs.query({ url: CLAUDE_TABS });
    if (tab) return;
  } catch { /* open one */ }
  chrome.tabs.create({ url: CHAT_URL, active: false });
}

// The request is the first async call in the click, as the permissions API
// requires; `pageBarRequested` goes out in the same tick, so the worker can
// still turn the bar on if this tab is closed while the prompt is up.
barBtn.addEventListener('click', () => {
  chrome.storage.local.set({ pageBarRequested: Date.now() });
  chrome.permissions.request(PAGE_BAR_PERMS, (granted) => {
    if (chrome.runtime.lastError || !granted) {
      renderBar('denied');
      return;
    }
    chrome.storage.local.remove('pageBarRequested');
    chrome.storage.local.set({ pageBar: { enabled: true, reader: true } }, () => {
      renderBarFromStorage();
      openClaudeInBackground();
    });
  });
});

// ── (c) Pin to the toolbar ───────────────────────────────────────────────────
// Chrome reports it; Firefox has no such API, and the step is left out there.

const pinStep   = $('stepPin');
const pinStatus = $('pinStatus');
const canCheckPin = typeof chrome.action?.getUserSettings === 'function';
// The menu lists the extension under its store name, which differs per
// language, so the steps point at the icon. Edge pins with an eye, Firefox
// from a gear.
const PIN_HOW = navigator.userAgent.includes('Firefox') ? 'wcPinHowFirefox'
  : navigator.userAgent.includes('Edg/') ? 'wcPinHowEdge' : 'wcPinHow';

async function renderPin() {
  if (!canCheckPin) return;
  let pinned = false;
  try { pinned = (await chrome.action.getUserSettings())?.isOnToolbar === true; } catch { return; }
  pinStep.hidden = false;
  setStep(pinStep, pinned ? 'done' : 'todo');
  setStatus(pinStatus, pinned ? 'wcPinOk' : PIN_HOW);
}

// Pinning happens in the browser's own UI, which fires no event here: check
// again whenever the tab comes back, and every 2 s while it is in view.
window.addEventListener('focus', renderPin);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') renderPin();
});
if (canCheckPin) {
  setInterval(() => { if (document.visibilityState === 'visible') renderPin(); }, PIN_CHECK_MS);
}

// ── (d) Alerts ───────────────────────────────────────────────────────────────

const alertsStep   = $('stepAlerts');
const alertsText   = $('alertsText');
const alertsBtn    = $('alertsBtn');
const alertsStatus = $('alertsStatus');

async function renderAlerts(notifSettings) {
  alertsText.textContent = msg('alertsNudgeText', Number(notifSettings?.warnAt) || 80, Number(notifSettings?.critAt) || 95);
  const on = notifSettings?.enabled !== false && await permissionGranted(NOTIF_PERMS);
  setStep(alertsStep, on ? 'done' : 'todo');
  alertsBtn.hidden = on;
  alertsStatus.hidden = !on;
}

// Alerts default to on and only lack the permission; the grant arms them. A
// stored "off" (from Settings) is lifted too: this click asked for alerts.
alertsBtn.addEventListener('click', () => {
  chrome.permissions.request(NOTIF_PERMS, (granted) => {
    if (chrome.runtime.lastError || !granted) return;
    chrome.storage.local.get('notifSettings', ({ notifSettings }) => {
      if (notifSettings?.enabled === false) {
        chrome.storage.local.set({ notifSettings: { ...notifSettings, enabled: true } });
      } else {
        renderAlerts(notifSettings);
      }
    });
  });
});

// ── Live state ───────────────────────────────────────────────────────────────

const WATCHED = ['claudeUsage', 'claudePlan', 'authBackoff', 'lastRefresh', 'pageBar', 'notifSettings', 'streamMiss'];

async function renderAll() {
  const stored = await chrome.storage.local.get(WATCHED);
  renderSign(stored, barWorks(stored.pageBar, stored.claudePlan) && await permissionGranted(PAGE_BAR_PERMS));
  freeNote.hidden = stored.claudePlan?.label !== 'Free';
  renderBarFromStorage();
  renderAlerts(stored.notifSettings);
  renderPin();
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && WATCHED.some(key => key in changes)) renderAll();
});
chrome.permissions.onAdded?.addListener(renderAll);
chrome.permissions.onRemoved?.addListener(renderAll);

// With the bar on, Done goes to claude.ai to see it, then closes this tab.
$('doneBtn').addEventListener('click', async () => {
  const { pageBar, claudePlan } = await chrome.storage.local.get(['pageBar', 'claudePlan']);
  if (barWorks(pageBar, claudePlan) && await permissionGranted(PAGE_BAR_PERMS)) await focusClaude();
  chrome.tabs.getCurrent((tab) => {
    if (tab?.id !== undefined) chrome.tabs.remove(tab.id);
    else window.close();
  });
});

renderAll();
// The worker reads on install too; 'auto' lets it skip this one if a forced
// read just ran.
refresh('auto');

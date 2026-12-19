/* Legacy custom entry pages still load this file. Retire their question DOM;
 * the main App loads ai-qa.js and its monthly entitlement/consent flow instead. */
if (typeof document !== 'undefined') {
  const legacyPanel = document.getElementById('tab-ai-chat');
  if (legacyPanel) legacyPanel.replaceChildren();
  const legacyTab = document.querySelector('[data-tab="ai-chat"]');
  if (legacyTab) legacyTab.hidden = true;
}

// Makes clicking the toolbar icon open the side panel directly — no popup
// page needed at all.
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

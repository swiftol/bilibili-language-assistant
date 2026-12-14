chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(message?.type==='bili-integrated-btr-open'){
    document.dispatchEvent(new CustomEvent('btr-userscript-open-settings'));
    sendResponse({ok:document.documentElement.hasAttribute('data-btr-userscript')});
  }
});

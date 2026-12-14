(()=>{
 let started=false;
 document.addEventListener('bili-integrations-ready',event=>{
  if(started)return;started=true;let settings;try{settings=JSON.parse(event.detail)}catch{return}
  const styledFooters=new WeakSet();
  let footerSheet;
  const footerCSS=`
   :host{display:flex!important;align-items:center!important;flex-wrap:nowrap!important;gap:clamp(3px,1.2vw,6px)!important;min-width:0!important}
   #pubdate,#location,.reply-location,.bili-integrated-location,#like,#dislike,#reply,#more{margin:0!important;white-space:nowrap!important}
   #pubdate,#like,#dislike,#reply,#more{flex:none!important}
   :is(#location,.reply-location,.bili-integrated-location){min-width:0!important;overflow:hidden!important;text-overflow:ellipsis!important;font-size:12px!important}
   #more{margin-inline-start:auto!important;width:auto!important;min-width:0!important}
   :is(#like,#dislike,#reply,#more) button{padding-inline:0!important;align-items:center!important;flex-wrap:nowrap!important;white-space:nowrap!important;gap:3px!important}
   :is(#pubdate,#location,.reply-location,.bili-integrated-location)[data-bili-compact-text]{font-size:0!important}
   :is(#pubdate,#location,.reply-location,.bili-integrated-location)[data-bili-compact-text]::after{content:attr(data-bili-compact-text);font-size:12px;white-space:nowrap}
  `;
  function shortDate(raw){
   const match=raw.match(/^(?:(\d{4})[-/.年])?(\d{1,2})[-/.月](\d{1,2})(?:日)?(?:[ T]\d{1,2}:\d{2}(?::\d{2})?)?$/);
   if(!match)return raw;
   const [,year,month,day]=match;
   return year&&Number(year)!==new Date().getFullYear()?`${year}/${Number(month)}/${Number(day)}`:`${Number(month)}月${Number(day)}日`;
  }
  function compactText(node,value){
   if(!node)return;
   const raw=node.textContent.trim();
   if(value===raw){node.removeAttribute('data-bili-compact-text');return;}
   if(node.getAttribute('data-bili-compact-text')!==value)node.setAttribute('data-bili-compact-text',value);
   if(!node.hasAttribute('title'))node.title=raw;
  }
  function layoutFooter(footer,pub){
   if(!footer||!document.documentElement.classList.contains('bili-mobile-web'))return;
   if(!styledFooters.has(footer)){
    if('adoptedStyleSheets' in footer&&typeof CSSStyleSheet.prototype.replaceSync==='function'){
     if(!footerSheet){footerSheet=new CSSStyleSheet();footerSheet.replaceSync(footerCSS);}
     footer.adoptedStyleSheets=[...footer.adoptedStyleSheets,footerSheet];
    }else{
     const style=document.createElement('style');style.textContent=footerCSS;
     footer.append(style);
    }
    styledFooters.add(footer);
   }
   if(pub)compactText(pub,shortDate(pub.textContent.trim()));
   const region=footer.querySelector('#location,.reply-location,.bili-integrated-location');
   const raw=region?.textContent.trim(),place=raw?.replace(/^IP\s*(?:属地)?\s*[:：]?\s*/i,'');
   if(place)compactText(region,'IP：'+place);
  }
  function renderLocation(target,value){
   if(!target)return;
   const row=target.parentElement||target.getRootNode();
   let region=row.querySelector('.bili-integrated-location');
   const place=typeof value==='string'?value.trim():'';
   if(!place||row.querySelector('#location,.reply-location')){region?.remove();return;}
   if(!region){
    region=document.createElement('span');
    region.className='bili-integrated-location';
    region.style.cssText='margin-left:12px;color:var(--Ga5,#9499a0);font-size:12px';
    target.after(region);
   }
   if(region.textContent!==place)region.textContent=place;
  }
  const actionRenderer='bili-comment-action-buttons-renderer';
  function updateFooter(actions){
   const footer=actions.shadowRoot;
   if(!footer)return;
   const pub=footer.querySelector('#pubdate');
   if(settings.comments)renderLocation(pub,actions.data?.reply_control?.location);
   layoutFooter(footer,pub);
  }
  // A comment may have rendered before the extension settings arrived.
  function updateExistingFooters(root){
   for(const el of root.querySelectorAll('*')){
    if(el.localName===actionRenderer)updateFooter(el);
    else if(el.shadowRoot)updateExistingFooters(el.shadowRoot);
   }
  }
  void customElements.whenDefined(actionRenderer).then(Component=>{
   const prototype=Component.prototype;
   const nativeUpdated=prototype.updated;
   if(typeof nativeUpdated!=='function')return;
   prototype.updated=function updateCommentFooter(...args){
    const result=nativeUpdated.apply(this,args);
    updateFooter(this);
    return result;
   };
   for(const host of document.querySelectorAll('bili-comments')){
    if(host.shadowRoot)updateExistingFooters(host.shadowRoot);
   }
  });

  // The mobile client uses the modern comment widget, including inline dynamic replies.
  if(!settings.comments||document.documentElement.hasAttribute('data-mobile-app-page'))return;
  const legacyTime='.browser-pc :is(.reply-item .reply-time,.sub-reply-item .sub-reply-time)';
  function updateLegacyLocation(el){
   const props=el.__vueParentComponent?.props,item=props?.reply||props?.subReply;
   renderLocation(el,item?.reply_control?.location);
  }
  for(const el of document.querySelectorAll(legacyTime))updateLegacyLocation(el);
  new MutationObserver(records=>{
   for(const record of records){
    const inComments=record.target.closest?.('#commentapp,.browser-pc');
    for(const node of record.addedNodes){
     if(node.nodeType!==Node.ELEMENT_NODE||node.classList.contains('bili-integrated-location'))continue;
     if(node.matches(legacyTime))updateLegacyLocation(node);
     if(inComments||node.matches('#commentapp,.browser-pc')){
      for(const el of node.querySelectorAll(legacyTime))updateLegacyLocation(el);
     }
    }
   }
  }).observe(document.documentElement||document,{childList:true,subtree:true});
 },{once:true});
})();

;
// Account adapter. Cookie values and signing keys never cross this bridge.
(()=>{
 if(window.__biliMobileAccountBridge)return;window.__biliMobileAccountBridge=true;
 const module={exports:{}};const exports=module.exports;
/**
 * [js-md5]{@link https://github.com/emn178/js-md5}
 *
 * @namespace md5
 * @version 0.9.2
 * @author Chen, Yi-Cyuan [emn178@gmail.com]
 * @copyright Chen, Yi-Cyuan 2014-2026
 * @license MIT
 */
!function(){var t="input is invalid type",r="object"==typeof window,e=r?window:{};e.JS_MD5_NO_WINDOW&&(r=!1);var i="undefined"!=typeof WorkerGlobalScope&&"undefined"!=typeof self&&self instanceof WorkerGlobalScope,s=!e.JS_MD5_NO_NODE_JS&&!r&&"object"==typeof process&&process.versions&&process.versions.node;s?e=global:i&&(e=self);var h=!e.JS_MD5_NO_COMMON_JS&&"object"==typeof module&&module.exports,n="function"==typeof define&&define.amd,o=!e.JS_MD5_NO_ARRAY_BUFFER&&"undefined"!=typeof ArrayBuffer,a="0123456789abcdef".split(""),f=[128,32768,8388608,-2147483648],u=[0,8,16,24],c=["hex","array","digest","arrayBuffer"];c.push("buffer"),c.push("base64");var y,p="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".split(""),d=[];if(o){var l=new ArrayBuffer(68);y=new Uint8Array(l),d=new Uint32Array(l)}var b=Array.isArray;!e.JS_MD5_NO_NODE_JS&&b||(b=function(t){return"[object Array]"===Object.prototype.toString.call(t)});var v=ArrayBuffer.isView;!o||!e.JS_MD5_NO_ARRAY_BUFFER_IS_VIEW&&v||(v=function(t){return"object"==typeof t&&t.buffer&&t.buffer.constructor===ArrayBuffer});var w=function(r){var e=typeof r;if("string"===e)return[r,!0];if("object"!==e||null===r)throw new Error(t);if(o&&r.constructor===ArrayBuffer)return[new Uint8Array(r),!1];if(!b(r)&&!v(r))throw new Error(t);return[r,!1]},A=function(t){return function(r){return new g(!0).update(r)[t]()}},_=function(r){var i=require("crypto"),s=require("buffer").Buffer,h=s.from;!e.JS_MD5_NO_BUFFER_FROM&&h||(h=function(t){return new s(t)});return function(e){if("string"==typeof e)return i.createHash("md5").update(e,"utf8").digest("hex");if(null==e)throw new Error(t);return e.constructor===ArrayBuffer&&(e=new Uint8Array(e)),b(e)||v(e)||e.constructor===s?i.createHash("md5").update(h(e)).digest("hex"):r(e)}},B=function(t){return function(r,e){return new S(r,!0).update(e)[t]()}};function g(t){if(t)d[0]=d[16]=d[1]=d[2]=d[3]=d[4]=d[5]=d[6]=d[7]=d[8]=d[9]=d[10]=d[11]=d[12]=d[13]=d[14]=d[15]=0,this.blocks=d,this.buffer8=y;else if(o){var r=new ArrayBuffer(68);this.buffer8=new Uint8Array(r),this.blocks=new Uint32Array(r)}else this.blocks=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];this.h0=this.h1=this.h2=this.h3=this.start=this.bytes=this.hBytes=0,this.finalized=this.hashed=!1,this.first=!0}function S(t,r){var e,i=w(t);if(t=i[0],i[1]){var s,h=[],n=t.length,o=0;for(e=0;e<n;++e)(s=t.charCodeAt(e))<128?h[o++]=s:s<2048?(h[o++]=192|s>>>6,h[o++]=128|63&s):s<55296||s>=57344?(h[o++]=224|s>>>12,h[o++]=128|s>>>6&63,h[o++]=128|63&s):(s=65536+((1023&s)<<10|1023&t.charCodeAt(++e)),h[o++]=240|s>>>18,h[o++]=128|s>>>12&63,h[o++]=128|s>>>6&63,h[o++]=128|63&s);t=h}t.length>64&&(t=new g(!0).update(t).array());var a=[],f=[];for(e=0;e<64;++e){var u=t[e]||0;a[e]=92^u,f[e]=54^u}g.call(this,r),this.update(f),this.oKeyPad=a,this.inner=!0,this.sharedMemory=r}g.prototype.update=function(t){if(this.finalized)throw new Error("finalize already called");var r=w(t);t=r[0];for(var e,i,s=r[1],h=0,n=t.length,a=this.blocks,f=this.buffer8;h<n;){if(this.hashed&&(this.hashed=!1,a[0]=a[16],a[16]=a[1]=a[2]=a[3]=a[4]=a[5]=a[6]=a[7]=a[8]=a[9]=a[10]=a[11]=a[12]=a[13]=a[14]=a[15]=0),s)if(o)for(i=this.start;h<n&&i<64;++h)(e=t.charCodeAt(h))<128?f[i++]=e:e<2048?(f[i++]=192|e>>>6,f[i++]=128|63&e):e<55296||e>=57344?(f[i++]=224|e>>>12,f[i++]=128|e>>>6&63,f[i++]=128|63&e):(e=65536+((1023&e)<<10|1023&t.charCodeAt(++h)),f[i++]=240|e>>>18,f[i++]=128|e>>>12&63,f[i++]=128|e>>>6&63,f[i++]=128|63&e);else for(i=this.start;h<n&&i<64;++h)(e=t.charCodeAt(h))<128?a[i>>>2]|=e<<u[3&i++]:e<2048?(a[i>>>2]|=(192|e>>>6)<<u[3&i++],a[i>>>2]|=(128|63&e)<<u[3&i++]):e<55296||e>=57344?(a[i>>>2]|=(224|e>>>12)<<u[3&i++],a[i>>>2]|=(128|e>>>6&63)<<u[3&i++],a[i>>>2]|=(128|63&e)<<u[3&i++]):(e=65536+((1023&e)<<10|1023&t.charCodeAt(++h)),a[i>>>2]|=(240|e>>>18)<<u[3&i++],a[i>>>2]|=(128|e>>>12&63)<<u[3&i++],a[i>>>2]|=(128|e>>>6&63)<<u[3&i++],a[i>>>2]|=(128|63&e)<<u[3&i++]);else if(o)for(i=this.start;h<n&&i<64;++h)f[i++]=t[h];else for(i=this.start;h<n&&i<64;++h)a[i>>>2]|=t[h]<<u[3&i++];this.lastByteIndex=i,this.bytes+=i-this.start,i>=64?(this.start=i-64,this.hash(),this.hashed=!0):this.start=i}return this.bytes>4294967295&&(this.hBytes+=this.bytes/4294967296|0,this.bytes=this.bytes%4294967296),this},g.prototype.finalize=function(){if(!this.finalized){this.finalized=!0;var t=this.blocks,r=this.lastByteIndex;t[r>>>2]|=f[3&r],r>=56&&(this.hashed||this.hash(),t[0]=t[16],t[16]=t[1]=t[2]=t[3]=t[4]=t[5]=t[6]=t[7]=t[8]=t[9]=t[10]=t[11]=t[12]=t[13]=t[14]=t[15]=0),t[14]=this.bytes<<3,t[15]=this.hBytes<<3|this.bytes>>>29,this.hash()}},g.prototype.hash=function(){var t,r,e,i,s,h,n=this.blocks;this.first?r=((r=((t=((t=n[0]-680876937)<<7|t>>>25)-271733879|0)^(e=((e=(-271733879^(i=((i=(-1732584194^2004318071&t)+n[1]-117830708)<<12|i>>>20)+t|0)&(-271733879^t))+n[2]-1126478375)<<17|e>>>15)+i|0)&(i^t))+n[3]-1316259209)<<22|r>>>10)+e|0:(t=this.h0,r=this.h1,e=this.h2,r=((r+=((t=((t+=((i=this.h3)^r&(e^i))+n[0]-680876936)<<7|t>>>25)+r|0)^(e=((e+=(r^(i=((i+=(e^t&(r^e))+n[1]-389564586)<<12|i>>>20)+t|0)&(t^r))+n[2]+606105819)<<17|e>>>15)+i|0)&(i^t))+n[3]-1044525330)<<22|r>>>10)+e|0),r=((r+=((t=((t+=(i^r&(e^i))+n[4]-176418897)<<7|t>>>25)+r|0)^(e=((e+=(r^(i=((i+=(e^t&(r^e))+n[5]+1200080426)<<12|i>>>20)+t|0)&(t^r))+n[6]-1473231341)<<17|e>>>15)+i|0)&(i^t))+n[7]-45705983)<<22|r>>>10)+e|0,r=((r+=((t=((t+=(i^r&(e^i))+n[8]+1770035416)<<7|t>>>25)+r|0)^(e=((e+=(r^(i=((i+=(e^t&(r^e))+n[9]-1958414417)<<12|i>>>20)+t|0)&(t^r))+n[10]-42063)<<17|e>>>15)+i|0)&(i^t))+n[11]-1990404162)<<22|r>>>10)+e|0,r=((r+=((t=((t+=(i^r&(e^i))+n[12]+1804603682)<<7|t>>>25)+r|0)^(e=((e+=(r^(i=((i+=(e^t&(r^e))+n[13]-40341101)<<12|i>>>20)+t|0)&(t^r))+n[14]-1502002290)<<17|e>>>15)+i|0)&(i^t))+n[15]+1236535329)<<22|r>>>10)+e|0,r=((r+=((i=((i+=(r^e&((t=((t+=(e^i&(r^e))+n[1]-165796510)<<5|t>>>27)+r|0)^r))+n[6]-1069501632)<<9|i>>>23)+t|0)^t&((e=((e+=(t^r&(i^t))+n[11]+643717713)<<14|e>>>18)+i|0)^i))+n[0]-373897302)<<20|r>>>12)+e|0,r=((r+=((i=((i+=(r^e&((t=((t+=(e^i&(r^e))+n[5]-701558691)<<5|t>>>27)+r|0)^r))+n[10]+38016083)<<9|i>>>23)+t|0)^t&((e=((e+=(t^r&(i^t))+n[15]-660478335)<<14|e>>>18)+i|0)^i))+n[4]-405537848)<<20|r>>>12)+e|0,r=((r+=((i=((i+=(r^e&((t=((t+=(e^i&(r^e))+n[9]+568446438)<<5|t>>>27)+r|0)^r))+n[14]-1019803690)<<9|i>>>23)+t|0)^t&((e=((e+=(t^r&(i^t))+n[3]-187363961)<<14|e>>>18)+i|0)^i))+n[8]+1163531501)<<20|r>>>12)+e|0,r=((r+=((i=((i+=(r^e&((t=((t+=(e^i&(r^e))+n[13]-1444681467)<<5|t>>>27)+r|0)^r))+n[2]-51403784)<<9|i>>>23)+t|0)^t&((e=((e+=(t^r&(i^t))+n[7]+1735328473)<<14|e>>>18)+i|0)^i))+n[12]-1926607734)<<20|r>>>12)+e|0,r=((r+=((h=(i=((i+=((s=r^e)^(t=((t+=(s^i)+n[5]-378558)<<4|t>>>28)+r|0))+n[8]-2022574463)<<11|i>>>21)+t|0)^t)^(e=((e+=(h^r)+n[11]+1839030562)<<16|e>>>16)+i|0))+n[14]-35309556)<<23|r>>>9)+e|0,r=((r+=((h=(i=((i+=((s=r^e)^(t=((t+=(s^i)+n[1]-1530992060)<<4|t>>>28)+r|0))+n[4]+1272893353)<<11|i>>>21)+t|0)^t)^(e=((e+=(h^r)+n[7]-155497632)<<16|e>>>16)+i|0))+n[10]-1094730640)<<23|r>>>9)+e|0,r=((r+=((h=(i=((i+=((s=r^e)^(t=((t+=(s^i)+n[13]+681279174)<<4|t>>>28)+r|0))+n[0]-358537222)<<11|i>>>21)+t|0)^t)^(e=((e+=(h^r)+n[3]-722521979)<<16|e>>>16)+i|0))+n[6]+76029189)<<23|r>>>9)+e|0,r=((r+=((h=(i=((i+=((s=r^e)^(t=((t+=(s^i)+n[9]-640364487)<<4|t>>>28)+r|0))+n[12]-421815835)<<11|i>>>21)+t|0)^t)^(e=((e+=(h^r)+n[15]+530742520)<<16|e>>>16)+i|0))+n[2]-995338651)<<23|r>>>9)+e|0,r=((r+=((i=((i+=(r^((t=((t+=(e^(r|~i))+n[0]-198630844)<<6|t>>>26)+r|0)|~e))+n[7]+1126891415)<<10|i>>>22)+t|0)^((e=((e+=(t^(i|~r))+n[14]-1416354905)<<15|e>>>17)+i|0)|~t))+n[5]-57434055)<<21|r>>>11)+e|0,r=((r+=((i=((i+=(r^((t=((t+=(e^(r|~i))+n[12]+1700485571)<<6|t>>>26)+r|0)|~e))+n[3]-1894986606)<<10|i>>>22)+t|0)^((e=((e+=(t^(i|~r))+n[10]-1051523)<<15|e>>>17)+i|0)|~t))+n[1]-2054922799)<<21|r>>>11)+e|0,r=((r+=((i=((i+=(r^((t=((t+=(e^(r|~i))+n[8]+1873313359)<<6|t>>>26)+r|0)|~e))+n[15]-30611744)<<10|i>>>22)+t|0)^((e=((e+=(t^(i|~r))+n[6]-1560198380)<<15|e>>>17)+i|0)|~t))+n[13]+1309151649)<<21|r>>>11)+e|0,r=((r+=((i=((i+=(r^((t=((t+=(e^(r|~i))+n[4]-145523070)<<6|t>>>26)+r|0)|~e))+n[11]-1120210379)<<10|i>>>22)+t|0)^((e=((e+=(t^(i|~r))+n[2]+718787259)<<15|e>>>17)+i|0)|~t))+n[9]-343485551)<<21|r>>>11)+e|0,this.first?(this.h0=t+1732584193|0,this.h1=r-271733879|0,this.h2=e-1732584194|0,this.h3=i+271733878|0,this.first=!1):(this.h0=this.h0+t|0,this.h1=this.h1+r|0,this.h2=this.h2+e|0,this.h3=this.h3+i|0)},g.prototype.hex=function(){this.finalize();var t=this.h0,r=this.h1,e=this.h2,i=this.h3;return a[t>>>4&15]+a[15&t]+a[t>>>12&15]+a[t>>>8&15]+a[t>>>20&15]+a[t>>>16&15]+a[t>>>28&15]+a[t>>>24&15]+a[r>>>4&15]+a[15&r]+a[r>>>12&15]+a[r>>>8&15]+a[r>>>20&15]+a[r>>>16&15]+a[r>>>28&15]+a[r>>>24&15]+a[e>>>4&15]+a[15&e]+a[e>>>12&15]+a[e>>>8&15]+a[e>>>20&15]+a[e>>>16&15]+a[e>>>28&15]+a[e>>>24&15]+a[i>>>4&15]+a[15&i]+a[i>>>12&15]+a[i>>>8&15]+a[i>>>20&15]+a[i>>>16&15]+a[i>>>28&15]+a[i>>>24&15]},g.prototype.toString=g.prototype.hex,g.prototype.digest=function(){this.finalize();var t=this.h0,r=this.h1,e=this.h2,i=this.h3;return[255&t,t>>>8&255,t>>>16&255,t>>>24&255,255&r,r>>>8&255,r>>>16&255,r>>>24&255,255&e,e>>>8&255,e>>>16&255,e>>>24&255,255&i,i>>>8&255,i>>>16&255,i>>>24&255]},g.prototype.array=g.prototype.digest,g.prototype.arrayBuffer=function(){this.finalize();var t=new ArrayBuffer(16),r=new Uint32Array(t);return r[0]=this.h0,r[1]=this.h1,r[2]=this.h2,r[3]=this.h3,t},g.prototype.buffer=g.prototype.arrayBuffer,g.prototype.base64=function(){for(var t,r,e,i="",s=this.array(),h=0;h<15;)t=s[h++],r=s[h++],e=s[h++],i+=p[t>>>2]+p[63&(t<<4|r>>>4)]+p[63&(r<<2|e>>>6)]+p[63&e];return t=s[h],i+=p[t>>>2]+p[t<<4&63]+"=="},S.prototype=new g,S.prototype.finalize=function(){if(g.prototype.finalize.call(this),this.inner){this.inner=!1;var t=this.array();g.call(this,this.sharedMemory),this.update(this.oKeyPad),this.update(t),g.prototype.finalize.call(this)}};var O=function(){var t=A("hex");s&&(t=_(t)),t.create=function(){return new g},t.update=function(r){return t.create().update(r)};for(var r=0;r<c.length;++r){var e=c[r];t[e]=A(e)}return t}();O.md5=O,O.md5.hmac=function(){var t=B("hex");t.create=function(t){return new S(t)},t.update=function(r,e){return t.create(r).update(e)};for(var r=0;r<c.length;++r){var e=c[r];t[e]=B(e)}return t}(),h?module.exports=O:(e.md5=O,n&&define(function(){return O}))}();

 const digest=module.exports;
 const fetchAccount=window.fetch.bind(window),busy=new Map(),base='https://api.bilibili.com';
 const allowed=new Set(['summary','folders','folderActivity','folder','folderVideoStatus','subscriptions','season','later','history','following','fans','recommend','popular','dynamic','search','messages','dynamicLike','messageVideoCover','messageCommentLike','messageCommentReply']);
 const id=value=>/^\d{1,20}$/.test(String(value))?String(value):'';
 const count=value=>value===null||value===undefined||value===''?null:Number.isFinite(Number(value))&&Number(value)>=0?Number(value):null;
 const text=value=>String(value??'').slice(0,500);
 function image(value){if(!value)return '';try{const u=new URL(String(value).replace(/^http:/,'https:'),'https://www.bilibili.com');return u.protocol==='https:'&&/(^|\.)(hdslb|bilibili)\.com$/.test(u.hostname)?u.href:'';}catch{return '';}}
 function error(message,code){const e=new Error(message);e.code=code;return e;}
 async function json(path,params={},origin=base){const query=new URLSearchParams(params),r=await fetchAccount(origin+path+(query.size?'?'+query:''),{credentials:'include',signal:AbortSignal.timeout(9000)});if(!r.ok)throw error('请求失败，请稍后重试','network');const j=await r.json();if(j.code!==0)throw error(j.code===-101?'请先登录 B站':text(j.message||'B站暂未完成请求'),j.code===-101?'auth':'api');return j.data;}
 function accountCookies(){
  const cookies=document.cookie;
  const uid=cookies.match(/(?:^|;\s*)DedeUserID=([1-9]\d*)(?:;|$)/)?.[1]||'';
  const csrf=cookies.match(/(?:^|;\s*)bili_jct=([0-9a-f]{32})(?:;|$)/i)?.[1]||'';
  return {uid,marker:uid+':'+csrf,csrf};
 }
 let navFlight,navCache;
 function readNav({uid,marker,csrf}=accountCookies()){
  if(navCache?.marker===marker&&performance.now()<navCache.expires)return Promise.resolve(navCache.data);
  if(navFlight?.marker===marker)return navFlight.job;
  const job=json('/x/web-interface/nav').then(data=>{
   if(uid&&csrf&&data?.isLogin&&id(data.mid)===uid)navCache={marker,data,expires:performance.now()+15000};
   return data;
  }).finally(()=>{if(navFlight?.job===job)navFlight=null;});
  navFlight={marker,job};
  return job;
 }
 async function account(cookies){try{const data=await readNav(cookies);return data?.isLogin&&id(data.mid)?data:null;}catch(e){if(e.code==='auth')return null;throw e;}}
 const mixinOrder=[46,47,18,2,53,8,23,32,15,50,10,31,58,3,45,35,27,43,5,49,33,9,42,19,29,28,14,39,12,38,41,13,37,48,7,16,24,55,40,61,26,17,0,1,60,51,30,4,22,25,54,21,56,59,6,63,57,62,11,36,20,34,44,52];
 function signedQuery(params,who){const images=who.wbi_img;if(!images)throw error('暂时无法取得稍后再看列表，请重试','api');const stem=u=>new URL(u).pathname.split('/').pop().split('.')[0],source=stem(images.img_url)+stem(images.sub_url),key=mixinOrder.map(n=>source[n]||'').join('').slice(0,32);const values={...params,wts:Math.floor(Date.now()/1000)},query=Object.keys(values).sort().map(k=>encodeURIComponent(k)+'='+encodeURIComponent(String(values[k]).replace(/[!'()*]/g,''))).join('&');return query+'&w_rid='+digest(query+key);}
 function signed(params,who){return Object.fromEntries(new URLSearchParams(signedQuery(params,who)));}
 window.__biliSignCommentUrl=async value=>{
  const url=new URL(value);
  if(url.origin!==base||!/^\/x\/v2\/reply\/wbi\/(main|reply)$/.test(url.pathname))throw new Error('Invalid comment URL');
  url.searchParams.delete('w_rid');url.searchParams.delete('wts');
  url.search=signedQuery(Object.fromEntries(url.searchParams),await readNav());
  return url.href;
 };
 function folder(item){return{id:id(item.id),title:text(item.title||'未命名收藏夹'),cover:image(item.cover),mediaCount:count(item.media_count),private:Number.isFinite(item.attr)?(item.attr&1)!==0:null,type:Number(item.type)||11,owner:id(item.upper?.mid||item.mid),ownerName:text(item.upper?.name),isDefault:Number.isInteger(item.attr)&&(item.attr&2)===0,createdAt:count(item.ctime),modifiedAt:count(item.mtime)};}
 function media(item){const bvid=/^BV[a-zA-Z0-9]+$/.test(String(item.bvid))?String(item.bvid):'',aid=id(item.aid||item.id),path=bvid|| (aid?'av'+aid:'');return{key:path,title:text(item.title||'视频暂不可用'),cover:image(item.cover||item.pic),duration:count(item.duration),author:text(item.upper?.name||item.owner?.name||item.author_name),mid:id(item.upper?.mid||item.owner?.mid||item.mid),url:path?'https://www.bilibili.com/video/'+path+'/':'',unavailable:!path||Number(item.attr)===9};}
 function pageData(data,pn,items,total=data?.count){return{items,total:count(total),page:pn,hasMore:typeof data?.has_more==='boolean'?data.has_more:(count(total)!==null?pn*20<Number(total):items.length===20)};}
 function listFolderMedia(folderId,pn,ps){return json('/x/v3/fav/resource/list',{media_id:folderId,pn,ps,order:'mtime',type:0,tid:0,platform:'web'});}
 function favoriteMedia(item){
  const entry=media(item);
  entry.unavailable ||= (Number(item.attr)&1)!==0||Boolean(item.type&&Number(item.type)!==2);
  return entry;
 }
 async function videoInfo(video){
  const query=/^BV[0-9A-Za-z]{1,22}$/.test(video)?{bvid:video}:/^av\d{1,20}$/.test(video)?{aid:video.slice(2)}:null;
  if(!query)throw error('视频编号无效','invalid');
  const response=await fetchAccount(base+'/x/web-interface/view?'+new URLSearchParams(query),{credentials:'include',signal:AbortSignal.timeout(4000)});
  if(response.status===404)return {unavailable:true};
  if(!response.ok)throw error('暂时无法确认视频状态','network');
  const result=await response.json();
  if(Number(result.code)===0)return {unavailable:false,cover:image(result.data?.pic)};
  if(Number(result.code)===-404||/稿件不可见|稿件审核中|视频已(?:失效|删除|下架)/.test(result.message||''))return {unavailable:true};
  throw error('暂时无法确认视频状态','api');
 }
 async function listFolders(mid,pn){const data=await json('/x/v3/fav/folder/created/list',{up_mid:mid,pn,ps:20});return pageData(data,pn,(data.list||[]).map(folder).filter(x=>x.id));}
 function plain(value){return text(value).replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");}
 function feedMedia(item){return {...media({...item,title:plain(item.title),owner:item.owner||{name:item.author}}),durationLabel:typeof item.duration==='string'?item.duration:'',views:count(item.stat?.view??item.play),danmaku:count(item.stat?.danmaku??item.video_review)};}
 function dynamicItem(item){const m=item.modules||{},d=m.module_dynamic||{},major=d.major||{},a=m.module_author||{},archive=major.archive,opus=major.opus,draw=major.draw;const dynId=id(item.id_str),basic=item.basic||{},stat=m.module_stat||{};return {key:dynId,interaction:{subject:id(basic.comment_id_str),type:Number(basic.comment_type),comments:count(stat.comment?.count),commentsHidden:stat.comment?.hidden===true||stat.comment?.disabled===true,shares:count(stat.forward?.count),likes:count(stat.like?.count),liked:stat.like?.status===true,likeUnavailable:!stat.like||stat.like.disabled===true||stat.like.forbidden===true||stat.like.hidden===true},author:text(a.name),mid:id(a.mid),face:image(a.face),time:text(a.pub_time),text:text(d.desc?.text||opus?.summary?.text),url:dynId?'https://www.bilibili.com/opus/'+dynId:'',video:archive?feedMedia({...archive,duration:archive.duration_text,owner:{name:a.name,mid:a.mid}}):null,pictures:(opus?.pics||draw?.items||[]).slice(0,9).map(x=>image(x.url||x.src)).filter(Boolean),extraTitle:text(major.article?.title||major.common?.title||major.live_rcmd?.content&&'直播动态'||''),original:item.orig?{key:id(item.orig.id_str),author:text(item.orig.modules?.module_author?.name),text:text(item.orig.modules?.module_dynamic?.desc?.text||item.orig.modules?.module_dynamic?.major?.opus?.summary?.text),video:item.orig.modules?.module_dynamic?.major?.archive?feedMedia({...item.orig.modules.module_dynamic.major.archive,owner:{name:item.orig.modules?.module_author?.name,mid:item.orig.modules?.module_author?.mid}}):null}:null};}
 async function publicFeed(r){const index=Math.max(1,Number.parseInt(r.page,10)||1),pn=r.action==='recommend'?index:Math.min(500,index);let data;
  if(r.action==='popular'){data=await json('/x/web-interface/popular',{pn,ps:20});return {items:(data.list||[]).map(feedMedia),hasMore:!data.no_more&&data.list?.length>0};}
  const who=await readNav();
  if(r.action==='recommend'){data=await json('/x/web-interface/wbi/index/top/feed/rcmd',signed({version:1,feed_version:'V8',homepage_ver:1,ps:20,fresh_idx:pn,brush:pn,fresh_type:4},who));return {items:(data.item||[]).filter(x=>x.goto==='av'&&!x.is_ad&&!x.ad_info).map(feedMedia),hasMore:!!data.item?.length};}
  const keyword=text(r.keyword).trim().slice(0,100);if(!keyword)return {items:[],hasMore:false};data=await json('/x/web-interface/wbi/search/type',signed({search_type:'video',keyword,page:pn,page_size:20,order:['totalrank','click','pubdate','dm','stow'].includes(r.order)?r.order:'totalrank',platform:'pc',web_location:1430654},who));if(data.v_voucher)throw error('B站需要验证，请在原搜索页完成后重试','verify');return {items:(data.result||[]).map(feedMedia),total:count(data.numResults),hasMore:pn<Number(data.numPages)};
 }
 function privateMessagePreview(message){
  if(!message)return '';
  let body=message.content;
  if(typeof body==='string'){try{body=JSON.parse(body);}catch{return '';}}
  if(typeof body?.content==='string')return text(body.content);
  if(typeof body?.title==='string')return text(body.title);
  if(typeof body?.content?.title==='string')return text(body.content.title);
  return Number(message.msg_type)===2?'[图片]':'[消息]';
 }
 async function privateSessions(previous){
  const end=id(previous?.end);
  const data=await json('/session_svr/v1/session_svr/get_sessions',{
   session_type:1,group_fold:1,unfollow_fold:0,sort_rule:1,size:20,build:0,mobi_app:'web',
   ...(end?{end_ts:end}:{})
  },'https://api.vc.bilibili.com');
  const sessions=Array.isArray(data?.session_list)?data.session_list:[];
  const uids=[...new Set(sessions.filter(item=>Number(item.session_type)===1&&!item.account_info?.name).map(item=>id(item.talker_id)).filter(uid=>uid&&uid!=='0'))];
  const accounts=uids.length?await json('/x/polymer/pc-electron/v1/user/cards',{uids:uids.join(','),build:0,mobi_app:'web'}).catch(()=>null):null;
  const profiles=new Map(Object.values(accounts||{}).map(user=>[id(user?.mid),user]));
  const items=sessions.flatMap(item=>{
   const uid=id(item.talker_id),kind=Number(item.session_type);
   if(!uid||uid==='0'||![1,2].includes(kind))return [];
   const group=kind===2,user=profiles.get(uid),info=item.account_info;
   const target=group?'mygroups/fans'+uid:'mid'+uid;
   return [{
    key:kind+'-'+uid,
    author:text(group?item.group_name||'群聊':info?.name||user?.name||'B站用户'),
    face:image(group?item.group_cover:info?.pic_url||user?.face),
    text:privateMessagePreview(item.last_msg),
    time:Math.floor(Number(item.session_ts||0)/1000)||0,
    unread:Math.max(count(item.unread_count)||0,count(item.biz_msg_unread_count)||0),
    url:'https://message.bilibili.com/?native=1#/whisper/'+target
   }];
  });
  const cursor={end:id(sessions.at(-1)?.session_ts)};
  return {items,cursor,hasMore:!!data?.has_more&&!!cursor.end&&cursor.end!==end};
 }
 const commentId=value=>typeof value==='number'&&!Number.isSafeInteger(value)?'':id(value).replace(/^0+/,'');
 function notificationTarget(item,type){
  let web,native;
  try{
   if(item.uri){
    const url=new URL(item.uri,'https://www.bilibili.com');
    if(/^https?:$/.test(url.protocol)&&/(^|\.)bilibili\.com$/.test(url.hostname)){
     url.protocol='https:';
     web=url;
    }
   }
  }catch{}
  try{
   if(item.native_uri){
    const url=new URL(item.native_uri);
    if(url.protocol==='bilibili:'&&url.hostname==='video')native=url;
   }
  }catch{}
  if(!web&&native){
   const video=native.pathname.match(/^\/((?:BV[a-zA-Z0-9]+)|\d+)\/?$/)?.[1];
   if(video)web=new URL('/video/'+(/^\d+$/.test(video)?'av'+video:video),'https://www.bilibili.com');
  }
  const video=web?.hostname==='www.bilibili.com'?(web.pathname.match(/^\/(?:[a-z]{2,3}(?:-[a-z]{4})?\/)?video\/(BV[a-zA-Z0-9]+|av\d+)\/?$/i)?.[1]||''):'';
  const nativeRoot=commentId(native?.searchParams.get('comment_root_id'));
  const nativeReply=commentId(native?.searchParams.get('comment_secondary_id'));
  // The reply feed labels a new top-level video comment as a video item.
  const isComment=item.type==='reply'||(type==='reply'&&item.type==='video'&&!!nativeRoot);
  const reply=isComment?(nativeReply||commentId(type==='like'?item.item_id:item.source_id)||nativeRoot):'';
  const root=isComment?(nativeRoot||commentId(item.root_id)||reply):'';
  if(video){
   const page=commentId(native?.searchParams.get('page'));
   if(page&&page!=='1'&&!web.searchParams.has('p'))web.searchParams.set('p',page);
   if(reply)web.hash='reply'+reply;
  }
  return {video,reply,root,url:web?.href||'https://message.bilibili.com/?native=1#/'+(type==='reply'?'reply':type==='at'?'at':'love')};
 }
 function notificationItem(entry,type){
  const user=entry.user||entry.users?.[0]||{},item=entry.item||{};
  const target=notificationTarget(item,type),oid=commentId(item.subject_id),business=Number(item.business_id);
  const comment=oid&&target.reply&&target.root&&Number.isInteger(business)&&business>0&&business<1000&&type!=='like'?
   {oid,type:business,rpid:target.reply,root:target.root,liked:item.like_state===1,canLike:type==='reply'&&!item.hide_like_button,canReply:!item.hide_reply_button}:null;
  return {key:id(entry.id),author:text(user.nickname||'B站用户'),face:image(user.avatar),mid:id(user.mid),
   text:text(item.source_content||item.title||item.target_reply_content||item.root_reply_content||(type==='like'?'赞了你的内容':'')),
   time:text(entry.reply_time||entry.at_time||entry.like_time),quote:text(item.target_reply_content),
   context:comment&&type==='reply'?(target.root===target.reply?'评论了你':'回复了你'):'',
   title:text(item.title),cover:image(item.image),video:target.video,url:target.url,comment};
 }
 async function writeMessageComment(action,input){
  const oid=commentId(input.oid),rpid=commentId(input.rpid),type=Number(input.type);
  const liking=action==='messageCommentLike';
  const message=typeof input.message==='string'?input.message.trim():'';
  const root=commentId(input.root);
  if(!oid||!rpid||!Number.isInteger(type)||type<1||type>=1000||
     (liking?typeof input.liked!=='boolean':!root||!message||message.length>1000))throw error('评论操作参数无效','invalid');
  const csrf=document.cookie.match(/(?:^|;\s*)bili_jct=([0-9a-f]{32})(?:;|$)/i)?.[1];
  if(!csrf)throw error('请先登录 B站','auth');
  const fields=liking?{rpid,action:input.liked?1:0}:{message,root,parent:rpid,plat:1};
  const body=new URLSearchParams({oid,type,csrf,scene:'msg',from:'im-reply',build:0,mobi_app:'web',...fields});
  const response=await fetchAccount(base+'/x/v2/reply/'+(liking?'action':'add'),{
   method:'POST',credentials:'include',signal:AbortSignal.timeout(9000),body
  });
  if(!response.ok)throw error('评论操作失败，请稍后重试','network');
  const data=await response.json();
  if(data.code!==0)throw error(text(data.message)||'评论操作失败',data.code);
  return liking?{liked:input.liked}:{sent:true};
 }
 async function dynamicLike(dynamicId,liked){
  if(!/^[1-9]\d{0,19}$/.test(dynamicId||'')||typeof liked!=='boolean')throw error('动态编号无效','invalid');
  const csrf=document.cookie.match(/(?:^|;\s*)bili_jct=([0-9a-f]{32})(?:;|$)/i)?.[1];
  if(!csrf)throw error('请先登录 B站','auth');
  const url=base+'/x/dynamic/feed/dyn/thumb?'+new URLSearchParams({csrf});
  const response=await fetchAccount(url,{method:'POST',credentials:'include',signal:AbortSignal.timeout(9000),
   headers:{'Content-Type':'application/json'},body:JSON.stringify({dyn_id_str:dynamicId,up:liked?1:2})});
  if(!response.ok)throw error('点赞操作失败，请稍后重试','network');
  const result=await response.json();
  if(result.code!==0)throw error(text(result.message)||'点赞操作失败',result.code);
  return {liked};
 }
 async function readPersonalFeed(r,pn){
  let result;
  switch(r.action){
   case 'messages':{const type=['reply','at','like','system','whisper'].includes(r.type)?r.type:'reply';let data,items,cur;
    if(type==='whisper'){result=await privateSessions(r.cursor);break;}
    if(type==='system'){data=await json('/x/sys-msg/query_notify_list',{page_size:20,...(id(r.cursor?.id)?{cursor:id(r.cursor.id)}:{})},'https://message.bilibili.com');items=(Array.isArray(data)?data:[]).map(x=>{let body=x.content;try{body=JSON.parse(body).web||body;}catch{}return {key:id(x.id)||id(x.cursor),author:text(x.title||'系统通知'),text:plain(body),time:text(x.time_at),url:'https://message.bilibili.com/#/system'};});cur={id:id(data?.at(-1)?.cursor)};result={items,cursor:cur,hasMore:items.length===20&&!!cur.id&&cur.id!==r.cursor?.id};}
    else {const params={platform:'web',mobi_app:'web',build:0};if(id(r.cursor?.id)){params.id=id(r.cursor.id);params[type+'_time']=id(r.cursor?.time)||'0';}data=await json('/x/msgfeed/'+type,params);cur=(type==='like'?data.total?.cursor:data.cursor)||{};const raw=type==='like'?[...(pn===1?data.latest?.items||[]:[]),...(data.total?.items||[])]:data.items||[];items=raw.map(item=>notificationItem(item,type));result={items,cursor:{id:id(cur.id),time:id(cur.time)},hasMore:cur.is_end===false&&!!id(cur.id)&&id(cur.id)!==id(r.cursor?.id)};}break;}
   case 'dynamic':{const type=['all','video','article'].includes(r.type)?r.type:'all',offset=/^[0-9_]*$/.test(String(r.offset||''))?String(r.offset||'').slice(0,100):'';const data=await json('/x/polymer/web-dynamic/v1/feed/all',{type,offset,features:'itemOpusStyle,listOnlyfans,opusBigCover,onlyfansVote,decorationCard,onlyfansAssetsV2,forwardListHidden,ugcDelete,onlyfansQaCard,commentsNewVersion,avatarAutoTheme,sunflowerStyle,cardsEnhance,eva3CardOpus,eva3CardVideo,eva3CardComment,eva3CardVote,eva3CardUser'});result={items:(data.items||[]).map(dynamicItem).filter(x=>x.key),offset:text(data.offset),hasMore:!!data.has_more&&String(data.offset)!==offset};break;}
   case 'history':{const max=id(r.cursor?.max)||'0',view_at=id(r.cursor?.view_at)||'0',data=await json('/x/web-interface/history/cursor',{type:'archive',ps:20,max,view_at});const items=(data.list||[]).map(item=>media({...item,bvid:item.history?.bvid||item.bvid,aid:item.history?.oid||item.aid}));const cursor={max:id(data.cursor?.max)||'0',view_at:id(data.cursor?.view_at)||'0'};result={items,page:pn,total:null,cursor,hasMore:items.length===20&&cursor.max!=='0'&&(cursor.max!==max||cursor.view_at!==view_at)};break;}
  }
  return result;
 }
 async function verifiedAccountResult(mid,result){
  const current=await account();
  if(!current||id(current.mid)!==mid)throw error('登录账号已变化，请刷新个人中心','account-changed');
  return {...result,mid};
 }
 async function personalFeed(r,pn){
  const cookies=accountCookies();
  const access=account(cookies);
  // For a known session, let the read-only feed request and account validation overlap.
  const pending=cookies.uid?readPersonalFeed(r,pn).then(data=>({data}),failure=>({failure})):null;
  const who=await access;
  if(!who)throw error('请先登录 B站','auth');
  const mid=id(who.mid);
  if(cookies.uid&&cookies.uid!==mid)throw error('登录账号已变化，请刷新列表','account-changed');
  if(!pending)return verifiedAccountResult(mid,await readPersonalFeed(r,pn));
  const {data,failure}=await pending;
  if(failure)throw failure;
  return verifiedAccountResult(mid,data);
 }
 async function handle(r){if(['recommend','popular','search'].includes(r.action))return publicFeed(r);if(r.action==='folderVideoStatus'||r.action==='messageVideoCover')return videoInfo(String(r.video||''));if(r.action==='messageCommentLike'||r.action==='messageCommentReply')return writeMessageComment(r.action,r);if(r.action==='dynamicLike')return dynamicLike(id(r.dynamicId),r.liked);const pn=Math.min(500,Math.max(1,Number.parseInt(r.page,10)||1));if(['messages','dynamic','history'].includes(r.action))return personalFeed(r,pn);const who=await account();if(!who){if(r.action==='summary')return{loggedIn:false};throw error('请先登录 B站','auth');}const mid=id(who.mid);let result;
  switch(r.action){
   case 'summary':{const includeFolders=r.includeFolders!==false;const [stat,folders]=await Promise.allSettled([json('/x/web-interface/nav/stat'),includeFolders?listFolders(mid,1):null]);result={loggedIn:true,account:{mid,name:text(who.uname),face:image(who.face),level:count(who.level_info?.current_level),coins:count(who.money),experience:count(who.level_info?.current_exp),nextExperience:count(who.level_info?.next_exp)},stats:stat.status==='fulfilled'?{dynamic:count(stat.value.dynamic_count),following:count(stat.value.following),fans:count(stat.value.follower)}:null,statsError:stat.status!=='fulfilled',folders:folders.status==='fulfilled'?folders.value:null,foldersError:folders.status!=='fulfilled'};break;}
   case 'folders':result=await listFolders(mid,pn);break;
   case 'folderActivity':{
    const ids=[...new Set((Array.isArray(r.folderIds)?r.folderIds.slice(0,4):[]).map(id).filter(Boolean))];
    const activity=await Promise.all(ids.map(async folderId=>{
     try{
      const data=await listFolderMedia(folderId,1,1);
      const latest=count(data?.medias?.[0]?.fav_time);
      return [folderId,latest??(data?.info?.media_count===0?0:null)];
     }catch{return [folderId,null];}
    }));
    result={activity:Object.fromEntries(activity)};
    break;
   }
   case 'folder':case 'season':{const resource=id(r.folderId);if(!resource)throw error('收藏内容不存在','invalid');const season=r.action==='season',data=season?await json('/x/space/fav/season/list',{season_id:resource,pn,ps:20}):await listFolderMedia(resource,pn,20);result={...pageData(data,pn,(data.medias||[]).map(season?media:favoriteMedia),data.info?.media_count),title:text(data.info?.title||'收藏内容')};break;}
   case 'subscriptions':{const data=await json('/x/v3/fav/folder/collected/list',{up_mid:mid,pn,ps:20,platform:'web'});result=pageData(data,pn,(data.list||[]).map(folder).filter(x=>x.id));break;}
   case 'later':{const data=await json('/x/v2/history/toview/web',signed({pn,ps:20,viewed:0,key:'',asc:false,need_split:true,web_location:'333.881'},who));result=pageData(data,pn,(data.list||[]).map(media));break;}
   case 'following':case 'fans':{const data=await json(r.action==='following'?'/x/relation/followings':'/x/relation/fans',{vmid:mid,pn,ps:20,order:'desc'});result=pageData(data,pn,(data.list||[]).map(item=>({mid:id(item.mid),name:text(item.uname),face:image(item.face),sign:text(item.sign)})).filter(x=>x.mid),data.total);break;}
  }
  return verifiedAccountResult(mid,result);
 }
 document.addEventListener('bili-mobile-account-request',async event=>{let r;try{r=JSON.parse(event.detail);}catch{return;}if(!r||typeof r.id!=='string'||r.id.length>100||!allowed.has(r.action))return;const requestKey=r.action==='folderVideoStatus'||r.action==='messageVideoCover'?r.action+':'+String(r.video||''):r.action==='messageCommentLike'||r.action==='messageCommentReply'?JSON.stringify([r.action,r.oid,r.type,r.rpid,r.root,r.liked,typeof r.message==='string'?r.message.slice(0,1001):null]):r.action==='dynamicLike'?r.action+':'+id(r.dynamicId)+':'+String(r.liked):[r.keyword,r.order,r.type,r.offset,r.action==='summary'&&r.includeFolders===false?'no-folders':''].map(x=>String(x||'')).join('|')+':'+r.action+':'+String(r.page||1)+':'+String(r.folderId||'')+':'+String(r.cursor?.max||'0')+':'+String(r.cursor?.view_at||'0')+':'+id(r.cursor?.end)+':'+id(r.cursor?.id)+':'+id(r.cursor?.time)+(r.action==='folderActivity'?':'+(Array.isArray(r.folderIds)?r.folderIds.slice(0,4).map(id).join(','):''):'');const reply=(ok,data,e)=>document.dispatchEvent(new CustomEvent('bili-mobile-account-result',{detail:JSON.stringify({id:r.id,ok,data,code:e?.code||'api',message:e?.message||''})}));let job=busy.get(requestKey);if(!job){job=handle(r).finally(()=>busy.delete(requestKey));busy.set(requestKey,job);}try{reply(true,await job);}catch(e){reply(false,null,e);}});
})();



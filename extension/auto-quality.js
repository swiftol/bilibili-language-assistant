(() => {
 if(!document.getElementById('bili-dual-native'))return;
 const preference='bili-auto-highest-quality';
 const group=document.createElement('div');
 group.id='player-playback-settings';
 group.dataset.playerPane='subtitles';
 const heading=document.createElement('h4');heading.textContent='播放设置';group.append(heading);
 const label=document.createElement('label');
 const toggle=document.createElement('input');
 toggle.type='checkbox';
 toggle.id='bili-auto-highest-quality';
 toggle.checked=localStorage.getItem(preference)==='on';
 label.append(toggle,' 开播前自动选择最高可用画质');
 group.append(label);
 function mount(){
  if(group.isConnected)return;
  const root=document.getElementById('bili-dual-native')?.shadowRoot;
  const section=root?.querySelector('section');
  if(!section)return;
  group.hidden=root.querySelector('[data-player-tab="subtitles"][aria-selected="false"]')!==null;
  section.append(group);
 }

 const nativeVideo='.bpx-player-container video';
 const started=()=>[...document.querySelectorAll(nativeVideo)].some(video=>video.readyState>=2||video.currentTime>0||!video.paused);
 const menuSelector='.bpx-player-ctrl-quality';
 const itemSelector='.bpx-player-ctrl-quality-menu-item[data-value]';
 const currentVideo=()=>(location.pathname+'?p='+(new URLSearchParams(location.search).get('p')||'1')+'|'+(globalThis.BiliWatchLaterRoute?.videoId()||''));
 let route='',manual=false,decided=false,applying=false,loaded=false;
 let account=null,accountRequest=null,accountChecked=0;

 async function checkAccount(){
  const now=Date.now();
  if(accountRequest||now-accountChecked<(account?300000:8000))return;
  accountChecked=now;
  const requestedRoute=route;
  const request=fetch('https://api.bilibili.com/x/web-interface/nav',{credentials:'include',signal:AbortSignal.timeout(5000)})
   .then(r=>r.json()).then(({code,data})=>{
    if(code!==0||request!==accountRequest||requestedRoute!==currentVideo()||typeof data?.isLogin!=='boolean')return;
    account={login:data.isLogin,vip:(data.vip?.status??data.vipStatus)===1,due:Number(data.vip?.due_date??data.vipDueDate)||0};
   }).catch(()=>{}).finally(()=>{if(accountRequest===request)accountRequest=null;});
  accountRequest=request;
 }

 function resetRoute(){
  const next=currentVideo();
  if(next===route)return;
  route=next;
  manual=false;
  decided=false;
  loaded=started();
  account=null;accountRequest=null;accountChecked=0;
 }
 function available(item){
  if(item.matches('[disabled],[aria-disabled="true"],.bpx-state-disabled,.disabled'))return false;
  const badge=item.querySelector('.bpx-player-ctrl-quality-badge,.bpx-player-ctrl-quality-badge-bigvip,.bpx-player-ctrl-quality-badge-needlogin');
  if(Number(item.dataset.value)>80||badge?.matches('.bpx-player-ctrl-quality-badge-bigvip')||badge?.textContent.includes('大会员'))
   return account?.login===true&&account.vip&&(!account.due||account.due>Date.now());
  if(badge?.matches('.bpx-player-ctrl-quality-badge-needlogin')||badge?.textContent.includes('登录'))return account?.login===true;
  return !badge;
 }
 function tick(){
  mount();
  resetRoute();
  if(!toggle.checked||manual||decided||(!/\/video\//.test(location.pathname)&&!globalThis.BiliWatchLaterRoute?.videoId()))return;
  const menus=[...document.querySelectorAll(menuSelector)];
  const menu=menus.find(el=>el.closest('.bpx-player-container')?.querySelector('video')?.getClientRects().length)
   ||menus.find(el=>el.getClientRects().length)
   ||menus.find(el=>el.querySelector(itemSelector));
  if(loaded||started()){loaded=true;decided=true;return;}
  if(!menu?.closest('.bpx-player-container')?.querySelector('video'))return;
  const options=[...(menu?.querySelectorAll(itemSelector)||[])].filter(el=>Number(el.dataset.value)>0);
  if(!options.length)return;
  if(options.some(el=>Number(el.dataset.value)>80||el.querySelector('.bpx-player-ctrl-quality-badge,.bpx-player-ctrl-quality-badge-bigvip,.bpx-player-ctrl-quality-badge-needlogin'))){
   checkAccount();
   if(!account&&accountRequest)return;
  }
  const best=options.filter(available).sort((a,b)=>Number(b.dataset.value)-Number(a.dataset.value))[0];
  if(loaded||started())return;
  if(!best)return;
  decided=true;
  if(best.classList.contains('bpx-state-active'))return;
  applying=true;
  try{best.click();}finally{applying=false;}
 }
 for(const type of ['loadeddata','playing'])document.addEventListener(type,event=>{
  if(!event.target.matches?.(nativeVideo))return;
  resetRoute();loaded=true;
 },true);
 document.addEventListener('click',event=>{
  if(applying||!event.isTrusted||!event.target.closest?.(menuSelector+' '+itemSelector))return;
  resetRoute();
  manual=true;
 },true);
 toggle.onchange=()=>{
  localStorage.setItem(preference,toggle.checked?'on':'off');
  manual=false;
  decided=false;
  tick();
 };
 tick();
 setInterval(()=>{if(!group.isConnected||(!document.hidden&&toggle.checked))tick();},600);
})();

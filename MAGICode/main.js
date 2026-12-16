'use strict';
const $=q=>document.querySelector(q), all=q=>[...document.querySelectorAll(q)];
const cfg=window.PROJECT;
let zh=false;
const t=(en,cn)=>zh?cn:en;
const svg=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const asset=id=>'assets/'+id+'.webp';
const methodSource=()=>zh?'pipeline_cn':'pipeline';
const figureAsset=id=>id==='pipeline_cn'?'assets/pipeline_cn.svg':asset(id);
const img=(id,desc)=>'<img loading="lazy" src="'+asset(id)+'" alt="'+desc+'">';
function pressed(selector,fn){all(selector).forEach((b,i)=>b.setAttribute('aria-pressed',String(fn(b,i))))}
function choices(arr,key){return arr.map((a,i)=>'<button data-i="'+i+'" aria-pressed="'+(i===key)+'">'+t(...a)+'</button>').join('')}
function toggleNav(open){$('#nav').classList.toggle('open',open);$('#hamburger').setAttribute('aria-expanded',open)}
$('#hamburger').onclick=()=>toggleNav(!$('#nav').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#hamburger'))toggleNav(false)});
function active(){
 let id='overview';for(const n of ['harness','dataset','bench'])if($('#'+n).getBoundingClientRect().top<134)id=n;
 if(window.innerHeight+scrollY>=document.documentElement.scrollHeight-2)id='bench';
 all('nav a').forEach(a=>{const cur=a.hash==='#'+id;a.classList.toggle('active',cur);if(cur)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current')})
}
window.addEventListener('scroll',active,{passive:true});active();
function link(parent,url,en,cn,icon){
 if(!url)return;const a=document.createElement('a');a.href=url;a.className='alink';a.innerHTML=svg(icon)+'<span data-zh="'+cn+'">'+en+'</span>';$(parent).append(a)
}
if(cfg.affiliation){
 const line=document.createElement('p');
 line.className='affiliation';
 line.textContent=cfg.affiliation;
 $('#authors').append(line)
}
link('#abstract',cfg.paper,'Paper','论文','doc');
if(cfg.repository){
 const repo=$('#repo-link');
 repo.href=cfg.repository;
 repo.hidden=false
}
if(cfg.dataset){
 const dataset=$('#dataset-link');
 dataset.href=cfg.dataset;
 dataset.removeAttribute('aria-disabled');
 const label=dataset.querySelector('span');
 label.textContent='Dataset';
 label.dataset.zh='数据集'
}
link('#dataset',cfg.dataset,'Dataset','获取数据集','layers');link('#bench',cfg.benchmark,'Benchmark','评测入口','layers');
// Decode the offline copy only on the first play gesture.
function offlineFilm(parts){
 const chunks=[];
 for(const part of parts){
  const encoded=part.textContent;
  if(Uint8Array.fromBase64)chunks.push(Uint8Array.fromBase64(encoded));
  else{
   const raw=atob(encoded), bytes=new Uint8Array(raw.length);
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
   chunks.push(bytes)
  }
  part.remove()
 }
 return URL.createObjectURL(new Blob(chunks,{type:'video/mp4'}))
}
if(cfg.video){
 const v=$('#film video'),start=$('#film-start'),link=$('#film-link');
 v.poster=$('.film-part')?asset('film_poster'):cfg.poster;
 $('#film').hidden=link.hidden=false;
 $('#film-start time').textContent=cfg.duration||'';
 $('#film-start time').hidden=!cfg.duration;
 if(cfg.subtitles){
  const tr=document.createElement('track');
  Object.assign(tr,{kind:'subtitles',label:'简体中文',srclang:'zh',src:cfg.subtitles,default:zh});
  v.append(tr)
 }
 const offline=!!$('.film-part');
 const online=!offline && location.protocol.startsWith('http') && !!cfg.stream;
 const native=online && !!v.canPlayType('application/vnd.apple.mpegurl');
 const mse=online && window.Hls?.isSupported();
 const choices=all('#film-quality button');
 let quality=(mse||native)?'auto':'720', player=null, pending=null;
 function markQuality(value){
  quality=value;
  for(const b of choices)b.setAttribute('aria-pressed',String(b.dataset.resolution===quality));
 }
 function resume(){
  v.play().catch(()=>{if(v.error)start.hidden=false});
 }
 function state(){
  return pending||{time:v.currentTime,playing:!v.paused&&!v.ended,rate:v.playbackRate};
 }
 function load(request, fallback=false){
  pending=request;
  if(player){player.destroy();player=null}
  v.onloadedmetadata=()=>{
   if(Math.abs(v.currentTime-request.time)>.4)v.currentTime=Math.min(request.time,v.duration);
   v.playbackRate=request.rate;
   v.onloadedmetadata=null;
   pending=null;
  };
  const streaming=!fallback && quality!=='1080' && (mse||native);
  function recover(){
   const saved=state();
   markQuality('720');
   load(saved,true);
  }
  v.onerror=streaming?recover:()=>{start.hidden=false};
  v.preload='auto';
  if(streaming && mse){
   const h=new Hls({startPosition:request.time,startLevel:quality==='auto'?0:1,
    maxBufferLength:20,maxMaxBufferLength:26,maxBufferSize:3500000,backBufferLength:12,capLevelToPlayerSize:false,enableWorker:true});
   player=h;
   h.on(Hls.Events.ERROR,(_,data)=>{if(data.fatal&&player===h)recover()});
   h.on(Hls.Events.MANIFEST_PARSED,()=>{if(quality==='720')h.loadLevel=1});
   h.loadSource(cfg.stream+'master.m3u8');
   h.attachMedia(v);
  }else{
   v.src=offline?offlineFilm(all('.film-part')):streaming?
     cfg.stream+(quality==='auto'?'master':'720')+'.m3u8':
     quality==='1080'||!cfg.preview720?cfg.video:cfg.preview720;
   if(request.time)v.currentTime=request.time;
  }
  if(request.playing)resume();
 }
 if(!offline && cfg.preview720){
  $('#film-quality').hidden=false;
  $('#film').classList.add('has-quality');
  $('[data-resolution="auto"]').hidden=!native&&!mse;
  markQuality(quality);
  for(const b of choices)b.onclick=()=>{
   if(quality===b.dataset.resolution)return;
   markQuality(b.dataset.resolution);
   if(player&&quality!=='1080'){
    player.nextLevel=quality==='720'?1:-1;
   }else if(v.hasAttribute('src')||pending)load(state());
  };
 }
 function playFilm(){
  start.hidden=true;
  v.controls=true;
  v.focus({preventScroll:true});
  if(!v.hasAttribute('src')||v.error)load({time:0,rate:1,playing:true});
  else resume();
 }
 start.onclick=playFilm;
 link.onclick=e=>{if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)playFilm()}
}
const views=[[19,'Living room','客厅'],[16,'Sofa & table','沙发与茶几'],[14,'TV wall','电视墙'],[10,'Dining area','餐区']];
// Keep old cached room images out of a new comparison. Offline assets are already embedded.
const roomVersions={
 "highlight10": "9c58b0a38d",
 "highlight14": "32ee010917",
 "highlight16": "3ca24ce7eb",
 "highlight19": "54e810a040",
 "left10": "ea4754a139",
 "left14": "e8632adddb",
 "left16": "1849d8c6d3",
 "left19": "1273720424",
 "right10": "5f5756ec38",
 "right14": "abe45589e0",
 "right16": "68642816d4",
 "right19": "7c3b479318"
};
function roomAsset(id){
 const url=asset(id);
 return roomVersions[id] && !url.startsWith('data:') ? url+'?v='+roomVersions[id] : url
}
const startView=new URLSearchParams(location.search).get('view');
let view=0,mode=['renders','original','highlight'].includes(startView)?'color':'reveal';
const slider=$('#slider'),box=$('#compare'),viewer=$('#viewer');
const highlight=$('#highlight'),layer=$('#highlight-layer'),output=$('#out');
let highlighted=startView==='highlight',previousSplit=slider.value;
if(startView==='original')slider.value='100';
if(highlighted)slider.value='0';
function updateHighlight(){
 // Both images must belong to the current viewpoint before revealing the overlay.
 const ready=layer.complete && layer.naturalWidth && output.complete && output.naturalWidth;
 layer.style.visibility=ready?'visible':'hidden';
 const lit=highlighted && !!ready;
 box.classList.toggle('lit',lit);
 highlight.setAttribute('aria-pressed',String(highlighted));
 $('#program-label').textContent=lit?t('MAGICode assets','MAGICode 重建资产'):
  mode==='wire'?t('Program mesh','程序网格'):t('Program render','代码重建');
 output.alt=t(views[view][1],views[view][2])+' · '+(lit?t('Rebuilt assets highlighted in blue','蓝色标出重建资产'):$('#program-label').textContent);
}
layer.onload=output.onload=updateHighlight;
highlight.onclick=()=>{
 if(!highlighted){
  previousSplit=slider.value;
  slider.value='0'
 }else slider.value=previousSplit;
 highlighted=!highlighted;
 updateHighlight();divide()
};
function divide(){
 let x=+slider.value;box.style.setProperty('--split',x+'%');
 slider.setAttribute('aria-valuetext',x+'% '+t('source','原件'));
 $('.left').style.opacity=x<14?0:1;$('.right').style.opacity=x>86?0:1
}
slider.oninput=()=>{
 if(highlighted)previousSplit=slider.value;
 divide()
};
function updateView(){
 const [i,en,cn]=views[view];$('#in').src=roomAsset((mode==='color'?'left':'source')+i);
 output.src=roomAsset((mode==='wire'?'wire':'right')+i);
 layer.src=roomAsset('highlight'+i);
 $('#viewname').textContent=t(en,cn);
 $('#source-label').textContent=mode==='color'?t('Original render','原始渲染'):t('Source mesh','原始网格');
 updateHighlight();
 $('#in').alt=t(en,cn)+' · '+$('#source-label').textContent;
 pressed('#modes button',b=>b.dataset.mode===mode);pressed('.dots button',(_,i)=>i===view);divide()
}
views.forEach(([id,en,cn],i)=>{const b=document.createElement('button');b.setAttribute('aria-label',en+' / '+cn);b.onclick=()=>{view=i;updateView()};$('#dots').append(b)});
$('#prev').onclick=()=>{view=(view+views.length-1)%views.length;updateView()};
$('#nextview').onclick=()=>{view=(view+1)%views.length;updateView()};
all('#modes button').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;updateView()});
function expand(){
 const on=viewer.classList.toggle('expanded');$('#fullscreen').innerHTML=svg(on?'close':'expand');$('#fullscreen').setAttribute('aria-pressed',on);
 $('#fullscreen').setAttribute('aria-label',on?t('Close','关闭'):t('Enlarge comparison','放大对照'));
 all('header,main>section:not(#overview),.intro,footer').forEach(x=>x.inert=on);$('#fullscreen').focus({preventScroll:true});
}
$('#fullscreen').onclick=expand;
document.addEventListener('keydown',e=>{if(e.key==='Escape'){toggleNav(false);if(viewer.classList.contains('expanded'))expand()}});
// Coordinates refer to the aspect-preserving reference grid for Figure 3.1.
// Each viewport shows part of the same full-resolution paper figure.
const overview=[
 [[1,31,483,218], 'Prepare the input','准备输入',
 'Six gray renders show shape along the main axes. Two color views and measured material properties capture appearance. A shared map marks the seat and frame as M000 and M001.',
 '沿三个坐标轴的正反方向渲染六张灰模图，观察形状。两张彩图和实测材质属性提供外观信息。区域图把椅壳标为 M000，金属框架标为 M001。'],
 [[504,31,233,218],'Build shape and materials','分别构造形状和材质',
 'The geometry agent builds the shell and frame. In parallel, the material agent uses the same region map to reproduce the wood finish of the shell and the dark metal of the frame.',
 '几何智能体构造椅壳和框架。与此同时，材质智能体依据相同的区域图，为椅壳还原木纹，为框架生成深色金属材质。'],
 [[758,31,451,218],'Bind and run','绑定并执行',
 'The executor matches each surface to its material by region ID. Faces labeled M000 receive wood, and M001 receives metal. Blender runs the assembled script to rebuild the chair.',
 '执行器按区域编号把材质赋给新生成的面。标为 M000 的椅壳用木材，标为 M001 的框架用金属。随后 Blender 运行合并后的脚本，重建整把椅子。'],
 [[1227,31,425,218],'Compare and export','对照与导出',
 'Compare the source and reconstruction from the same viewpoints. If the finish differs, the material agent can revise it. Once the checks pass, export the standalone script and its 3D asset.',
 '在相同机位对照原件与重建结果。若木纹或金属外观有偏差，可交回材质智能体修订。检查通过后导出独立脚本和三维资产。']
];
const construction=[
 [[667,321,479,392],'Query geometry on demand','按需查询几何信息',
 'Overall dimensions and axes establish scale. The agent inspects local connections and measures sections of a representative part. It reuses the results across repeated parts, taking extra measurements only where they differ.',
 '先用整体尺寸和坐标轴确定尺度与方向，再按区域查看局部结构。遇到重复构件时，智能体可以先量一个代表构件的截面，只在形状有差异的地方补充查询。'],
 [[1171,321,474,392],'Encode relationships between parts','用代码表达部件关系',
 'The program lofts a continuous shell through a sequence of profiles. It reuses parameters for the leg pair and locates the footrest endpoints relative to those legs.',
 '程序沿一组截面放样，生成连成一体的座面和靠背。成对的椅腿共用尺寸参数，脚踏两端的位置由椅腿的位置决定。'],
 [[671,722,972,144],'Check, revise and rerun','检查、修订并重新执行',
 'Blender runs the script and checks the mesh and region IDs. Matched gray renders help reveal geometry errors, such as a gap between a rail and a leg. The agent revises the program and runs the checks again.',
 '在 Blender 中执行脚本，检查网格和区域编号。同机位灰模对照可以暴露脚踏与椅腿之间的缝隙等几何问题。智能体根据错误修订程序，再次运行检查。']
 ];
let storyStep=0,constructionStep=0;
function viewport(el,[x,y,w,h]){
 const source=methodSource();
 if(el.dataset.source!==source){
  el.querySelector('img').src=figureAsset(source);
  el.dataset.source=source;
 }
 const img=el.querySelector('img');el.style.aspectRatio=w+'/'+h;el.style.setProperty('--portion-ratio',w/h);
 Object.assign(img.style,{left:(-100*x/w)+'%',top:(-100*y/h)+'%',width:(100*1660/w)+'%'});
}
const narrow=matchMedia('(max-width: 840px)');
function mapView(){
 const box=$('#overview-map'),[rect,en,cn]=overview[storyStep];
 const frame=narrow.matches?rect:[0,0,1660,277];
 viewport(box,frame);
 // Keep the paper figure intact. Position the page labels in its reference grid.
 const [fx,fy,fw,fh]=frame;
 function label(selector,x,y,w,h){
  const el=box.querySelector(selector);
  el.hidden=x<fx||x+w>fx+fw;
  Object.assign(el.style,{left:100*(x-fx)/fw+'%',top:100*(y-fy)/fh+'%',width:100*w/fw+'%',height:100*h/fh+'%'});
 }
 label('.map-title',17,5,216,22);
 label('.map-code',516,119,207,19);
 const [x,y,w,h]=rect;
 Object.assign($('.map-zone').style,{left:x/16.6+'%',top:100*y/277+'%',width:w/16.6+'%',height:100*h/277+'%'});
 box.querySelector('img').alt=narrow.matches?t(en,cn):t('Shared region IDs connect geometry and material generation before Blender execution and appearance checks.','几何与材质分支用区域编号建立对应，随后执行脚本并检查外观。');
}
narrow.addEventListener('change',mapView);
function tell(i){
 storyStep=i;mapView();
 pressed('#story button',(_,j)=>j===i);
 $('#story p').textContent=t(...overview[i].slice(3));
}
function explain(i){
 constructionStep=i;
 const [rect,en,cn]=construction[i],name=t(en,cn);
 const zoom=i===2;
 $('.guide').classList.toggle('verify-view',zoom);
 $('.diagram').dataset.open=zoom?'verification':'figures';
 $('#detail').dataset.area='c'+i;
 // The verification and feedback paths form a single continuous loop.
 viewport($('#detail'),rect);
 $('#detail img').alt=name;
 $('#panel-id').textContent=name+(zoom?t(' · Enlarge',' · 点击放大'):'');
 $('#detail').parentElement.setAttribute('aria-label',(zoom?t('Enlarge verification loop','放大验证回路'):t('Open full method figure','打开完整方法图'))+' · '+name);
 all('#explain button').forEach((b,k)=>{b.setAttribute('aria-expanded',k===i);b.querySelector('span').hidden=i!==k});
}
function guide(){
 $('#explain').innerHTML=construction.map(([,en,cn,a,b],i)=>'<button aria-controls="detail"><b><em>0'+(i+1)+'</em>'+t(en,cn)+'</b><span>'+t(a,b)+'</span></button>').join('');
 all('#explain button').forEach((b,i)=>b.onclick=()=>{
  explain(i);
  const guide=$('.guide'),top=guide.getBoundingClientRect().top;
  if(top<$('header').offsetHeight)guide.scrollIntoView({block:'start',behavior:'instant'});
 });
 explain(constructionStep);
}
function method(){
 $('#story').innerHTML='<div>'+overview.map(([,en,cn],i)=>'<button aria-controls="story-text"><i>'+(i+1)+'</i>'+t(en,cn)+'</button>').join('')+'</div><p aria-live="polite" id="story-text"></p>';
 all('#story button').forEach((b,i)=>b.onclick=()=>tell(i));
 tell(storyStep);guide();showQueries();
}
all('.result-options button').forEach(button=>button.onclick=()=>{
 pressed('.result-options button',b=>b===button);
 all('.result-view').forEach(panel=>panel.hidden=panel.id!==button.getAttribute('aria-controls'))
});
function setupGallery(){
 const items=[
  ['F22375_front','Sofa','沙发'],['F18164','Rattan stool','藤凳'],['F32941','Coffee tables','组合茶几'],
  ['F13251','Plant','盆栽'],['F00792','Cabinet','柜子'],['F26393','Lantern','灯笼'],
  ['F01674','Leather sofa','皮沙发'],['F21804','Display shelves','展示柜'],['gallery_02_chair','Lounge chair','休闲椅'],
  ['F00046','Round coffee table','圆茶几'],['F18544','Bookcase','书柜'],['F05203','Tubular frame chair','金属管椅'],
  ['F04661','Sideboard','边柜'],['F05558','Recliner','躺椅'],['gallery_04_shelf','Magazine rack','杂志架'],
  ['F07798','Woven armchair','编织扶手椅'],['F11973','Stepped cabinet','阶梯柜'],['F05918','Wooden lounge chair','木质休闲椅']
 ];
 const view=$('.gallery'),strip=$('.strip'),toggle=$('#autoplay');
 strip.style.setProperty('--count',items.length);
 // The second copy fills the viewport while the first moves past its left edge.
 for(const copy of [false,true])for(const [id] of items){
  const el=new Image();el.loading='lazy';el.fetchPriority='low';el.alt='';el.src=asset(id);el.draggable=false;
  if(copy)el.setAttribute('aria-hidden','true');
  strip.append(el)
 }
 const duration=items.length*4500;
 const motion=strip.animate([{transform:'translateX(0)'},{transform:'translateX(-50%)'}],{duration,iterations:Infinity});
 motion.pause();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let paused=reduced.matches,visible=false,hover=false,drag=null;
 function update(){
  if(visible&&!paused&&!hover&&!drag)motion.play();else motion.pause();
  toggle.title=paused?t('Play carousel','播放轮播'):t('Pause carousel','暂停轮播');
  toggle.setAttribute('aria-label',toggle.title);
  toggle.querySelector('path').setAttribute('d',paused?'M7 5L18 12L7 19Z':'M9 5v14M15 5v14')
 }
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update()}).observe(view);
 reduced.addEventListener('change',()=>{paused=reduced.matches;update()});
 toggle.onclick=()=>{paused=!paused;update()};
 view.onpointerenter=e=>{if(e.pointerType==='mouse'){hover=true;update()}};
 view.onpointerleave=()=>{hover=false;update()};
 view.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  drag={id:e.pointerId,x:e.clientX,time:motion.currentTime};
  view.setPointerCapture(e.pointerId);update()
 };
 function seek(time){motion.currentTime=((time%duration)+duration)%duration}
 view.onpointermove=e=>{
  if(drag?.id===e.pointerId)seek(drag.time+(drag.x-e.clientX)*duration/(strip.getBoundingClientRect().width/2))
 };
 view.onlostpointercapture=()=>{drag=null;update()};
 view.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();seek(motion.currentTime+(e.key==='ArrowRight'?1:-1)*duration/items.length)
 };
 return ()=>{
  view.setAttribute('aria-label',t('Furniture examples. Use the left and right arrow keys to browse.','家具样例，可用左右方向键浏览'));
  items.forEach(([,en,cn],i)=>strip.children[i].alt=t(en,cn));update()
 }
}
const galleryLanguage=setupGallery();
const metricButtons=all('#criteria button');
function showMetric(selected){
 for(const button of metricButtons){
  const active=button===selected;
  button.setAttribute('aria-expanded',active);
  document.getElementById(button.getAttribute('aria-controls')).hidden=!active;
 }
 if(selected){
  const panel=document.getElementById(selected.getAttribute('aria-controls'));
  if(panel.getBoundingClientRect().bottom>innerHeight)
   selected.closest('.metric-picker').scrollIntoView({block:'start'});
 }
}
metricButtons.forEach(button=>button.onclick=()=>showMetric(button.getAttribute('aria-expanded')==='true'?null:button));
$('.metric-picker').addEventListener('keydown',e=>{
 if(e.key==='Escape'){
  const active=$('#criteria [aria-expanded=true]');
  if(active){showMetric(null);active.focus()}
 }
});
const modal=$('#modal'),content=$('#content');
function openModal(kind){
 if(kind==='verification'){
  $('#mt').textContent=t('Verification and Refinement','几何验证与反馈修订');
  content.innerHTML='<div class="loop-scroll" tabindex="0"><div class="portion"><img alt=""></div></div><div class="loop-actions"><span class="note"></span><button class="alink" type="button">'+t('Full method figure','完整方法图')+' ↗</button></div>';
  viewport($('.loop-scroll .portion'),construction[2][0]);
  $('.loop-scroll img').alt=t(...construction[2].slice(1,3));
  $('.loop-actions .note').textContent=t('Scroll horizontally to follow the loop.','左右滑动查看完整回路。');
  $('.loop-actions button').onclick=()=>{modal.close();openModal('figures')};
 }else if(kind==='code'){
  $('#mt').textContent=t('Blender Python Example','Blender 程序示例');
  content.innerHTML='<p>'+t('Run this script in an empty Blender scene to build the geometry shown in the query examples. The walnut and brushed bronze finishes are separate from this script.','在空白 Blender 场景中运行这份程序，可生成查询示例中的吧椅几何。脚本只包含几何构造，不包含胡桃木和拉丝青铜材质。')+'</p><div class="tool"><span>stool.py</span><button id="copy">'+t('Copy code','复制代码')+'</button><a download href="assets/stool.py">'+t('Download .py','下载 .py')+' ↓</a></div><pre tabindex="0"></pre>';
  for(const l of window.STOOL.trimEnd().split('\n')){
   const c=document.createElement('code');
   const chunks=l.split(/(\b(?:from|import|if|in|not|elif|else|def|return|for|class|and|or|None|True|False)\b|\b[a-zA-Z_]\w*(?=\())/g);
   chunks.forEach((str,i)=>{if(i%2){const token=document.createElement('span');token.className=chunks[i+1]?.startsWith('(')?'fn':'key';token.textContent=str;c.append(token)}else c.append(str)});
   $('pre').append(c)
  }
  $('#copy').onclick=async e=>{const b=e.target;let ok=false;try{await navigator.clipboard.writeText(window.STOOL);ok=true}catch{const s=window.getSelection();const field=document.createElement('textarea');field.value=window.STOOL;field.style.position='absolute';field.style.opacity=0;content.append(field);field.select();ok=document.execCommand('copy');field.remove();if(!ok)s.selectAllChildren($('pre'))}
  b.textContent=ok?t('Copied ✓','已复制 ✓'):t('Select and copy','请手动复制');setTimeout(()=>b.textContent=t('Copy code','复制代码'),1900)}
 }else{
  const ix=kind==='collection'?1:kind==='apartment'?2:0;
  $('#mt').textContent=t('Research figures','论文图示');
  const figs=[[methodSource(),'Method','方法','The geometry agent queries the mesh, writes a complete program and checks the reconstruction in Blender.','几何智能体查询源网格、编写整体程序，并在 Blender 中执行和复查。'],['collection','Dataset','数据集','Each column shows furniture from a different dataset.','每一列展示一个数据集中的家具样例。'],['Bmain','Apartment','整屋','Apartment 588 uses the part-based pipeline (v3.2). The cutaway hides six ceiling lights and retains two original objects. Compare the coffee table finish and the bed covers.','588 户型使用 v3.2 分部件重建结果。剖视图隐藏了六处顶灯，两件陈设保留原网格。可对照茶几的颜色和床品形状。']];
  content.innerHTML='<div class="tool"><div class="seg">'+choices(figs.map(f=>f.slice(1,3)),ix)+'</div><a id="hires" target="_blank" rel="noopener">'+t('Full size','原尺寸')+' ↗</a></div><img id="plate" alt=""><div class="plan" hidden></div><p id="caption"></p>';
  function figure(i){let f=figs[i];pressed('.tool button',(_,j)=>j===i);$('.plan').hidden=i!==2;$('#plate').hidden=i===2;$('#hires').hidden=i===2;
   if(i===2)$('.plan').innerHTML=['Amain','Bmain'].map((k,j)=>'<figure>'+img(k,j?'After':'Before')+'<figcaption>'+(j?t('Program render','程序回填'):t('Original render','原始渲染'))+'</figcaption></figure>').join('');
   $('#plate').src=$('#hires').href=figureAsset(f[0]);$('#plate').alt=t(f[1],f[2]);$('#caption').textContent=t(f[3],f[4])}
  all('.tool button').forEach((b,i)=>b.onclick=()=>figure(i));figure(ix);
 }
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;
 if(kind==='verification'){
  const scroller=$('.loop-scroll');
  $('.loop-actions .note').style.visibility=scroller.scrollWidth>scroller.clientWidth?'visible':'hidden';
 }
}
all('[data-open]').forEach(b=>b.onclick=()=>openModal(b.dataset.open));
$('#panel-id').onclick=()=>$('.diagram').click();
$('#x').onclick=()=>modal.close();
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
all('[data-zh]').forEach(x=>x.dataset.en=x.textContent);
function language(){
 document.documentElement.lang=zh?'zh':'en';
 $('#film-start').setAttribute('aria-label',t('Play MAGICode video','播放 MAGICode 视频'));
 const captions=$('#film track');
 if(captions)captions.track.mode=zh?'showing':'disabled';
 $('#language span').textContent=zh?'EN':'中文';
 all('[data-zh]').forEach(x=>x.textContent=t(x.dataset.en,x.dataset.zh));
 $('.dataset-figure').setAttribute('aria-label',t('View enlarged furniture comparison','查看家具对比大图'));
 galleryLanguage();method();
 updateView();active()
}
$('#language').onclick=()=>{zh=!zh;language()};
if(location.hash==='#verification')constructionStep=2;
language();

// Trace each piece of the name back to the paper title.
const initials=all('.long b'),letters=all('.magic span,.ending');
for(const row of [initials,letters])row.forEach((el,i)=>{
 el.onpointerenter=()=>{if(matchMedia('(hover:hover)').matches){initials[i].classList.add('trace');letters[i].classList.add('trace')}};
 el.onpointerleave=()=>{initials[i].classList.remove('trace');letters[i].classList.remove('trace')};
});

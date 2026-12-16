// An offline view of one Walnut asset. These are measurement examples, not live agent calls.
const queryTools=[
 ['Overall scale','整体尺度'],
 ['Material regions','材质分区'],
 ['Component identification and location','构件识别与定位'],
 ['Coplanar region extraction','共面区域提取'],
 ['Surface orientation analysis','表面朝向分析'],
 ['Cross-section measurements','截面量测'],
 ['Local probes','局部探针'],
 ['Geometric fitting','几何拟合']
];
const queryChoices=[
 [['Whole','整件'],['Front','正视'],['Side','侧视']],
 [['Walnut','胡桃木'],['Bronze','拉丝青铜']],
 [['Legs','椅腿'],['Footrest','脚踏'],['Mounts','支架']],
 [['Left','左支架'],['Right','右支架']],
 ['05','11','17','23'].map(x=>['F'+x,'F'+x]),[],[],
 [['Rear','后横杆'],['Front','前横杆'],['Center','连接杆']]
];
let toolIndex=0;
const stationIndex=[0,0,0,0,0,0,2,2];
function showQueries(){
 const tabs=$('.query-tabs');
 tabs.setAttribute('aria-label',t('Geometry Analysis & Measurement','几何分析与量测'));
 tabs.innerHTML=queryTools.map((q,i)=>'<button aria-controls="query-panel" data-query="'+i+'">'+t(...q)+'</button>').join('');
 all('.query-tabs button').forEach((b,i)=>b.onclick=()=>selectQuery(i));
 selectQuery(toolIndex);
}
function selectQuery(i){
 toolIndex=i;
 pressed('.query-tabs button',(_,j)=>i===j);
 const control=$('#measure-control'),slider=$('#measure-control input');
 control.hidden=i!==5&&i!==6;
 $('#measure-control span').textContent=t('Height','高度');
 slider.setAttribute('aria-label',t('Sample height','采样高度'));
 slider.max=(i===5?walnut.slices:walnut.hits).length-1;
 slider.value=stationIndex[i];
 slider.oninput=()=>{stationIndex[i]=+slider.value;drawQuery()};
 const group=$('#sample-buttons');
 group.hidden=!queryChoices[i].length;
 group.innerHTML=queryChoices[i].map(pair=>'<button aria-controls="plot-art">'+t(...pair)+'</button>').join('');
 all('#sample-buttons button').forEach((button,j)=>button.onclick=()=>{stationIndex[i]=j;drawQuery()});
 drawQuery();
}
function drawQuery(){
 const i=toolIndex,n=stationIndex[i],blue='#505ada',green='#087869',orange='#b35825';
 pressed('#sample-buttons button',(_,j)=>n===j);
 const line=(x,y,a,b,c,d='')=>'<line x1="'+x+'" y1="'+y+'" x2="'+a+'" y2="'+b+'" stroke="'+c+'" '+d+'/>';
 const dot=(x,y,c,r=4)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
 const label=(x,y,text,c='#46526c')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'">'+text+'</text>';
 const view=(name,x=180,h=257,opacity=1)=>'<image href="'+asset('walnut_'+name)+'" x="'+(x-h*380/940)+'" y="'+(130-h/2)+'" width="'+(h*760/940)+'" height="'+h+'" opacity="'+opacity+'"/>';
 const ghost=name=>view('full',180,257,.15)+view(name);
 const dimensions=a=>a.map(v=>+v.toFixed(2)).join(' × ')+' mm';
 let graph='',legend='',height;
 if(i===0){
  graph=view(['full','front','side'][n]);
  if(n!==0)graph+=line(277,20,277,240,green)+line(271,20,283,20,green)+line(271,240,283,240,green)+label(285,127,'941.14',green)+label(285,145,'mm',green);
  if(n===0)graph+=label(14,30,'WLM 021')+label(14,50,t('Walnut','胡桃木'),orange);
  else {
   const half=walnut.size[n===1?1:0]*257/1095/2;
   graph+=line(180-half,246,180+half,246,green)+line(180-half,241,180-half,251,green)+line(180+half,241,180+half,251,green);
  }
  legend=n===0?dimensions(walnut.size):(n===1?'Y · 462':'X · 489.08')+' mm';
 }else if(i===1){
  graph=ghost(n?'frame':'shell')+label(15,27,'M00'+n,n?green:orange);
  legend='M00'+n+'    ·    '+walnut.counts[n].toLocaleString('en-US')+' '+t('faces','面');
 }else if(i===2){
  graph=ghost(['legs','rails','mount'][n])+label(14,28,[4,3,4][n]+' '+t('meshes','个网格'),green);
  legend=dimensions(walnut.groups[n]);
 }else if(i===3){
  graph=view('full',62,186,.15)+view('mount',62,186)+label(149,23,t('XY · top view','XY · 俯视图'));
  walnut.patches.forEach((p,j)=>{
   const color=n===j?green:'#d9e2ee';
   for(const ring of p.quads)graph+='<polygon points="'+ring.map(([x,y])=>[224+(x-54)*.48,139-y*.48].join(',')).join(' ')+'" fill="'+color+'" stroke="'+(n===j?green:'#8392aa')+'" stroke-width=".55"/>';
  });
  graph+=label(135,146,walnut.patches[n].quads.length+t(' faces → 1 plane',' 个面 → 1 个平面'),green);
  graph+=label(316,67,'R',n===1?green:'#79889a')+label(316,224,'L',n===0?green:'#79889a');
  legend='Z '+walnut.patches[n].z.toFixed(2)+' mm  ·  '+walnut.patches[n].area.toFixed(2)+' mm²';
 }else if(i===4){
  const f=walnut.normals[n],ring=walnut.ring.map(([x,y])=>[229+8*(x-217.46),125-8*(y+217.5)]);
  const [x,y]=ring[f.id],[u,v]=ring[(f.id+1)%ring.length];
  const cx=(x+u)/2,cy=(y+v)/2,theta=Math.atan2(-f.n[1],f.n[0]),tx=cx+39*Math.cos(theta),ty=cy+39*Math.sin(theta);
  graph=view('full',56,164,.23)+view('legs',56,164)+'<polygon points="'+ring.map(p=>p.join(',')).join(' ')+'" stroke="'+blue+'" fill="#e8ecfc" stroke-width="2"/>'+line(x,y,u,v,green,'stroke-width="4"')+line(cx,cy,tx,ty,green,'stroke-width="2"');
  for(const a of [theta+.48,theta-.48])graph+=line(tx,ty,tx-9*Math.cos(a),ty-9*Math.sin(a),green,'stroke-width="2"');
  graph+=label(9,26,t('Front left · XY','左前腿 · XY'),green);
  graph+=label(139,247,t('Area','面积')+' '+f.area.toFixed(2)+' mm²');
  legend=t('Normal','法线')+'  ('+f.n.map(x=>x.toFixed(3)).join(', ')+')';
 }else if(i===5){
  const [z,boxes]=walnut.slices[n],mid=130+(.470-z/1000)*221/1.095;
  height=z;
  graph=view('side',78,221)+line(9,mid,147,mid,green,'stroke-width="2"');
  const X=x=>264+x*.36,Y=y=>132-y*.36;
  for(let j=-200;j<=200;j+=100)graph+=line(X(j),42,X(j),222,'#dfe7ea')+line(174,Y(j),354,Y(j),'#dfe7ea');
  graph+=line(174,132,354,132,'#a5b6bc')+line(264,42,264,222,'#a5b6bc')+label(344,126,'X')+label(271,52,'Y');
  for(const [a,b,c,d] of boxes){
   const selected=a>0&&d<0;
   graph+='<rect x="'+X(a)+'" y="'+Y(d)+'" width="'+(c-a)*.36+'" height="'+(d-b)*.36+'" fill="'+(selected?green:blue)+'"/>';
   if(selected){
    graph+='<circle cx="'+X((a+c)/2)+'" cy="'+Y((b+d)/2)+'" r="10" fill="none" stroke="'+green+'" stroke-width="1.5"/>';
    legend=t('Box size','包围框尺寸')+'　'+(c-a).toFixed(2)+' × '+(d-b).toFixed(2)+' mm';
   }
  }
  graph+=label(9,20,'Z = '+z+' mm',green)+label(175,20,t('XY · top view','XY · 俯视图'));
 }else if(i===6){
  const [z,a,b]=walnut.hits[n],x=val=>235+val*.44,y=val=>135+(790-val)*.44;
  height=z;
  const cut=130+(.47-z/1000)*166/1.095;
  graph=view('side',53,166)+line(6,cut,101,cut,green,'stroke-width="2"')+
   '<path d="'+walnut.profile+'" transform="translate(235 '+y(0)+') scale(.44)" fill="none" stroke="'+blue+'" stroke-width="4"/>'+
   line(115,y(z),350,y(z),'#93bdb9','stroke-dasharray="4 4"')+line(x(a),y(z),x(b),y(z),green,'stroke-width="3"')+dot(x(a),y(z),green)+dot(x(b),y(z),green)+label(12,24,'Y = 0 · Z = '+z+' mm',green);
  legend=t('Span','跨度')+'　'+(b-a).toFixed(2)+' mm';
  graph+=label(113,240,'X  '+a.toFixed(2)+' → '+b.toFixed(2)+' mm');
 }else{
  const fit=walnut.fits[n],scale=89/fit.r;
  graph=view('full',57,182,.2)+view('rails',57,182)+'<circle cx="237" cy="130" r="89" stroke="'+green+'" fill="#e6f5f1" stroke-width="2"/>'+line(237,130,326,130,green)+dot(237,130,green)+label(267,122,'r',green);
  for(const [x,y] of fit.xy)graph+=dot(237+x*scale,130-y*scale,blue,2.6);
  legend='r = '+fit.r.toFixed(3)+' mm  ·  RMS '+fit.err.toFixed(3)+' mm';
 }
 $('#plot-art').innerHTML='<svg viewBox="0 0 360 260" role="img" aria-label="'+t(...queryTools[i])+'">'+graph+'</svg>';
 $('.readout').textContent=legend;
 if(height!==undefined){
  $('#measure-control output').textContent=height+' mm';
  $('#measure-control input').setAttribute('aria-valuetext',height+' mm');
 }
}

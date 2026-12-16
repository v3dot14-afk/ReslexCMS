/*!
 * Reslex Gazette — front-end theme script for ReslexCMS.
 * Masthead, navigation, drawer, reveal effects, RustDesk session card,
 * FAQ and the interactive workshop (photo, styles, 360°, 3D scan,
 * Gaussian splatting, laser, CNC demos).
 * Support tickets and chat are server-side (<txp:ticket_form />,
 * <txp:member_account />, <txp:chat_button />), nothing is stored here.
 */
(function(){
'use strict';
document.documentElement.classList.add('js');
var $=function(s,c){return (c||document).querySelector(s);};
var $$=function(s,c){return Array.prototype.slice.call((c||document).querySelectorAll(s));};
function clamp(v,a,b){return Math.min(b,Math.max(a,v));}
var fmtN=new Intl.NumberFormat('ru-RU');
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function on(el,ev,fn,o){if(el)el.addEventListener(ev,fn,o);}
function safe(name,fn){try{fn();}catch(e){if(window.console)console.error('['+name+']',e);}}
function visible(el){return !!(el&&el.offsetParent!==null);}
var BW=document.documentElement.classList.contains('bw');
// Telegram user name of the master: <body data-tg="..."> (form rx_config).
var TG=(document.body&&document.body.getAttribute('data-tg'))||'rslx_demo';

function toast(msg,opts){
  opts=opts||{};var root=$('#toasts');if(!root)return;
  while(root.children.length>=3)root.firstChild.remove();
  var t=document.createElement('div');t.className='toast';t.setAttribute('role','status');
  var m=document.createElement('span');m.className='t-msg';m.textContent=msg;t.appendChild(m);
  var done=false;
  function dis(){if(done)return;done=true;t.classList.remove('show');setTimeout(function(){t.remove();},380);}
  if(opts.label&&opts.action){var a=document.createElement('button');a.className='t-act';a.type='button';a.textContent=opts.label;a.onclick=function(){opts.action();dis();};t.appendChild(a);}
  var x=document.createElement('button');x.className='t-x';x.type='button';x.textContent='✕';x.setAttribute('aria-label','Закрыть');x.onclick=dis;t.appendChild(x);
  root.appendChild(t);
  requestAnimationFrame(function(){requestAnimationFrame(function(){t.classList.add('show');});});
  setTimeout(dis,opts.timeout||4600);
}
function fbCopy(t){try{var a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;left:-999px';document.body.appendChild(a);a.select();var ok=document.execCommand('copy');a.remove();return ok;}catch(e){return false;}}
function copyText(text){return new Promise(function(res){
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){res(true);}).catch(function(){res(fbCopy(text));});}
  else res(fbCopy(text));});}
function download(url,name){var a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();}
function downloadText(text,name){var b=new Blob([text],{type:'text/plain;charset=utf-8'}),u=URL.createObjectURL(b);download(u,name);setTimeout(function(){URL.revokeObjectURL(u);},1500);}
function hexRgb(h){h=h.replace('#','');return [parseInt(h.substr(0,2),16),parseInt(h.substr(2,2),16),parseInt(h.substr(4,2),16)];}
function mixHex(a,b,t){var A=hexRgb(a),B=hexRgb(b);return '#'+A.map(function(v,i){return Math.round(v+(B[i]-v)*t);}).map(function(v){return v.toString(16).padStart(2,'0');}).join('');}
function buildRamp(st,n){var o=[];for(var i=0;i<n;i++){var t=i/(n-1)*(st.length-1),k=Math.min(st.length-2,Math.floor(t));o.push(mixHex(st[k],st[k+1],t-k));}return o;}
function rng(seed){var a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
function rangeBind(id,fn,fmt){
  var el=document.getElementById(id);if(!el)return null;
  var out=el.parentElement.querySelector('output');
  function upd(){var p=(el.value-el.min)/(el.max-el.min)*100;el.style.setProperty('--p',p+'%');if(out)out.textContent=fmt?fmt(+el.value):el.value;}
  on(el,'input',function(){upd();fn(+el.value);});upd();fn(+el.value);return el;
}
function setRange(id,v){var el=document.getElementById(id);if(el){el.value=v;el.dispatchEvent(new Event('input'));}}
var Q=[],qRun=false;
function enqueue(fn){Q.push(fn);if(!qRun){qRun=true;requestAnimationFrame(runQ);}}
function runQ(){var t0=performance.now();
  while(Q.length&&performance.now()-t0<14){var f=Q.shift();try{f();}catch(e){if(window.console)console.error('[render]',e);}}
  if(Q.length)requestAnimationFrame(runQ);else qRun=false;}
var REG=[];
function register(el,fn){REG.push({el:el,fn:fn});}
function rerenderAll(){REG=REG.filter(function(r){return r.el&&r.el.isConnected;});REG.forEach(function(r){if(visible(r.el))enqueue(r.fn);});}
function makeHalftoner(){
  var s=document.createElement('canvas'),c=s.getContext('2d',{willReadFrequently:true});
  return function(src,sw,sh,dctx,w,h,cell,inv){
    if(w<8||h<8)return false;
    if(s.width!==w||s.height!==h){s.width=w;s.height=h;}
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,w,h);
    try{c.drawImage(src,0,0,sw,sh,0,0,w,h);}catch(e){return false;}
    var d;try{d=c.getImageData(0,0,w,h).data;}catch(e){return false;}
    dctx.save();dctx.fillStyle='#fff';dctx.fillRect(0,0,w,h);dctx.fillStyle='#141414';dctx.beginPath();
    var row=0;
    for(var y=cell*0.5;y<h;y+=cell,row++){
      var off=row%2?cell*0.5:0;
      for(var x=cell*0.5+off;x<w;x+=cell){
        var i=((Math.min(h-1,y|0))*w+Math.min(w-1,x|0))*4;
        var l=(0.299*d[i]+0.587*d[i+1]+0.114*d[i+2])/255;
        var dk=inv?l:1-l,r=dk*cell*0.66;
        if(r>0.4){dctx.moveTo(x+r,y);dctx.arc(x,y,r,0,6.2832);}
      }
    }
    dctx.fill();dctx.restore();return true;
  };
}
var halftone=makeHalftoner(),artHalftone=makeHalftoner();
var loops=[];
function makeLoop(tick){
  var raf=0,run=false,last=0,vis=true;
  function fr(t){if(!run)return;var dt=clamp((t-last)/1000||0.016,0.001,0.05);last=t;tick(dt,t);raf=requestAnimationFrame(fr);}
  var m={start:function(){if(run||!vis||document.hidden)return;run=true;last=performance.now();raf=requestAnimationFrame(fr);},
         stop:function(){run=false;cancelAnimationFrame(raf);},
         vis:function(v){vis=v;v?m.start():m.stop();}};
  loops.push(m);return m;
}
on(document,'visibilitychange',function(){loops.forEach(function(m){document.hidden?m.stop():m.start();});});
function watchVis(el,m){if(!el||!('IntersectionObserver' in window)){m.vis(true);return;}
  new IntersectionObserver(function(e){m.vis(e[0].isIntersecting);},{threshold:0.02}).observe(el);}
function fitCanvas(cv){
  var r=cv.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);
  if(r.width<10||r.height<10)return null;
  var w=Math.round(r.width*d),h=Math.round(r.height*d);
  if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}
  var ctx=cv.getContext('2d');ctx.setTransform(d,0,0,d,0,0);
  return {w:r.width,h:r.height,d:d,ctx:ctx};
}
var studioRedraw=null,lbRedraw=null,panoRaster=null,openShop=null;
safe('bw',function(){
  // OLD: the key before ReslexCMS 0.5.0 ("rellex_bw"); still written, so
  // copies of the theme installed earlier and the admin side stay in sync.
  var KEY='reslex_bw',OLD='rellex_bw';
  function sync(){
    $$('[data-bwbtn]').forEach(function(b){
      b.setAttribute('aria-pressed',BW?'true':'false');
      var l=b.querySelector('.bw-label');if(l)l.textContent=BW?'Ч/Б вкл':'Ч/Б';
      var i=b.querySelector('.bw-ic');if(i)i.textContent=BW?'◑':'◐';
    });
  }
  function set(v){
    BW=v;document.documentElement.classList.toggle('bw',v);
    try{localStorage.setItem(KEY,v?'1':'0');localStorage.setItem(OLD,v?'1':'0');}catch(e){}
    sync();rerenderAll();
    if(studioRedraw)studioRedraw();
    if(lbRedraw)lbRedraw();
    if(panoRaster)panoRaster();
    toast(v?'Чёрно-белая печать: галереи печатаются газетным растром.':'Цвет возвращён в печать.');
  }
  $$('[data-bwbtn]').forEach(function(b){on(b,'click',function(){set(!BW);});});
  sync();
});

/* ---------- геометрия станков ---------- */
function circlePoly(cx,cy,r,n){var p=[];n=n||48;for(var i=0;i<n;i++){var a=i/n*6.283185;p.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);}return p;}
function rectPoly(x,y,w,h){return [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];}
function roundRectPoly(x,y,w,h,r){
  var p=[],seg=8;
  function corner(cx,cy,a0){for(var i=0;i<=seg;i++){var a=a0+i/seg*Math.PI/2;p.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);}}
  corner(x+w-r,y+r,-Math.PI/2);corner(x+w-r,y+h-r,0);corner(x+r,y+h-r,Math.PI/2);corner(x+r,y+r,Math.PI);
  return p;
}
function gearPoly(cx,cy,ro,ri,teeth){
  var p=[],n=teeth*4;
  for(var i=0;i<n;i++){var a=i/n*6.283185,ph=i%4,r=(ph===1||ph===2)?ro:ri;p.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r]);}
  return p;
}
function hatch(poly,step,angleDeg){
  var a=(angleDeg||0)*Math.PI/180,ca=Math.cos(-a),sa=Math.sin(-a);
  var rot=poly.map(function(p){return [p[0]*ca-p[1]*sa,p[0]*sa+p[1]*ca];});
  var minY=1e9,maxY=-1e9;
  rot.forEach(function(p){if(p[1]<minY)minY=p[1];if(p[1]>maxY)maxY=p[1];});
  var out=[],cb=Math.cos(a),sb=Math.sin(a);
  for(var y=minY+step*0.5;y<maxY;y+=step){
    var xs=[];
    for(var i=0;i<rot.length;i++){
      var p1=rot[i],p2=rot[(i+1)%rot.length];
      if((p1[1]<=y&&p2[1]>y)||(p2[1]<=y&&p1[1]>y))xs.push(p1[0]+(y-p1[1])/(p2[1]-p1[1])*(p2[0]-p1[0]));
    }
    xs.sort(function(u,v){return u-v;});
    for(var k=0;k+1<xs.length;k+=2){
      var ax=xs[k],bx=xs[k+1];
      if(bx-ax<0.2)continue;
      out.push({pts:[[ax*cb-y*sb,ax*sb+y*cb],[bx*cb-y*sb,bx*sb+y*cb]],closed:false});
    }
  }
  return out;
}
function buildMoves(paths){
  var moves=[],cx=0,cy=0,total=0;
  paths.forEach(function(path){
    var pts=path.pts;if(!pts||pts.length<2)return;
    var d0=Math.hypot(pts[0][0]-cx,pts[0][1]-cy);
    if(d0>0.001)moves.push({cut:false,ax:cx,ay:cy,bx:pts[0][0],by:pts[0][1],len:d0});
    var n=path.closed?pts.length:pts.length-1;
    for(var i=0;i<n;i++){
      var a=pts[i],b=pts[(i+1)%pts.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(L<0.001)continue;
      moves.push({cut:true,ax:a[0],ay:a[1],bx:b[0],by:b[1],len:L});
      total+=L;cx=b[0];cy=b[1];
    }
  });
  return {moves:moves,cutLen:total};
}
function mapper(w,h,fw,fh,pad){
  var s=Math.min((w-pad*2)/fw,(h-pad*2)/fh),ox=(w-fw*s)/2,oy=(h-fh*s)/2;
  return {s:s,X:function(x){return ox+x*s;},Y:function(y){return oy+y*s;},ox:ox,oy:oy};
}
var texCache={};
function stockTex(key,w,h,base,grain,kind,seed){
  var id=key+'_'+w+'_'+h;
  if(texCache[id])return texCache[id];
  var c=document.createElement('canvas');c.width=Math.max(2,w);c.height=Math.max(2,h);
  var x=c.getContext('2d'),R=rng(seed||3);
  x.fillStyle=base;x.fillRect(0,0,w,h);x.strokeStyle=grain;
  if(kind==='wood'){
    for(var i=0;i<Math.max(14,h/4);i++){
      x.globalAlpha=0.10+R()*0.22;x.lineWidth=0.6+R()*1.6;
      var y=R()*h;x.beginPath();x.moveTo(0,y);
      for(var px=0;px<=w;px+=18)x.lineTo(px,y+Math.sin(px*0.03+i)*2.2);
      x.stroke();
    }
    for(var k=0;k<3;k++){var kx=R()*w,ky=R()*h;x.globalAlpha=0.18;x.lineWidth=1;
      for(var r2=2;r2<10;r2+=2.4){x.beginPath();x.ellipse(kx,ky,r2,r2*0.6,0.4,0,6.2832);x.stroke();}}
  }else{
    for(var j=0;j<Math.max(40,w/2);j++){x.globalAlpha=0.05+R()*0.12;x.lineWidth=0.5+R();
      var yy=R()*h;x.beginPath();x.moveTo(0,yy);x.lineTo(w,yy+(R()-0.5)*1.5);x.stroke();}
  }
  x.globalAlpha=1;
  var g=x.createLinearGradient(0,0,w,h);
  g.addColorStop(0,'rgba(255,255,255,.14)');g.addColorStop(0.5,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(0,0,0,.12)');
  x.fillStyle=g;x.fillRect(0,0,w,h);
  if(Object.keys(texCache).length>40)texCache={};
  texCache[id]=c;return c;
}

/* ---------- художественный движок ---------- */
var ART=(function(){
  var DW=1000,DH=700;
  var PAL={
    silver:{paper:'#f7f5f1',ink:'#141414',accent:'#E20612',wash:['#b9b9b9','#7a7a7a','#3a3a3a','#151515'],oil:['#e2ded6','#a8a49c','#5c5852','#1e1c19']},
    ruby:{paper:'#faf7f4',ink:'#1a0d0f',accent:'#E20612',wash:['#f0c3c5','#e06a70','#b01824','#5c0a12'],oil:['#f4ded7','#E20612','#96121c','#2c0a0e']},
    sepia:{paper:'#f6efe2',ink:'#2e2114',accent:'#c07f00',wash:['#e3d0ae','#c09a5e','#8a6329','#3f2c13'],oil:['#eeddc0','#c99a4a','#8a5f2a','#33240f']},
    ultra:{paper:'#f3f6f9',ink:'#101a2b',accent:'#2b4a8b',wash:['#c3d3e8','#7796c6','#3a5c96','#152643'],oil:['#dde6f1','#4a7ab8','#22406e','#0e1a2e']}
  };
  function gauss(c,w,t){return Math.exp(-((t-c)*(t-c))/(w*w));}
  var SCENES=[
    {id:'yard',title:'Двор на Петроградской',place:'Петроградская сторона',meta:'24 мм · f/1.4 · 1/125',flow:-0.3,sky:[0.05,0.16],shapes:[
      {t:'rect',x:0,y:0,w:1000,h:430,tone:0.10},
      {t:'path',d:'M400 300a70 70 0 0 1 140 0Z',tone:0.30,blur:1},{t:'rect',x:432,y:232,w:76,h:70,tone:0.30,blur:1},
      {t:'path',d:'M700 320l12-190 12 190Z',tone:0.32,blur:1},{t:'rect',x:660,y:300,w:104,h:24,tone:0.32,blur:1},
      {t:'rect',x:20,y:180,w:310,h:350,tone:0.55},{t:'rect',x:20,y:168,w:310,h:14,tone:0.62},
      {t:'rect',x:60,y:130,w:26,h:40,tone:0.6},{t:'rect',x:240,y:142,w:22,h:28,tone:0.6},
      {t:'rect',x:680,y:210,w:300,h:320,tone:0.60},{t:'rect',x:680,y:198,w:300,h:14,tone:0.66},
      {t:'rect',x:880,y:160,w:26,h:40,tone:0.62},
      {t:'rect',x:60,y:214,w:26,h:40,tone:0.10},{t:'rect',x:120,y:214,w:26,h:40,tone:0.12},{t:'rect',x:180,y:214,w:26,h:40,tone:0.08},{t:'rect',x:240,y:214,w:26,h:40,tone:0.13},
      {t:'rect',x:60,y:290,w:26,h:40,tone:0.12},{t:'rect',x:180,y:290,w:26,h:40,tone:0.09},{t:'rect',x:240,y:290,w:26,h:40,tone:0.14},
      {t:'rect',x:720,y:250,w:26,h:40,tone:0.10},{t:'rect',x:790,y:250,w:26,h:40,tone:0.13},{t:'rect',x:860,y:250,w:26,h:40,tone:0.08},{t:'rect',x:930,y:250,w:26,h:40,tone:0.12},
      {t:'rect',x:720,y:330,w:26,h:40,tone:0.12},{t:'rect',x:860,y:330,w:26,h:40,tone:0.09},
      {t:'rect',x:0,y:530,w:1000,h:170,tone:0.86},
      {t:'path',d:'M110 530V400Q220 316 330 400V530Z',tone:0.92},
      {t:'path',d:'M150 530Q220 452 290 530Z',tone:0.34},
      {t:'rect',x:786,y:340,w:13,h:190,tone:0.94},{t:'rect',x:762,y:296,w:60,h:48,tone:0.94},{t:'path',d:'M766 296l26-24 26 24Z',tone:0.94},
      {t:'ellipse',cx:792,cy:320,rx:44,ry:44,tone:0.06,accent:1},
      {t:'path',d:'M430 530q-10-46 12-62q-8-18 4-28l10 12l14-4l8-12q12 12 6 26q22 18 14 62q4 8-6 10l-58 2Z',tone:0.96},
      {t:'path',d:'M492 524q34-6 26-34',tone:0.96,line:9},
      {t:'path',d:'M0 190Q500 250 1000 180',tone:0.5,line:2.4},{t:'path',d:'M0 214Q500 276 1000 208',tone:0.5,line:2.4}
    ]},
    {id:'roofs',title:'Крыши и шпили',place:'Вид с чердака на Лиговском',meta:'40 мм · f/5.6 · 1/250',flow:-0.15,sky:[0.04,0.22],shapes:[
      {t:'rect',x:0,y:0,w:1000,h:470,tone:0.12},
      {t:'ellipse',cx:760,cy:150,rx:70,ry:70,tone:0.05,accent:1},
      {t:'path',d:'M120 400l10-150 10 150Z',tone:0.34,blur:1},{t:'rect',x:96,y:392,w:70,h:26,tone:0.34,blur:1},
      {t:'path',d:'M600 400a60 60 0 0 1 120 0Z',tone:0.30,blur:1},{t:'rect',x:626,y:344,w:68,h:58,tone:0.30,blur:1},
      {t:'rect',x:0,y:412,w:1000,h:40,tone:0.44},
      {t:'poly',pts:[[0,470],[180,430],[360,470],[520,436],[700,472],[860,438],[1000,470],[1000,700],[0,700]],tone:0.72},
      {t:'rect',x:70,y:392,w:30,h:60,tone:0.8},{t:'rect',x:110,y:404,w:22,h:48,tone:0.8},
      {t:'rect',x:420,y:380,w:34,h:70,tone:0.82},{t:'rect',x:462,y:398,w:20,h:52,tone:0.82},
      {t:'rect',x:780,y:386,w:30,h:64,tone:0.8},
      {t:'poly',pts:[[0,560],[240,520],[520,566],[800,522],[1000,560],[1000,700],[0,700]],tone:0.9},
      {t:'rect',x:150,y:590,w:40,h:56,tone:0.16},{t:'rect',x:330,y:596,w:40,h:56,tone:0.14},{t:'rect',x:640,y:592,w:40,h:56,tone:0.18},{t:'rect',x:860,y:598,w:40,h:56,tone:0.13},
      {t:'path',d:'M0 300Q400 340 1000 292',tone:0.4,line:2}
    ]},
    {id:'embank',title:'Набережная в снегопад',place:'Университетская набережная',meta:'24 мм · f/2.8 · 1/60',flow:0.05,sky:[0.10,0.30],shapes:[
      {t:'rect',x:0,y:0,w:1000,h:400,tone:0.18},
      {t:'rect',x:0,y:330,w:1000,h:70,tone:0.36,blur:1},
      {t:'path',d:'M180 330l8-120 8 120Z',tone:0.34,blur:1},{t:'rect',x:150,y:318,w:76,h:20,tone:0.34,blur:1},
      {t:'path',d:'M640 330a52 52 0 0 1 104 0Z',tone:0.32,blur:1},{t:'rect',x:664,y:288,w:56,h:44,tone:0.32,blur:1},
      {t:'rect',x:0,y:400,w:1000,h:120,tone:0.5},
      {t:'rect',x:0,y:520,w:1000,h:180,tone:0.82},
      {t:'rect',x:0,y:498,w:1000,h:12,tone:0.9},
      {t:'rect',x:120,y:300,w:14,h:210,tone:0.94},{t:'ellipse',cx:127,cy:288,rx:34,ry:34,tone:0.06,accent:1},{t:'rect',x:104,y:262,w:46,h:34,tone:0.94},
      {t:'rect',x:520,y:320,w:12,h:190,tone:0.94},{t:'ellipse',cx:526,cy:310,rx:28,ry:28,tone:0.08,accent:1},{t:'rect',x:506,y:288,w:40,h:30,tone:0.94},
      {t:'rect',x:880,y:336,w:10,h:174,tone:0.94},{t:'ellipse',cx:885,cy:328,rx:22,ry:22,tone:0.10,accent:1},
      {t:'path',d:'M0 452H1000',tone:0.86,line:6},
      {t:'ellipse',cx:300,cy:180,rx:3,ry:3,tone:0.02},{t:'ellipse',cx:520,cy:120,rx:3,ry:3,tone:0.02},{t:'ellipse',cx:760,cy:210,rx:3,ry:3,tone:0.02},{t:'ellipse',cx:180,cy:250,rx:3,ry:3,tone:0.02},{t:'ellipse',cx:900,cy:150,rx:3,ry:3,tone:0.02}
    ]},
    {id:'bridge',title:'Мост и фонарь',place:'Канал Грибоедова',meta:'40 мм · f/2.5 · 1/80',flow:0.2,sky:[0.06,0.20],shapes:[
      {t:'rect',x:0,y:0,w:1000,h:380,tone:0.14},
      {t:'rect',x:0,y:250,w:340,h:140,tone:0.5},{t:'rect',x:660,y:230,w:340,h:160,tone:0.55},
      {t:'rect',x:40,y:280,w:26,h:40,tone:0.1},{t:'rect',x:110,y:280,w:26,h:40,tone:0.13},{t:'rect',x:200,y:280,w:26,h:40,tone:0.09},
      {t:'rect',x:700,y:262,w:26,h:40,tone:0.11},{t:'rect',x:790,y:262,w:26,h:40,tone:0.08},{t:'rect',x:880,y:262,w:26,h:40,tone:0.13},
      {t:'path',d:'M300 390Q500 250 700 390L700 430Q500 300 300 430Z',tone:0.86},
      {t:'rect',x:290,y:376,w:420,h:16,tone:0.92},
      {t:'rect',x:0,y:430,w:1000,h:270,tone:0.62},
      {t:'path',d:'M300 470Q500 590 700 470L700 500Q500 620 300 500Z',tone:0.78},
      {t:'rect',x:486,y:210,w:14,h:170,tone:0.95},{t:'rect',x:462,y:172,w:62,h:44,tone:0.95},{t:'path',d:'M466 172l27-26 27 26Z',tone:0.95},
      {t:'ellipse',cx:493,cy:194,rx:52,ry:52,tone:0.05,accent:1},
      {t:'path',d:'M0 560H1000',tone:0.5,line:3},{t:'path',d:'M0 620H1000',tone:0.5,line:3},{t:'path',d:'M0 670H1000',tone:0.5,line:3}
    ]},
    {id:'window',title:'Окно и кот',place:'Комната на седьмом этаже',meta:'40 мм · f/2.5 · 1/40',flow:0.9,sky:[0.03,0.10],shapes:[
      {t:'rect',x:0,y:0,w:1000,h:700,tone:0.72},
      {t:'rect',x:150,y:70,w:700,h:470,tone:0.12},
      {t:'rect',x:480,y:70,w:22,h:470,tone:0.9},{t:'rect',x:150,y:290,w:700,h:20,tone:0.9},
      {t:'rect',x:130,y:50,w:740,h:26,tone:0.94},{t:'rect',x:130,y:534,w:740,h:30,tone:0.94},
      {t:'rect',x:130,y:50,w:24,h:514,tone:0.94},{t:'rect',x:846,y:50,w:24,h:514,tone:0.94},
      {t:'path',d:'M300 300a40 40 0 0 1 80 0Z',tone:0.34,blur:1},{t:'rect',x:320,y:262,w:40,h:40,tone:0.34,blur:1},
      {t:'rect',x:560,y:200,w:180,h:100,tone:0.30,blur:1},
      {t:'poly',pts:[[0,0],[190,0],[120,700],[0,700]],tone:0.88},
      {t:'poly',pts:[[1000,0],[830,0],[900,700],[1000,700]],tone:0.88},
      {t:'rect',x:110,y:564,w:780,h:40,tone:0.8},
      {t:'path',d:'M600 564q-14-58 16-78q-10-22 6-34l12 15l18-5l10-15q15 15 8 33q28 22 18 78q5 10-8 12l-74 2Z',tone:0.97},
      {t:'path',d:'M686 556q42-8 32-42',tone:0.97,line:11},
      {t:'ellipse',cx:300,cy:420,rx:60,ry:26,tone:0.24}
    ]},
    {id:'well',title:'Двор-колодец',place:'Лиговский, парадная',meta:'24 мм · f/8 · 1/30',flow:1.2,sky:[0.02,0.08],shapes:[
      {t:'rect',x:0,y:0,w:1000,h:700,tone:0.88},
      {t:'poly',pts:[[300,120],[700,120],[700,420],[300,420]],tone:0.10},
      {t:'poly',pts:[[0,0],[300,120],[300,420],[0,700]],tone:0.66},
      {t:'poly',pts:[[1000,0],[700,120],[700,420],[1000,700]],tone:0.74},
      {t:'poly',pts:[[0,700],[300,420],[700,420],[1000,700]],tone:0.92},
      {t:'poly',pts:[[0,0],[1000,0],[700,120],[300,120]],tone:0.58},
      {t:'rect',x:60,y:120,w:40,h:56,tone:0.16},{t:'rect',x:60,y:250,w:40,h:56,tone:0.2},{t:'rect',x:60,y:400,w:40,h:56,tone:0.14},
      {t:'rect',x:170,y:180,w:34,h:48,tone:0.18},{t:'rect',x:170,y:320,w:34,h:48,tone:0.22},
      {t:'rect',x:900,y:120,w:40,h:56,tone:0.18},{t:'rect',x:900,y:250,w:40,h:56,tone:0.14},{t:'rect',x:900,y:400,w:40,h:56,tone:0.2},
      {t:'rect',x:800,y:180,w:34,h:48,tone:0.2},{t:'rect',x:800,y:320,w:34,h:48,tone:0.16},
      {t:'rect',x:330,y:150,w:30,h:44,tone:0.3},{t:'rect',x:420,y:150,w:30,h:44,tone:0.26},{t:'rect',x:540,y:150,w:30,h:44,tone:0.32},{t:'rect',x:630,y:150,w:30,h:44,tone:0.28},
      {t:'rect',x:330,y:250,w:30,h:44,tone:0.28},{t:'rect',x:420,y:250,w:30,h:44,tone:0.34},{t:'rect',x:540,y:250,w:30,h:44,tone:0.24},{t:'rect',x:630,y:250,w:30,h:44,tone:0.3},
      {t:'rect',x:246,y:0,w:12,h:700,tone:0.96},{t:'rect',x:742,y:0,w:12,h:700,tone:0.96},
      {t:'ellipse',cx:500,cy:600,rx:120,ry:34,tone:0.98}
    ]}
  ];
  var byId={};SCENES.forEach(function(s){byId[s.id]=s;});
  function pathOf(s){
    if(s.t==='path')return new Path2D(s.d);
    var p=new Path2D();
    if(s.t==='rect')p.rect(s.x,s.y,s.w,s.h);
    else if(s.t==='ellipse')p.ellipse(s.cx,s.cy,s.rx,s.ry,0,0,6.2832);
    else if(s.t==='poly'){s.pts.forEach(function(q,i){i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1]);});p.closePath();}
    return p;
  }
  function gray(v){var n=Math.round(clamp(v,0,1)*255);return 'rgb('+n+','+n+','+n+')';}
  function toneMap(sc,W,H){
    var c=document.createElement('canvas');c.width=W;c.height=H;
    var x=c.getContext('2d',{willReadFrequently:true});
    x.fillStyle='#fff';x.fillRect(0,0,W,H);
    var g=x.createLinearGradient(0,0,0,H*0.62);
    g.addColorStop(0,gray(1-sc.sky[0]));g.addColorStop(1,gray(1-sc.sky[1]));
    x.fillStyle=g;x.fillRect(0,0,W,H);
    x.save();x.scale(W/DW,H/DH);
    sc.shapes.forEach(function(s){var p=pathOf(s);
      if(s.line){x.strokeStyle=gray(1-s.tone);x.lineWidth=s.line;x.stroke(p);}
      else{x.fillStyle=gray(1-s.tone);x.fill(p);}});
    x.restore();
    var data=null;try{data=x.getImageData(0,0,W,H).data;}catch(e){}
    return {data:data,W:W,H:H};
  }
  function lum(tm,x,y){if(!tm.data)return 0.5;var i=(clamp(y|0,0,tm.H-1)*tm.W+clamp(x|0,0,tm.W-1))*4;
    return (0.299*tm.data[i]+0.587*tm.data[i+1]+0.114*tm.data[i+2])/255;}
  var noiseTile=null;
  function noise(){
    if(noiseTile)return noiseTile;
    var c=document.createElement('canvas');c.width=c.height=128;
    var x=c.getContext('2d'),im=x.createImageData(128,128),r=rng(7);
    for(var i=0;i<im.data.length;i+=4){var v=200+r()*55;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;}
    x.putImageData(im,0,0);noiseTile=c;return c;
  }
  function grainOverlay(ctx,W,H,a){if(a<=0)return;ctx.save();ctx.globalAlpha=a*0.32;ctx.globalCompositeOperation='multiply';
    ctx.fillStyle=ctx.createPattern(noise(),'repeat');ctx.fillRect(0,0,W,H);ctx.restore();}
  function vignette(ctx,W,H,a){
    var g=ctx.createRadialGradient(W/2,H*0.46,Math.min(W,H)*0.3,W/2,H/2,Math.max(W,H)*0.75);
    g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,'+a+')');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
  function render(sc,style,p,W,H,dpr){
    W=Math.max(40,Math.round(W));H=Math.max(28,Math.round(H));dpr=dpr||1;
    var cv=document.createElement('canvas');cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
    var ctx=cv.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);
    var pal=PAL[p.palette]||PAL.silver,R=rng(p.seed||1),tm=toneMap(sc,W,H),k=W/DW,k2=H/DH;
    function paint(fn){ctx.save();ctx.scale(k,k2);fn();ctx.restore();}
    function toneColor(t){return mixHex(pal.paper,pal.ink,Math.pow(clamp(t,0,1),0.92));}
    if(style==='photo'){
      var g=ctx.createLinearGradient(0,0,0,H*0.62);
      g.addColorStop(0,toneColor(sc.sky[0]));g.addColorStop(1,toneColor(sc.sky[1]));
      ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
      paint(function(){sc.shapes.forEach(function(s){
        var path=pathOf(s);
        if(s.blur){ctx.save();ctx.filter='blur('+(3.2*k)+'px)';}
        if(s.accent){ctx.fillStyle=pal.accent;ctx.globalAlpha=0.3;ctx.fill(path);ctx.globalAlpha=1;}
        else if(s.line){ctx.strokeStyle=toneColor(s.tone);ctx.lineWidth=s.line;ctx.stroke(path);}
        else{ctx.fillStyle=toneColor(s.tone);ctx.fill(path);}
        if(s.blur)ctx.restore();});});
      vignette(ctx,W,H,0.34);grainOverlay(ctx,W,H,p.grain);
    }else if(style==='water'){
      ctx.fillStyle=pal.paper;ctx.fillRect(0,0,W,H);
      var washes=Math.round(3+p.density*3);
      var sky=ctx.createLinearGradient(0,0,0,H*0.7);sky.addColorStop(0,pal.wash[0]);sky.addColorStop(1,pal.paper);
      ctx.save();ctx.globalAlpha=0.22+p.wet*0.16;ctx.filter='blur('+(6+p.wet*10)+'px)';
      ctx.fillStyle=sky;ctx.fillRect(-20,-20,W+40,H*0.72);ctx.restore();
      paint(function(){sc.shapes.forEach(function(s){
        var base=s.accent?pal.accent:pal.wash[clamp(Math.floor(s.tone*4),0,3)];
        for(var i=0;i<washes;i++){
          ctx.save();ctx.globalAlpha=(0.09+R()*0.07)*(0.7+p.density*0.5);
          ctx.filter='blur('+((1.4+p.wet*5.5)*k)+'px)';
          ctx.translate((R()-0.5)*10*p.wet,(R()-0.5)*10*p.wet);
          var s2=1+(R()-0.5)*0.02;ctx.translate(500,350);ctx.scale(s2,s2);ctx.translate(-500,-350);
          var path=pathOf(s);
          if(s.line){ctx.strokeStyle=base;ctx.lineWidth=s.line*1.6;ctx.stroke(path);}else{ctx.fillStyle=base;ctx.fill(path);}
          ctx.restore();
        }
        if(!s.line&&s.tone>0.45){ctx.save();ctx.globalAlpha=0.16;ctx.filter='blur('+((1+p.wet*2)*k)+'px)';
          ctx.strokeStyle=mixHex(base,pal.ink,0.4);ctx.lineWidth=2.4;ctx.stroke(pathOf(s));ctx.restore();}
      });});
      for(var b=0;b<8;b++){
        var bx=R()*W,by=H*0.3+R()*H*0.6,d=1-lum(tm,bx,by),rr=(20+R()*60)*k;
        var g2=ctx.createRadialGradient(bx,by,0,bx,by,rr);
        g2.addColorStop(0,pal.wash[clamp(Math.floor(d*4),0,3)]);g2.addColorStop(1,'rgba(255,255,255,0)');
        ctx.save();ctx.globalAlpha=0.10+p.wet*0.10;ctx.filter='blur('+(3+p.wet*6)+'px)';
        ctx.fillStyle=g2;ctx.beginPath();ctx.arc(bx,by,rr,0,6.2832);ctx.fill();ctx.restore();
      }
      grainOverlay(ctx,W,H,p.grain*0.9+0.12);vignette(ctx,W,H,0.08);
    }else if(style==='oil'){
      ctx.fillStyle=mixHex(pal.paper,pal.oil[0],0.6);ctx.fillRect(0,0,W,H);
      paint(function(){sc.shapes.forEach(function(s){if(s.line)return;ctx.globalAlpha=0.85;
        ctx.fillStyle=s.accent?pal.accent:pal.oil[clamp(Math.floor(s.tone*4),0,3)];ctx.fill(pathOf(s));ctx.globalAlpha=1;});});
      var N=Math.round(W*H/620*p.density);ctx.lineCap='round';
      for(var i2=0;i2<N;i2++){
        var x=R()*W,y=R()*H,dd=1-lum(tm,x,y);
        if(dd<0.05&&R()>0.2)continue;
        var col=pal.oil[clamp(Math.floor(dd*4),0,3)];
        if(R()<0.05)col=pal.accent;
        col=mixHex(col,R()<0.5?'#ffffff':'#000000',R()*0.16);
        var ang=sc.flow+(R()-0.5)*0.7,len=(7+R()*15)*p.stroke*Math.max(0.6,k),wid=(2.4+R()*4.2)*p.stroke*Math.max(0.6,k);
        var dx=Math.cos(ang)*len/2,dy=Math.sin(ang)*len/2;
        ctx.strokeStyle=col;ctx.lineWidth=wid;ctx.globalAlpha=0.8;
        ctx.beginPath();ctx.moveTo(x-dx,y-dy);ctx.lineTo(x+dx,y+dy);ctx.stroke();
        ctx.strokeStyle=mixHex(col,'#ffffff',0.45);ctx.lineWidth=Math.max(0.6,wid*0.28);ctx.globalAlpha=0.4;
        ctx.beginPath();ctx.moveTo(x-dx-dy*0.16,y-dy+dx*0.16);ctx.lineTo(x+dx-dy*0.16,y+dy+dx*0.16);ctx.stroke();
        ctx.globalAlpha=1;
      }
      grainOverlay(ctx,W,H,p.grain*0.55);vignette(ctx,W,H,0.22);
    }else if(style==='pencil'){
      ctx.fillStyle=pal.paper;ctx.fillRect(0,0,W,H);
      var passes=[{a:Math.PI/4,th:0.10},{a:-Math.PI/4,th:0.42},{a:0.28,th:0.70}];
      var sp=clamp(3.4*p.stroke,1.8,9),diag=Math.hypot(W,H);
      passes.forEach(function(ps){
        var buckets=[[],[],[],[],[]],ca=Math.cos(ps.a),sa=Math.sin(ps.a);
        for(var o=-diag;o<diag;o+=sp){
          for(var t=-diag;t<diag;t+=5){
            var x=W/2+ca*t-sa*o,y=H/2+sa*t+ca*o;
            if(x<0||y<0||x>=W||y>=H)continue;
            var d=1-lum(tm,x,y);if(d<=ps.th)continue;
            var a=clamp((d-ps.th)*1.7,0,1),bi=clamp(Math.floor(a*5),0,4),j=(R()-0.5)*1.4;
            buckets[bi].push([x-ca*2.6+j,y-sa*2.6+j,x+ca*2.6+j,y+sa*2.6+j]);
          }
        }
        buckets.forEach(function(bb,bi){if(!bb.length)return;
          ctx.strokeStyle=mixHex(pal.ink,pal.paper,0.15);ctx.globalAlpha=0.10+bi*0.11;
          ctx.lineWidth=(0.55+bi*0.22)*Math.max(0.7,p.stroke*0.8);
          ctx.beginPath();bb.forEach(function(s3){ctx.moveTo(s3[0],s3[1]);ctx.lineTo(s3[2],s3[3]);});ctx.stroke();});
        ctx.globalAlpha=1;
      });
      paint(function(){sc.shapes.forEach(function(s){
        if(s.tone>0.5&&!s.line){ctx.globalAlpha=0.35;ctx.strokeStyle=pal.ink;ctx.lineWidth=1.2;ctx.stroke(pathOf(s));ctx.globalAlpha=1;}});});
      grainOverlay(ctx,W,H,p.grain*0.8+0.1);
    }else{
      ctx.fillStyle='#fbf9f4';ctx.fillRect(0,0,W,H);
      var sp2=clamp(3.0*p.stroke,1.6,8),rows=[[],[],[],[],[],[],[]];
      for(var y2=sp2*0.5;y2<H;y2+=sp2){
        for(var x2=0;x2<W;x2+=3){
          var d2=1-lum(tm,x2,y2+Math.sin(x2*0.02)*1.2);if(d2<0.06)continue;
          var w2=d2*sp2*0.95,bi2=clamp(Math.floor(w2/sp2*7),0,6);
          rows[bi2].push([x2,y2,x2+3.2,y2+Math.sin((x2+3)*0.02)*1.2]);
        }
      }
      rows.forEach(function(bb,bi){if(!bb.length)return;
        ctx.strokeStyle='#14110f';ctx.lineWidth=Math.max(0.35,(bi+0.6)*sp2/7);ctx.lineCap='round';
        ctx.beginPath();bb.forEach(function(s3){ctx.moveTo(s3[0],s3[1]);ctx.lineTo(s3[2],s3[3]);});ctx.stroke();});
      var cross=[],ca2=Math.cos(1.05),sa2=Math.sin(1.05),dg=Math.hypot(W,H);
      for(var o2=-dg;o2<dg;o2+=sp2*1.7){
        for(var t2=-dg;t2<dg;t2+=4){
          var x3=W/2+ca2*t2-sa2*o2,y3=H/2+sa2*t2+ca2*o2;
          if(x3<0||y3<0||x3>=W||y3>=H)continue;
          var d3=1-lum(tm,x3,y3);if(d3<0.62)continue;
          cross.push([x3-ca2*2,y3-sa2*2,x3+ca2*2,y3+sa2*2]);
        }
      }
      if(cross.length){ctx.strokeStyle='#14110f';ctx.lineWidth=Math.max(0.3,sp2*0.22);ctx.globalAlpha=0.75;
        ctx.beginPath();cross.forEach(function(s3){ctx.moveTo(s3[0],s3[1]);ctx.lineTo(s3[2],s3[3]);});ctx.stroke();ctx.globalAlpha=1;}
      ctx.strokeStyle='rgba(20,17,15,.5)';ctx.lineWidth=1;ctx.strokeRect(6.5,6.5,W-13,H-13);
      ctx.strokeStyle='rgba(20,17,15,.18)';ctx.strokeRect(11.5,11.5,W-23,H-23);
      grainOverlay(ctx,W,H,p.grain*0.4);
    }
    if(p.contrast&&Math.abs(p.contrast-1)>0.01){
      var tmp=document.createElement('canvas');tmp.width=cv.width;tmp.height=cv.height;
      tmp.getContext('2d').drawImage(cv,0,0);
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
      ctx.filter='contrast('+p.contrast+')';ctx.drawImage(tmp,0,0);ctx.filter='none';ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    if(BW)artHalftone(cv,cv.width,cv.height,ctx,W,H,5,false);
    return cv;
  }
  return {SCENES:SCENES,byId:byId,render:render,PAL:PAL,gauss:gauss};
})();

var STYLE_NAMES={photo:'Фотография',water:'Акварель',oil:'Масло',pencil:'Карандаш',engrave:'Гравюра'};
function makeFrame(item){
  var b=document.createElement('button');b.type='button';b.className='frame';b.setAttribute('aria-label','Открыть: '+item.title);
  var img=document.createElement('div');img.className='frame-img';
  var ph=document.createElement('div');ph.className='ph';ph.textContent='проявляется…';img.appendChild(ph);
  var cv=document.createElement('canvas');img.appendChild(cv);
  if(item.badge){var bd=document.createElement('div');bd.className='frame-badge'+(item.red?' red':'');bd.textContent=item.badge;img.appendChild(bd);}
  b.appendChild(img);
  var cap=document.createElement('div');cap.className='frame-cap';
  var t=document.createElement('span');t.textContent=item.title;cap.appendChild(t);
  var n=document.createElement('b');n.textContent=item.no||'';cap.appendChild(n);
  b.appendChild(cap);
  var meta=document.createElement('div');meta.className='frame-meta';
  (item.meta||[]).forEach(function(m){var s=document.createElement('span');s.textContent=m;meta.appendChild(s);});
  b.appendChild(meta);
  if(item.act){var a=document.createElement('div');a.className='frame-act';
    var btn=document.createElement('span');btn.className='btn-s';btn.textContent=item.act;a.appendChild(btn);b.appendChild(a);}
  return {el:b,canvas:cv};
}
function bindFrameCanvas(cv,job){
  var wrapped=function(){job();cv._rendered=true;cv._bw=BW;};
  cv._job=wrapped;register(cv,wrapped);
  if(visible(cv))enqueue(wrapped);
}
function renderPanel(panel){
  if(!panel)return;
  $$('canvas',panel).forEach(function(cv){if(cv._job&&(!cv._rendered||cv._bw!==BW))enqueue(cv._job);});
}
function paintInto(cv,out){cv.width=out.width;cv.height=out.height;cv.getContext('2d').drawImage(out,0,0);
  var ph=cv.parentElement.querySelector('.ph');if(ph)ph.remove();}
function artJob(cv,sceneId,style,params){
  return function(){
    var box=cv.parentElement.getBoundingClientRect();
    var W=Math.max(120,Math.round(box.width||300)),H=Math.max(84,Math.round(box.height||W*0.7));
    paintInto(cv,ART.render(ART.byId[sceneId],style,params,W,H,Math.min(1.5,window.devicePixelRatio||1)));
  };
}
var PHOTO_ITEMS=ART.SCENES.map(function(s,i){return {scene:s.id,title:s.title,no:'№ '+String(i+1).padStart(2,'0'),meta:[s.place,s.meta],badge:'серебро'};});
var LB=null;
safe('photo-gallery',function(){
  var host=$('#sheetPhoto');if(!host)return;
  PHOTO_ITEMS.forEach(function(it,i){
    var f=makeFrame(it);host.appendChild(f.el);
    bindFrameCanvas(f.canvas,artJob(f.canvas,it.scene,'photo',{palette:'silver',stroke:1,density:1,wet:0.5,grain:0.5,contrast:1.05,seed:11+i}));
    on(f.el,'click',function(){if(LB)LB.open(PHOTO_ITEMS,i,'photo');});
  });
  var c=$('#photoCount');if(c)c.textContent=PHOTO_ITEMS.length+' отпечатков';
});
var ST={style:'water',scene:'yard',stroke:1,density:1,wet:0.55,grain:0.45,contrast:1,palette:'ruby',seed:21};
var studioSheetStyle='water',rebuildStudioSheet=null;
safe('studio',function(){
  var sel=$('#stScene');if(!sel)return;
  ART.SCENES.forEach(function(s){var o=document.createElement('option');o.value=s.id;o.textContent=s.title;sel.appendChild(o);});
  sel.value=ST.scene;
  var cmp=$('#cmp'),artC=$('#cmpArt'),phC=$('#cmpPhoto'),line=$('#cmpLine'),handle=$('#cmpHandle'),tag=$('#cmpTag'),info=$('#stInfo');
  var pos=50,pend=false;
  function params(){return {palette:ST.palette,stroke:ST.stroke,density:ST.density,wet:ST.wet,grain:ST.grain,contrast:ST.contrast,seed:ST.seed};}
  function apply(){
    var show=$('#stOrig').checked;
    phC.style.display=show?'block':'none';
    phC.style.clipPath='inset(0 '+(100-pos)+'% 0 0)';
    line.style.left=pos+'%';handle.style.left=pos+'%';
    line.style.display=show?'block':'none';handle.style.display=show?'grid':'none';
    var lt=$('.cmp-tag.l');if(lt)lt.style.display=show?'block':'none';
    handle.setAttribute('aria-valuenow',String(Math.round(pos)));
  }
  function draw(){
    var box=cmp.getBoundingClientRect();if(box.width<20)return;
    var W=Math.round(box.width),H=Math.round(box.height||W*0.7),dpr=Math.min(1.5,window.devicePixelRatio||1);
    var a=ART.render(ART.byId[ST.scene],ST.style,params(),W,H,dpr);
    artC.width=a.width;artC.height=a.height;artC.getContext('2d').drawImage(a,0,0);
    var b=ART.render(ART.byId[ST.scene],'photo',{palette:ST.palette,stroke:1,density:1,wet:0.5,grain:0.4,contrast:1.05,seed:ST.seed},W,H,dpr);
    phC.width=b.width;phC.height=b.height;phC.getContext('2d').drawImage(b,0,0);
    apply();
    if(info)info.textContent=STYLE_NAMES[ST.style].toLowerCase()+' · зерно '+Math.round(ST.grain*100)+'%';
    if(tag)tag.textContent=STYLE_NAMES[ST.style];
  }
  function schedule(){if(pend)return;pend=true;requestAnimationFrame(function(){pend=false;enqueue(draw);});}
  studioRedraw=schedule;register(cmp,draw);
  on($('#stStyle'),'change',function(e){ST.style=e.target.value;studioSheetStyle=(ST.style==='photo'?'water':ST.style);schedule();if(rebuildStudioSheet)rebuildStudioSheet();});
  on($('#stScene'),'change',function(e){ST.scene=e.target.value;schedule();});
  on($('#stPal'),'change',function(e){ST.palette=e.target.value;schedule();if(rebuildStudioSheet)rebuildStudioSheet();});
  on($('#stOrig'),'change',apply);
  rangeBind('stStroke',function(v){ST.stroke=v;schedule();},function(v){return v.toFixed(2);});
  rangeBind('stDensity',function(v){ST.density=v;schedule();},function(v){return v.toFixed(2);});
  rangeBind('stWet',function(v){ST.wet=v;schedule();},function(v){return v.toFixed(2);});
  rangeBind('stGrain',function(v){ST.grain=v;schedule();},function(v){return Math.round(v*100)+'%';});
  rangeBind('stContrast',function(v){ST.contrast=v;schedule();},function(v){return v.toFixed(2);});
  on($('#stSeed'),'click',function(){ST.seed=Math.floor(Math.random()*9999);schedule();if(rebuildStudioSheet)rebuildStudioSheet();toast('Новое зерно: мазки и штрихи легли иначе.');});
  on($('#stReset'),'click',function(){
    ST.style='water';$('#stStyle').value='water';ST.scene='yard';$('#stScene').value='yard';
    ST.palette='ruby';$('#stPal').value='ruby';ST.seed=21;
    setRange('stStroke',1);setRange('stDensity',1);setRange('stWet',0.55);setRange('stGrain',0.45);setRange('stContrast',1);
    $('#stOrig').checked=true;pos=50;studioSheetStyle='water';schedule();if(rebuildStudioSheet)rebuildStudioSheet();
  });
  on($('#stExport'),'click',function(){try{download(artC.toDataURL('image/png'),'reslex-'+ST.style+'-'+ST.scene+'.png');toast('Оттиск сохранён: '+STYLE_NAMES[ST.style]+'.');}catch(e){toast('Экспорт не удался.');}});
  var drag=false;
  function setFromX(cx){var r=cmp.getBoundingClientRect();pos=clamp((cx-r.left)/r.width*100,0,100);apply();}
  on(cmp,'pointerdown',function(e){drag=true;try{cmp.setPointerCapture(e.pointerId);}catch(err){}setFromX(e.clientX);});
  on(cmp,'pointermove',function(e){if(drag)setFromX(e.clientX);});
  on(cmp,'pointerup',function(){drag=false;});on(cmp,'pointercancel',function(){drag=false;});
  on(handle,'keydown',function(e){
    if(e.key==='ArrowLeft'){pos=clamp(pos-4,0,100);apply();e.preventDefault();}
    if(e.key==='ArrowRight'){pos=clamp(pos+4,0,100);apply();e.preventDefault();}
  });
  on(window,'resize',schedule);
  var host=$('#sheetStudio');
  function syncTabs(){
    $$('#stTabs .tab').forEach(function(t){t.classList.toggle('act',t.dataset.style===studioSheetStyle);});
    var i=$('#stSheetInfo');if(i)i.textContent=ART.SCENES.length+' кадров · '+STYLE_NAMES[studioSheetStyle].toLowerCase();
  }
  rebuildStudioSheet=function(){
    host.innerHTML='';
    ART.SCENES.forEach(function(s,i){
      var it={scene:s.id,title:s.title,no:'№ '+String(i+1).padStart(2,'0'),meta:[STYLE_NAMES[studioSheetStyle],s.place],badge:STYLE_NAMES[studioSheetStyle],red:studioSheetStyle==='water'};
      var f=makeFrame(it);host.appendChild(f.el);
      bindFrameCanvas(f.canvas,artJob(f.canvas,s.id,studioSheetStyle,{palette:ST.palette,stroke:ST.stroke,density:ST.density,wet:ST.wet,grain:ST.grain,contrast:ST.contrast,seed:ST.seed+i}));
      on(f.el,'click',function(){
        if(!LB)return;
        var list=ART.SCENES.map(function(x,j){return {scene:x.id,title:x.title,no:'№ '+String(j+1).padStart(2,'0'),meta:[STYLE_NAMES[studioSheetStyle],x.place]};});
        LB.open(list,i,studioSheetStyle);
      });
    });
    syncTabs();
  };
  $$('#stTabs .tab').forEach(function(t){on(t,'click',function(){
    studioSheetStyle=t.dataset.style;ST.style=t.dataset.style;$('#stStyle').value=t.dataset.style;
    rebuildStudioSheet();schedule();});});
  rebuildStudioSheet();
});
safe('lightbox',function(){
  var el=$('#lb'),cv=$('#lbCanvas'),title=$('#lbTitle'),no=$('#lbNo'),meta=$('#lbMeta'),text=$('#lbText');
  var items=[],idx=0,style='photo',lastFocus=null,pend=false;
  var P={palette:'ruby',stroke:1,density:1,wet:0.55,grain:0.45,contrast:1,seed:31};
  function draw(){
    var it=items[idx];if(!it)return;
    var box=cv.parentElement.getBoundingClientRect();
    var W=Math.max(240,Math.round((box.width||600)-28)),H=Math.round(W*0.7),dpr=Math.min(1.5,window.devicePixelRatio||1);
    var out=ART.render(ART.byId[it.scene],style,P,W,H,dpr);
    cv.width=out.width;cv.height=out.height;cv.getContext('2d').drawImage(out,0,0);
    title.textContent=it.title;no.textContent=(it.no||'')+' · '+STYLE_NAMES[style];
    meta.textContent=(it.meta||[]).join(' · ');
    var sc=ART.byId[it.scene];
    var desc={photo:'Серебряный отпечаток: непрерывный тон, зерно и виньетка.',water:'Акварель: многослойные лессировки, растекание по мокрому и зернистость пигмента.',oil:'Масло: короткие пастозные мазки по форме, блик и тень на каждом.',pencil:'Карандаш: три направления штриховки по тону, контур и растушёвка.',engrave:'Гравюра: резцовая линия переменной толщины и перекрёстный штрих в тенях.'};
    text.textContent=sc.place+'. '+desc[style];
  }
  function schedule(){if(pend)return;pend=true;requestAnimationFrame(function(){pend=false;enqueue(draw);});}
  lbRedraw=function(){if(el.classList.contains('open'))schedule();};
  function open(list,i,st){
    items=list;idx=i;style=st||'photo';$('#lbStyle').value=style;
    P.palette=(st==='photo'?'silver':'ruby');$('#lbPal').value=P.palette;
    lastFocus=document.activeElement;el.classList.add('open');document.body.classList.add('lock');
    schedule();$('#lbClose').focus();
  }
  function close(){el.classList.remove('open');document.body.classList.remove('lock');if(lastFocus&&lastFocus.focus)lastFocus.focus();}
  function step(d){idx=(idx+d+items.length)%items.length;schedule();}
  on($('#lbClose'),'click',close);
  on(el,'click',function(e){if(e.target===el)close();});
  on($('#lbPrev'),'click',function(){step(-1);});
  on($('#lbNext'),'click',function(){step(1);});
  on(document,'keydown',function(e){
    if(!el.classList.contains('open'))return;
    if(e.key==='Escape')close();
    if(e.key==='ArrowLeft')step(-1);
    if(e.key==='ArrowRight')step(1);
    if(e.key==='Tab'){
      var f=$$('button,select,input,[tabindex]',el).filter(function(x){return x.offsetParent!==null;});
      if(!f.length)return;
      var a=f[0],b=f[f.length-1];
      if(e.shiftKey&&document.activeElement===a){e.preventDefault();b.focus();}
      else if(!e.shiftKey&&document.activeElement===b){e.preventDefault();a.focus();}
    }
  });
  on($('#lbStyle'),'change',function(e){style=e.target.value;schedule();});
  on($('#lbPal'),'change',function(e){P.palette=e.target.value;schedule();});
  rangeBind('lbStroke',function(v){P.stroke=v;schedule();},function(v){return v.toFixed(2);});
  rangeBind('lbDensity',function(v){P.density=v;schedule();},function(v){return v.toFixed(2);});
  rangeBind('lbWet',function(v){P.wet=v;schedule();},function(v){return v.toFixed(2);});
  rangeBind('lbGrain',function(v){P.grain=v;schedule();},function(v){return Math.round(v*100)+'%';});
  on($('#lbSeed'),'click',function(){P.seed=Math.floor(Math.random()*9999);schedule();});
  on($('#lbExport'),'click',function(){try{download(cv.toDataURL('image/png'),'reslex-'+style+'-'+items[idx].scene+'.png');toast('Кадр сохранён: '+STYLE_NAMES[style]+'.');}catch(e){toast('Экспорт не удался.');}});
  on($('#lbToStudio'),'click',function(){
    var it=items[idx];
    ST.style=style;ST.scene=it.scene;ST.palette=P.palette;ST.seed=P.seed;
    $('#stStyle').value=style;$('#stScene').value=it.scene;$('#stPal').value=P.palette;
    close();
    if(openShop)openShop('style',true);
    if(studioRedraw)studioRedraw();
    if(style!=='photo'){studioSheetStyle=style;if(rebuildStudioSheet)rebuildStudioSheet();}
    toast('Кадр встал на станок цеха стилизации.');
  });
  on(window,'resize',function(){if(el.classList.contains('open'))schedule();});
  LB={open:open,close:close};
});
safe('pano',function(){
  var view=$('#panoView'),scale=$('#panoScale');if(!view)return;
  var sect=$('#shop-pano'),htCv=$('#htPano');
  var layers=[{g:$('#pfL'),f:0.35},{g:$('#pwL'),f:0.6},{g:$('#pnL'),f:1}],W=1600;
  var TIMES={
    dawn:{sky:['#2b2b2b','#A50409','#FFB300'],pf:'#333333',pw:'#3a1013',pn:'#161616',pr:'#ffd9a8',stars:0.2,lamps:0.45,sun:{x:1050,y:222,r:26,c:'#FFD9A0'},fog:'#d9a58a',label:'рассвет'},
    day:{sky:['#dfe3e6','#f2f2f2','#ffffff'],pf:'#8c8c8c',pw:'#b9bfc4',pn:'#3c3c3c',pr:'#ffffff',stars:0,lamps:0,sun:{x:820,y:52,r:24,c:'#ffffff'},fog:'#e8e2d2',label:'полдень'},
    dusk:{sky:['#101010','#7A0307','#E20612'],pf:'#1c1c1c',pw:'#26060a',pn:'#0d0d0d',pr:'#ff9aa2',stars:0.5,lamps:0.85,sun:{x:380,y:222,r:30,c:'#FFB300'},fog:'#E20612',label:'закат'},
    night:{sky:['#0a0a0a','#161616','#242424'],pf:'#141414',pw:'#101010',pn:'#080808',pr:'#6b6b6b',stars:1,lamps:1,sun:{x:980,y:64,r:19,c:'#f2f2f2'},fog:'#242424',label:'ночь'}
  };
  var st={off:340,vel:0,drift:RM?0:12,fov:1,paused:false,fog:true,refl:true,time:'dusk',dragging:false};
  var comp=$('#compass'),hint=$('#panoHint'),DIRS=['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'];
  function applyTime(k){
    st.time=k;var p=TIMES[k];
    view.style.setProperty('--sky1',p.sky[0]);view.style.setProperty('--sky2',p.sky[1]);view.style.setProperty('--sky3',p.sky[2]);view.style.setProperty('--fogc',p.fog);
    $$('[data-f="pf"]',sect).forEach(function(e){e.setAttribute('fill',p.pf);});
    $$('[data-f="pw"]',sect).forEach(function(e){e.setAttribute('fill',p.pw);});
    $$('[data-f="pn"]',sect).forEach(function(e){e.setAttribute('fill',p.pn);});
    $$('[data-s="pf"]',sect).forEach(function(e){e.setAttribute('stroke',p.pf);});
    $$('[data-s="pr"]',sect).forEach(function(e){e.setAttribute('stroke',p.pr);});
    $$('[data-o="stars"]',sect).forEach(function(e){e.setAttribute('opacity',String(p.stars));});
    $$('[data-o="lamps"]',sect).forEach(function(e){e.setAttribute('opacity',String(p.lamps));});
    var s=$('#sun'),g2=$('#sunGlow');
    if(s){s.setAttribute('cx',p.sun.x);s.setAttribute('cy',p.sun.y);s.setAttribute('r',p.sun.r);s.setAttribute('fill',p.sun.c);}
    if(g2){g2.setAttribute('cx',p.sun.x);g2.setAttribute('cy',p.sun.y);g2.setAttribute('r',p.sun.r*2.1);g2.setAttribute('fill',p.sun.c);g2.setAttribute('opacity',k==='day'?'0.35':'0.22');}
  }
  function applyFog(){view.style.setProperty('--fogA',st.fog?'0.32':'0');}
  function applyRefl(){$$('[data-o="refl"]',sect).forEach(function(e){e.setAttribute('opacity',st.refl?'0.14':'0');});}
  var lastDeg=-1;
  function lx(f){var x=-((st.off*f)%W);if(x>0)x-=W;return x;}
  function draw(){
    layers.forEach(function(L){if(L.g)L.g.setAttribute('transform','translate('+lx(L.f).toFixed(1)+' 0)');});
    var deg=Math.round(((st.off*0.225)%360+360)%360);
    if(deg!==lastDeg&&comp){lastDeg=deg;comp.textContent=deg+'° '+DIRS[Math.round(deg/45)%8];}
  }
  function buildSVG(w,h){
    var p=TIMES[st.time],defs=$$('.ply',view).map(function(s){return $('defs',s).innerHTML;}).join('');
    function mk(id,f){return '<g transform="translate('+lx(f).toFixed(1)+' '+(h-360)+')">'+document.getElementById(id).innerHTML+'</g>';}
    var s=$('#sun'),sx=s.getAttribute('cx'),sy=s.getAttribute('cy'),sr=s.getAttribute('r'),sc2=s.getAttribute('fill');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><defs><linearGradient id="xs" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+p.sky[0]+'"/><stop offset="0.55" stop-color="'+p.sky[1]+'"/><stop offset="0.8" stop-color="'+p.sky[2]+'"/></linearGradient>'+defs+'</defs><rect width="'+w+'" height="'+h+'" fill="url(#xs)"/><circle cx="'+sx+'" cy="'+(sy-20)+'" r="'+(sr*2.1)+'" fill="'+sc2+'" opacity="0.22"/><circle cx="'+sx+'" cy="'+(sy-20)+'" r="'+sr+'" fill="'+sc2+'"/><g transform="translate(0 '+h+') scale('+st.fov+') translate(0 '+(-h)+')">'+mk('pfL',0.35)+mk('pwL',0.6)+mk('pnL',1)+'</g>'+(st.fog?'<rect y="'+(h-170)+'" width="'+w+'" height="120" fill="'+p.fog+'" opacity="0.3"/>':'')+'</svg>';
  }
  function toImg(txt,cb){var b=new Blob([txt],{type:'image/svg+xml;charset=utf-8'}),u=URL.createObjectURL(b),im=new Image();
    im.onload=function(){cb(im);URL.revokeObjectURL(u);};im.onerror=function(){URL.revokeObjectURL(u);};im.src=u;}
  var htPend=false;
  panoRaster=function(){
    if(!BW||htPend)return;
    var w=view.clientWidth,h=view.clientHeight;if(w<10||h<10)return;
    htPend=true;
    toImg(buildSVG(w,h),function(im){
      htPend=false;var d=Math.min(2,window.devicePixelRatio||1);
      htCv.width=Math.round(w*d);htCv.height=Math.round(h*d);
      var c=htCv.getContext('2d');c.setTransform(d,0,0,d,0,0);halftone(im,w,h,c,w,h,5,false);
    });
  };
  register(view,function(){panoRaster();});
  var lastHt=0;
  var loop=makeLoop(function(dt,t){
    if(!st.dragging){if(!st.paused)st.off+=st.drift*dt;st.off+=st.vel*dt;st.vel*=Math.pow(0.06,dt);if(Math.abs(st.vel)<1)st.vel=0;}
    draw();
    if(BW&&t-lastHt>(st.dragging?70:150)){lastHt=t;panoRaster();}
  });
  watchVis(view,loop);
  var lxp=0,ltp=0;
  on(view,'pointerdown',function(e){st.dragging=true;st.vel=0;lxp=e.clientX;ltp=performance.now();view.classList.add('grabbing');try{view.setPointerCapture(e.pointerId);}catch(err){}if(hint)hint.classList.add('hide');});
  on(view,'pointermove',function(e){if(!st.dragging)return;var dx=e.clientX-lxp,n=performance.now(),dt=Math.max(8,n-ltp);st.off-=dx;st.vel=-dx/dt*400;lxp=e.clientX;ltp=n;draw();});
  function up(){st.dragging=false;view.classList.remove('grabbing');}
  on(view,'pointerup',up);on(view,'pointercancel',up);
  rangeBind('pnFov',function(v){st.fov=v;scale.style.transform='scale('+v+')';},function(v){return v.toFixed(2)+'×';});
  rangeBind('pnDrift',function(v){st.drift=v;},function(v){return String(Math.round(v));});
  on($('#pnPause'),'change',function(e){st.paused=e.target.checked;});
  on($('#pnTime'),'change',function(e){applyTime(e.target.value);});
  on($('#pnFogT'),'change',function(e){st.fog=e.target.checked;applyFog();});
  on($('#pnRefl'),'change',function(e){st.refl=e.target.checked;applyRefl();});
  on($('#pnRand'),'click',function(){
    var ks=Object.keys(TIMES),k=ks[Math.floor(Math.random()*ks.length)];
    $('#pnTime').value=k;applyTime(k);st.off=Math.random()*W;st.vel=0;
    setRange('pnFov',(0.85+Math.random()*0.45).toFixed(2));draw();panoRaster();toast('Новый ракурс: '+TIMES[k].label+'.');});
  on($('#pnReset'),'click',function(){
    st.off=340;st.vel=0;st.paused=false;$('#pnPause').checked=false;
    st.fog=true;$('#pnFogT').checked=true;applyFog();st.refl=true;$('#pnRefl').checked=true;applyRefl();
    $('#pnTime').value='dusk';applyTime('dusk');setRange('pnFov',1);setRange('pnDrift',RM?0:12);draw();panoRaster();});
  on($('#pnShot'),'click',function(){
    if(BW&&htCv.width>10){download(htCv.toDataURL('image/png'),'reslex-panorama-raster.png');toast('Открытка сохранена растром.');return;}
    var w=Math.max(600,view.clientWidth),h=340;
    toImg(buildSVG(w,h),function(im){
      var c=document.createElement('canvas');c.width=w*2;c.height=h*2;
      var x=c.getContext('2d');x.scale(2,2);x.drawImage(im,0,0,w,h);
      download(c.toDataURL('image/png'),'reslex-panorama.png');toast('Открытка с набережной сохранена.');});});
  on(window,'resize',function(){panoRaster();});
  applyTime('dusk');applyFog();applyRefl();draw();if(RM)setRange('pnDrift',0);
  var PLANETS=[
    {title:'Дворцовая, 6 утра',time:'dawn',off:120,meta:['32 кадра','штатив 1,2 м','сшивка 2:1'],no:'360·01'},
    {title:'Стрелка в снегопад',time:'dusk',off:640,meta:['48 кадров','ISO 400','надир закрыт'],no:'360·02'},
    {title:'Крыши Васильевского',time:'day',off:1020,meta:['24 кадра','дрон-штатив','ветер 6 м/с'],no:'360·03'},
    {title:'Двор-колодец ночью',time:'night',off:300,meta:['60 кадров','выдержка 4 с','звёзды видны'],no:'360·04'}
  ];
  var host=$('#sheetPano');
  PLANETS.forEach(function(p,i){
    var f=makeFrame({title:p.title,no:p.no,meta:p.meta,badge:'маленькая планета',red:i===1,act:'В просмотрщик →'});
    host.appendChild(f.el);
    var job=function(){
      var box=f.canvas.parentElement.getBoundingClientRect();
      var Wp=Math.max(140,Math.round(box.width||300)),Hp=Math.max(98,Math.round(box.height||Wp*0.7)),d=Math.min(1.5,window.devicePixelRatio||1);
      var c=document.createElement('canvas');c.width=Math.round(Wp*d);c.height=Math.round(Hp*d);
      var x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);
      var T=TIMES[p.time],cx=Wp/2,cy=Hp/2,R=Math.min(Wp,Hp)*0.31;
      var g=x.createLinearGradient(0,0,0,Hp);g.addColorStop(0,T.sky[0]);g.addColorStop(0.6,T.sky[1]);g.addColorStop(1,T.sky[2]);
      x.fillStyle=g;x.fillRect(0,0,Wp,Hp);
      var rr=rng(i*13+5);
      if(T.stars>0){x.fillStyle='#fff';for(var s=0;s<70;s++){x.globalAlpha=T.stars*(0.3+rr()*0.7);x.beginPath();x.arc(rr()*Wp,rr()*Hp,rr()*1.3,0,6.2832);x.fill();}x.globalAlpha=1;}
      var gg=x.createRadialGradient(cx,cy,R*0.6,cx,cy,R*2.1);gg.addColorStop(0,T.pw);gg.addColorStop(1,'rgba(0,0,0,0)');
      x.fillStyle=gg;x.beginPath();x.arc(cx,cy,R*2.1,0,6.2832);x.fill();
      x.save();x.beginPath();x.arc(cx,cy,R,0,6.2832);x.clip();
      var wg=x.createRadialGradient(cx,cy,0,cx,cy,R);wg.addColorStop(0,T.pn);wg.addColorStop(1,T.pw);
      x.fillStyle=wg;x.fillRect(cx-R,cy-R,R*2,R*2);x.restore();
      var rr2=rng(i*7+3);
      for(var a=0;a<360;a+=6){
        var rad=(a+p.off*0.2)*Math.PI/180,bh=(0.10+rr2()*0.26)*R;
        x.save();x.translate(cx+Math.cos(rad)*R,cy+Math.sin(rad)*R);x.rotate(rad+Math.PI/2);
        x.fillStyle=T.pf;x.fillRect(-R*0.055,-bh,R*0.11,bh);
        if(rr2()<0.25)x.fillRect(-R*0.012,-bh-R*0.22,R*0.024,R*0.22);
        if(rr2()<0.3&&T.lamps>0){x.fillStyle='#FFB300';x.globalAlpha=T.lamps;x.beginPath();x.arc(0,-bh-R*0.04,R*0.022,0,6.2832);x.fill();x.globalAlpha=1;}
        x.restore();
      }
      x.strokeStyle='rgba(255,255,255,.25)';x.lineWidth=1;x.beginPath();x.arc(cx,cy,R,0,6.2832);x.stroke();
      if(BW)artHalftone(c,c.width,c.height,x,Wp,Hp,5,false);
      paintInto(f.canvas,c);
    };
    bindFrameCanvas(f.canvas,job);
    on(f.el,'click',function(){
      $('#pnTime').value=p.time;applyTime(p.time);st.off=p.off;st.vel=0;draw();panoRaster();
      view.scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});toast('«'+p.title+'» развёрнута в ленту.');});
  });
});
safe('scan',function(){
  var cv=$('#scCanvas'),stage=$('#scStage');if(!cv)return;
  var dotsEl=$('#scDots'),coverEl=$('#scCover'),stateEl=$('#scState'),capEl=$('#scCap');
  var PALS={red:['#2b0507','#A50409','#E20612','#FF6A5A','#FFECEA'],amber:['#3a2408','#8a5a10','#c88a1a','#e8b84a','#f6ecd7'],graphite:['#20201f','#4a4a48','#7d7d7a','#b5b5b0','#f0efe9']};
  var grayRamp=buildRamp(PALS.graphite,32);
  function gs(c,w){return function(t){return ART.gauss(c,w,t);};}
  var PROF={
    amphora:{name:'Амфора',f:function(t){return 0.17+0.36*gs(0.40,0.24)(t)+0.05*gs(0.02,0.10)(t)+0.11*gs(0.985,0.05)(t)-0.05*gs(0.78,0.10)(t);}},
    goblet:{name:'Кубок',f:function(t){return 0.07+0.34*gs(0.82,0.20)(t)+0.16*gs(0.02,0.09)(t)+0.05*gs(0.42,0.05)(t);}},
    column:{name:'Колонна',f:function(t){return 0.22+0.06*Math.cos(t*22)+0.10*gs(0.03,0.06)(t)+0.10*gs(0.97,0.06)(t);}},
    orb:{name:'Сфера-ваза',f:function(t){return Math.max(0.04,0.46*Math.sin(Math.PI*clamp(t,0.001,0.999))+0.05*gs(0.99,0.04)(t));}}
  };
  var st={n:9000,size:1.6,speed:RM?0:0.5,pitch:12*Math.PI/180,zoom:1,wire:false,pal:'red',p:0,yaw:0.6,vel:0,dragging:false,profile:'amphora'};
  var pts=null,rings=[],ramp=buildRamp(PALS.red,32);
  var off=document.createElement('canvas'),octx=off.getContext('2d');
  function prof(t){return PROF[st.profile].f(t);}
  function build(n){
    pts=new Float32Array(n*3);var r0=rng(99);
    for(var i=0;i<n;i++){var t=r0(),th=r0()*6.2832,r=prof(t)*(1+(r0()-0.5)*0.05);
      pts[i*3]=r*Math.cos(th);pts[i*3+1]=(t-0.5)*2.1;pts[i*3+2]=r*Math.sin(th);}
    rings=[];
    for(var k=0;k<15;k++){var t2=(k+0.5)/15,r2=prof(t2),ring=[];
      for(var j=0;j<=64;j++){var th2=j/64*6.2832;ring.push([r2*Math.cos(th2),(t2-0.5)*2.1,r2*Math.sin(th2)]);}rings.push(ring);}
    if(dotsEl)dotsEl.textContent=fmtN.format(n)+' точек';
  }
  function proj(x,y,z,cy,sy,cp,sp,cx,cyp,S){
    var X=x*cy+z*sy,Z=-x*sy+z*cy,Y=y*cp-Z*sp,Z2=y*sp+Z*cp,s=3.4/(3.4-Z2);
    return [cx+X*s*S,cyp-Y*s*S,Z2,s];
  }
  var lastCover=-1;
  var loop=makeLoop(function(dt){
    var f=fitCanvas(cv);if(!f)return;
    var w=f.w,h=f.h;
    if(!st.dragging){st.yaw+=st.speed*dt+st.vel*dt;st.vel*=Math.pow(0.05,dt);}
    if(st.p<1){st.p=Math.min(1,st.p+dt*0.22);if(st.p>=1&&stateEl){stateEl.textContent='скан завершён';stateEl.classList.add('done');}}
    var cov=Math.round(st.p*100);
    if(cov!==lastCover&&coverEl){lastCover=cov;coverEl.textContent=cov+'%';}
    var ctx=f.ctx;
    if(BW){if(off.width!==w||off.height!==h){off.width=w;off.height=h;}ctx=octx;ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);}
    else ctx.clearRect(0,0,w,h);
    var use=BW?grayRamp:ramp,cy=Math.cos(st.yaw),sy=Math.sin(st.yaw),cp=Math.cos(st.pitch),sp=Math.sin(st.pitch);
    var cx=w/2,cyp=h/2+6,S=Math.min(w,h)*0.36*st.zoom,yc=1.05-2.1*st.p;
    if(st.wire){ctx.strokeStyle=use[10];ctx.globalAlpha=0.3;ctx.lineWidth=1;
      rings.forEach(function(r){ctx.beginPath();r.forEach(function(p,i){var q=proj(p[0],p[1],p[2],cy,sy,cp,sp,cx,cyp,S);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);});ctx.stroke();});
      ctx.globalAlpha=1;}
    for(var i=0;i<st.n;i++){
      var x=pts[i*3],y=pts[i*3+1],z=pts[i*3+2],q=proj(x,y,z,cy,sy,cp,sp,cx,cyp,S),dp=clamp((q[2]+0.7)/1.4,0,1);
      if(y>=yc){ctx.fillStyle=use[Math.round(dp*31)];ctx.globalAlpha=0.55+dp*0.45;}else{ctx.fillStyle='#111';ctx.globalAlpha=0.09;}
      var s=st.size*(0.55+dp*0.85)*q[3]*0.9;ctx.fillRect(q[0]-s/2,q[1]-s/2,s,s);
    }
    ctx.globalAlpha=1;
    if(st.p<1){
      var t=clamp(yc/2.1+0.5,0,1),r=prof(t)*1.35,a=proj(-r,yc,0,cy,sy,cp,sp,cx,cyp,S),b=proj(r,yc,0,cy,sy,cp,sp,cx,cyp,S);
      ctx.save();
      if(BW){ctx.strokeStyle='#111';ctx.lineWidth=2;}
      else{var g=ctx.createLinearGradient(a[0],a[1],b[0],b[1]);g.addColorStop(0,'rgba(226,6,18,0)');g.addColorStop(0.5,'rgba(226,6,18,.95)');g.addColorStop(1,'rgba(226,6,18,0)');ctx.strokeStyle=g;ctx.lineWidth=2;ctx.shadowColor='rgba(255,36,54,.8)';ctx.shadowBlur=12;}
      ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.restore();
    }
    if(BW)halftone(off,w,h,f.ctx,w,h,5,false);
  });
  watchVis(stage,loop);build(st.n);
  rangeBind('scDensity',function(v){st.n=v;build(v);},function(v){return fmtN.format(v);});
  rangeBind('scSize',function(v){st.size=v;},function(v){return v.toFixed(1);});
  rangeBind('scSpeed',function(v){st.speed=v;},function(v){return v.toFixed(2);});
  rangeBind('scPitch',function(v){st.pitch=v*Math.PI/180;},function(v){return Math.round(v)+'°';});
  rangeBind('scZoom',function(v){st.zoom=v;},function(v){return v.toFixed(2)+'×';});
  if(RM)setRange('scSpeed',0);
  on($('#scWire'),'change',function(e){st.wire=e.target.checked;});
  on($('#scPal'),'change',function(e){st.pal=e.target.value;ramp=buildRamp(PALS[st.pal],32);});
  function rescan(){st.p=0;lastCover=-1;if(stateEl){stateEl.textContent='идёт скан…';stateEl.classList.remove('done');}}
  on($('#scRescan'),'click',function(){rescan();toast('Сканер перезаряжен — предмет сканируется заново.');});
  on($('#scReset'),'click',function(){
    setRange('scDensity',9000);setRange('scSize',1.6);setRange('scSpeed',RM?0:0.5);setRange('scPitch',12);setRange('scZoom',1);
    $('#scWire').checked=false;st.wire=false;$('#scPal').value='red';st.pal='red';ramp=buildRamp(PALS.red,32);st.yaw=0.6;st.vel=0;rescan();});
  on($('#scExport'),'click',function(){try{download(cv.toDataURL('image/png'),BW?'reslex-scan-raster.png':'reslex-scan.png');toast(BW?'Облако сохранено растром.':'Облако точек сохранено в PNG.');}catch(e){toast('Экспорт не удался.');}});
  var lxp=0,ltp=0;
  on(stage,'pointerdown',function(e){st.dragging=true;st.vel=0;lxp=e.clientX;ltp=performance.now();stage.classList.add('grabbing');try{stage.setPointerCapture(e.pointerId);}catch(err){}});
  on(stage,'pointermove',function(e){if(!st.dragging)return;var dx=e.clientX-lxp,n=performance.now(),dt=Math.max(8,n-ltp);st.yaw+=dx*0.008;st.vel=dx*0.008/dt*350;lxp=e.clientX;ltp=n;});
  function up(){st.dragging=false;stage.classList.remove('grabbing');}
  on(stage,'pointerup',up);on(stage,'pointercancel',up);
  on(stage,'wheel',function(e){e.preventDefault();setRange('scZoom',clamp(st.zoom*Math.exp(-e.deltaY*0.0012),0.55,2).toFixed(2));},{passive:false});
  var ITEMS=[
    {k:'amphora',title:'Амфора из кабинета',meta:['128 400 точек','скан 6 мин','сеть 240k'],no:'3D·01'},
    {k:'goblet',title:'Кубок с блошиного рынка',meta:['96 200 точек','скан 4 мин','блики матированы'],no:'3D·02'},
    {k:'column',title:'Колонна, фрагмент',meta:['210 800 точек','скан 11 мин','музейный режим'],no:'3D·03'},
    {k:'orb',title:'Сфера-ваза',meta:['88 000 точек','скан 3 мин','поворотный стол'],no:'3D·04'}
  ];
  var host=$('#sheetScan');
  ITEMS.forEach(function(it,i){
    var f=makeFrame({title:it.title,no:it.no,meta:it.meta,badge:'облако точек',act:'На стол сканера →'});
    host.appendChild(f.el);
    var job=function(){
      var box=f.canvas.parentElement.getBoundingClientRect();
      var Ws=Math.max(140,Math.round(box.width||300)),Hs=Math.max(98,Math.round(box.height||Ws*0.7)),d=Math.min(1.5,window.devicePixelRatio||1);
      var c=document.createElement('canvas');c.width=Math.round(Ws*d);c.height=Math.round(Hs*d);
      var x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);
      x.fillStyle='#fff';x.fillRect(0,0,Ws,Hs);
      x.strokeStyle='rgba(0,0,0,.05)';x.lineWidth=1;
      for(var g=0;g<Ws;g+=22){x.beginPath();x.moveTo(g,0);x.lineTo(g,Hs);x.stroke();}
      for(var g2=0;g2<Hs;g2+=22){x.beginPath();x.moveTo(0,g2);x.lineTo(Ws,g2);x.stroke();}
      var P=PROF[it.k].f,N=2600,r0=rng(i*17+3),S=Math.min(Ws,Hs)*0.36,cx=Ws/2,cy=Hs/2,yaw=0.7+i*0.4,pitch=0.22;
      var cyw=Math.cos(yaw),syw=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),rp=buildRamp(PALS.red,32);
      for(var n=0;n<N;n++){
        var t=r0(),th=r0()*6.2832,r=P(t)*(1+(r0()-0.5)*0.05);
        var px=r*Math.cos(th),py=(t-0.5)*2.1,pz=r*Math.sin(th);
        var X=px*cyw+pz*syw,Z=-px*syw+pz*cyw,Y=py*cp-Z*sp,Z2=py*sp+Z*cp,s=3.4/(3.4-Z2),dp=clamp((Z2+0.7)/1.4,0,1);
        x.fillStyle=rp[Math.round(dp*31)];x.globalAlpha=0.5+dp*0.5;
        var sz=1.5*(0.6+dp*0.8)*s;x.fillRect(cx+X*s*S-sz/2,cy-Y*s*S-sz/2,sz,sz);
      }
      x.globalAlpha=1;
      if(BW)artHalftone(c,c.width,c.height,x,Ws,Hs,5,false);
      paintInto(f.canvas,c);
    };
    bindFrameCanvas(f.canvas,job);
    on(f.el,'click',function(){
      st.profile=it.k;build(st.n);rescan();
      if(capEl)capEl.textContent=PROF[it.k].name+' · 1:1 · тяните — вращение, колесо — масштаб';
      stage.scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});toast('«'+it.title+'» встала на стол сканера.');});
  });
});
safe('splat',function(){
  var cv=$('#spCanvas'),stage=$('#spStage');if(!cv)return;
  var iterEl=$('#spIter'),lossEl=$('#spLoss');
  var PALS={red:{stops:['#3a0508','#E20612','#FF8A70'],white:'#ffffff',rim:'#FFB300',name:'Рубин'},
    plasma:{stops:['#2a0a3a','#c81ec8','#3ac8e8'],white:'#f0f6ff',rim:'#ff5ad0',name:'Плазма'},
    silver:{stops:['#26262a','#8a8a92','#e8e8ee'],white:'#ffffff',rim:'#b0b0c0',name:'Серебро'}};
  var st={n:1400,sigma:1,alpha:0.8,speed:1,pal:'red',paused:false,yaw:0.3,vel:0,it:0,loss:0.9,dragging:false,
    light:(function(){var l=[-0.55,0.6,0.58],m=Math.hypot(l[0],l[1],l[2]);return l.map(function(v){return v/m;});})()};
  var px,py,pr,pi,rot,ecc,jit,sx,sy,sz,band,sprites=[],dims=null,vig=null;
  var off=document.createElement('canvas'),octx=off.getContext('2d');
  function sprite(hex){
    var c=document.createElement('canvas');c.width=c.height=64;
    var g=c.getContext('2d'),r=hexRgb(hex),rad=g.createRadialGradient(32,32,0,32,32,30);
    rad.addColorStop(0,'rgba('+r[0]+','+r[1]+','+r[2]+',.95)');rad.addColorStop(0.4,'rgba('+r[0]+','+r[1]+','+r[2]+',.45)');rad.addColorStop(1,'rgba('+r[0]+','+r[1]+','+r[2]+',0)');
    g.fillStyle=rad;g.fillRect(0,0,64,64);return c;
  }
  function buildSprites(){var p=PALS[st.pal];sprites=buildRamp(p.stops,24).map(sprite);sprites.push(sprite(p.white));sprites.push(sprite(p.rim));}
  function scatter(){var w=dims?dims.w:600,h=dims?dims.h:400;
    for(var i=0;i<st.n;i++){px[i]=Math.random()*w;py[i]=Math.random()*h;pr[i]=4+Math.random()*22;pi[i]=Math.random()*26;}
    st.it=0;st.loss=0.9;}
  function build(n){
    st.n=n;px=new Float32Array(n);py=new Float32Array(n);pr=new Float32Array(n);pi=new Float32Array(n);
    rot=new Float32Array(n);ecc=new Float32Array(n);jit=new Float32Array(n);
    sx=new Float32Array(n);sy=new Float32Array(n);sz=new Float32Array(n);band=new Uint8Array(n);
    var GA=Math.PI*(3-Math.sqrt(5));
    for(var i=0;i<n;i++){
      var y=1-2*(i+0.5)/n,r=Math.sqrt(Math.max(0,1-y*y)),ph=i*GA;
      if(i%16===0){band[i]=1;y=-0.30+0.09*Math.sin(3*ph);r=Math.sqrt(Math.max(0,1-y*y));}
      sx[i]=r*Math.cos(ph);sy[i]=y;sz[i]=r*Math.sin(ph);
      rot[i]=Math.random()*Math.PI;ecc[i]=0.55+Math.random()*0.45;jit[i]=Math.random();
    }
    scatter();
  }
  var hudT=0;
  var loop=makeLoop(function(dt){
    var f=fitCanvas(cv);if(!f)return;
    if(!dims||dims.w!==f.w||dims.h!==f.h){dims=f;vig=null;}
    var w=f.w,h=f.h;
    if(!st.dragging&&!st.paused)st.yaw+=0.25*dt+st.vel*dt;
    if(!st.dragging)st.vel*=Math.pow(0.05,dt);
    var cy=Math.cos(st.yaw),syw=Math.sin(st.yaw),cx=w/2,cyp=h/2,S=Math.min(w,h)*0.31;
    var L=st.light,Hv=[L[0],L[1],L[2]+1],hm=Math.hypot(Hv[0],Hv[1],Hv[2]),Hn=[Hv[0]/hm,Hv[1]/hm,Hv[2]/hm];
    var k=st.paused?0:1-Math.exp(-dt*2.2*st.speed),ls=0;
    for(var i=0;i<st.n;i++){
      var X=sx[i]*cy+sz[i]*syw,Z=-sx[i]*syw+sz[i]*cy,Y=sy[i],s=3.6/(3.6-Z);
      var tx=cx+X*s*S,ty=cyp-Y*s*S,tr=S*0.052*(0.7+jit[i]*0.6)*st.sigma*s,ti;
      if(band[i])ti=24;
      else{var dif=Math.max(0,X*L[0]+Y*L[1]+Z*L[2]),spec=Math.pow(Math.max(0,X*Hn[0]+Y*Hn[1]+Z*Hn[2]),36),rim=Math.pow(1-Math.abs(Z),2.6);
        ti=spec>0.55?24:(rim>0.6&&dif<0.3?25:Math.round(dif*23));}
      px[i]+=(tx-px[i])*k;py[i]+=(ty-py[i])*k;pr[i]+=(tr-pr[i])*k;pi[i]+=(ti-pi[i])*k;
      ls+=Math.abs(tx-px[i])+Math.abs(ty-py[i]);
    }
    if(!st.paused){st.it+=dt*st.speed*220;var raw=clamp(ls/(st.n*S*2),0.004,0.95);st.loss+=(raw-st.loss)*Math.min(1,dt*4);}
    var ctx=f.ctx,d=f.d;
    if(BW){if(off.width!==w||off.height!==h){off.width=w;off.height=h;vig=null;}ctx=octx;d=1;ctx.setTransform(1,0,0,1,0,0);}
    ctx.globalCompositeOperation='source-over';ctx.fillStyle='rgba(16,16,16,'+(BW?1:0.5)+')';ctx.fillRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    for(var j=0;j<st.n;j++){
      var idx=clamp(Math.round(pi[j]),0,25),r=Math.max(0.5,pr[j]),rx=r/32,ry=r*ecc[j]/32,c=Math.cos(rot[j]),s2=Math.sin(rot[j]);
      ctx.setTransform(d*rx*c,d*rx*s2,-d*ry*s2,d*ry*c,d*px[j],d*py[j]);
      ctx.globalAlpha=st.alpha*0.85;ctx.drawImage(sprites[idx],-32,-32);
    }
    ctx.setTransform(d,0,0,d,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    if(!vig){vig=ctx.createRadialGradient(w/2,h/2,Math.min(w,h)*0.32,w/2,h/2,Math.max(w,h)*0.72);vig.addColorStop(0,'rgba(16,16,16,0)');vig.addColorStop(1,'rgba(8,8,8,.85)');}
    ctx.fillStyle=vig;ctx.fillRect(0,0,w,h);
    if(BW)halftone(off,w,h,f.ctx,w,h,5,true);
    hudT+=dt;
    if(hudT>0.12){hudT=0;if(iterEl)iterEl.textContent=fmtN.format(Math.round(st.it));if(lossEl)lossEl.textContent=st.loss.toFixed(3).replace('.',',');}
  });
  watchVis(stage,loop);dims=fitCanvas(cv);buildSprites();build(st.n);
  rangeBind('spCount',function(v){build(v);},function(v){return fmtN.format(v);});
  rangeBind('spSigma',function(v){st.sigma=v;},function(v){return v.toFixed(2);});
  rangeBind('spAlpha',function(v){st.alpha=v;},function(v){return Math.round(v*100)+'%';});
  rangeBind('spSpeed',function(v){st.speed=v;},function(v){return v.toFixed(2);});
  on($('#spPal'),'change',function(e){st.pal=e.target.value;buildSprites();});
  on($('#spPause'),'change',function(e){st.paused=e.target.checked;var b=$('.splat-hud b');if(b)b.textContent=st.paused?'пауза':'обучается';});
  on($('#spNoise'),'click',function(){scatter();toast('Сфера сброшена в шум — обучение пошло заново.');});
  on($('#spRand'),'click',function(){var a=Math.random()*6.2832,l=[Math.cos(a)*0.7,0.45+Math.random()*0.4,Math.sin(a)*0.7],m=Math.hypot(l[0],l[1],l[2]);st.light=l.map(function(v){return v/m;});toast('Свет переставлен.');});
  on($('#spExport'),'click',function(){try{download(cv.toDataURL('image/png'),BW?'reslex-splat-raster.png':'reslex-splat.png');toast('Кадр обучения сохранён.');}catch(e){toast('Экспорт не удался.');}});
  var lxp=0,ltp=0;
  on(stage,'pointerdown',function(e){st.dragging=true;st.vel=0;lxp=e.clientX;ltp=performance.now();stage.classList.add('grabbing');try{stage.setPointerCapture(e.pointerId);}catch(err){}});
  on(stage,'pointermove',function(e){if(!st.dragging)return;var dx=e.clientX-lxp,n=performance.now(),dt=Math.max(8,n-ltp);st.yaw+=dx*0.007;st.vel=dx*0.007/dt*300;lxp=e.clientX;ltp=n;});
  function up(){st.dragging=false;stage.classList.remove('grabbing');}
  on(stage,'pointerup',up);on(stage,'pointercancel',up);
  var ITEMS=[
    {pal:'red',n:1800,title:'Рубин с росчерком',meta:['1 800 сплатов','3 000 итераций','loss 0,014'],no:'GS·01'},
    {pal:'plasma',n:2200,title:'Плазма, ночная съёмка',meta:['2 200 сплатов','4 200 итераций','loss 0,021'],no:'GS·02'},
    {pal:'silver',n:1200,title:'Серебро, студийный свет',meta:['1 200 сплатов','2 400 итераций','loss 0,018'],no:'GS·03'}
  ];
  var host=$('#sheetSplat');
  ITEMS.forEach(function(it,i){
    var f=makeFrame({title:it.title,no:it.no,meta:it.meta,badge:PALS[it.pal].name,red:it.pal==='red',act:'Переобучить →'});
    host.appendChild(f.el);
    var job=function(){
      var box=f.canvas.parentElement.getBoundingClientRect();
      var Wp=Math.max(140,Math.round(box.width||300)),Hp=Math.max(98,Math.round(box.height||Wp*0.7)),d=Math.min(1.5,window.devicePixelRatio||1);
      var c=document.createElement('canvas');c.width=Math.round(Wp*d);c.height=Math.round(Hp*d);
      var x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);
      x.fillStyle='#101010';x.fillRect(0,0,Wp,Hp);
      var P=PALS[it.pal],spr=buildRamp(P.stops,16).map(sprite),wh=sprite(P.white),rm=sprite(P.rim);
      var N=Math.round(it.n*0.55),GA=Math.PI*(3-Math.sqrt(5)),S=Math.min(Wp,Hp)*0.3,cx=Wp/2,cy=Hp/2,yaw=0.6+i,L=[-0.55,0.6,0.58];
      x.globalCompositeOperation='lighter';
      for(var n=0;n<N;n++){
        var y=1-2*(n+0.5)/N,r=Math.sqrt(Math.max(0,1-y*y)),ph=n*GA;
        var X=r*Math.cos(ph),Y=y,Z=r*Math.sin(ph);
        if(n%16===0){Y=-0.3+0.09*Math.sin(3*ph);var rr=Math.sqrt(Math.max(0,1-Y*Y));X=rr*Math.cos(ph);Z=rr*Math.sin(ph);}
        var Xr=X*Math.cos(yaw)+Z*Math.sin(yaw),Zr=-X*Math.sin(yaw)+Z*Math.cos(yaw),s=3.6/(3.6-Zr),dd=Math.max(0,Xr*L[0]+Y*L[1]+Zr*L[2]);
        var img=(n%16===0)?wh:(Math.pow(1-Math.abs(Zr),2.6)>0.6&&dd<0.3?rm:spr[clamp(Math.round(dd*15),0,15)]);
        var rad=S*0.055*(0.8+((n*37)%10)/14)*s;
        x.globalAlpha=0.75;x.drawImage(img,cx+Xr*s*S-rad,cy-Y*s*S-rad,rad*2,rad*2);
      }
      x.globalAlpha=1;x.globalCompositeOperation='source-over';
      if(BW)artHalftone(c,c.width,c.height,x,Wp,Hp,5,true);
      paintInto(f.canvas,c);
    };
    bindFrameCanvas(f.canvas,job);
    on(f.el,'click',function(){
      st.pal=it.pal;$('#spPal').value=it.pal;buildSprites();setRange('spCount',it.n);scatter();
      stage.scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});toast('«'+it.title+'» пошла на переобучение.');});
  });
});
safe('laser',function(){
  var cv=$('#lzCanvas'),stage=$('#lzStage');if(!cv)return;
  var MATS={
    ply:{base:'#d8b183',grain:'#c09566',char:'#4a2f18',cut:'#20120a',smoke:'#cdc6bb',kind:'wood'},
    acr:{base:'#2f3f4a',grain:'#3a4d59',char:'#101c23',cut:'#050c10',smoke:'#a8bcc7',kind:'metal'},
    card:{base:'#cbab80',grain:'#bb9a6e',char:'#5a3d1e',cut:'#2a1a08',smoke:'#d8cfc2',kind:'wood'},
    leather:{base:'#8d5c3b',grain:'#7a4d31',char:'#3a2213',cut:'#180d06',smoke:'#cbb9a8',kind:'wood'}
  };
  function keySwash(){var p=[];for(var i=0;i<=26;i++){var t=i/26;p.push([140+t*120,232-Math.sin(t*Math.PI)*26-t*10]);}return p;}
  var JOBS=[
    {id:'gear',title:'Шестерёнка-подставка',no:'LZ·01',meta:['фанера 3 мм','2 прохода','600 мм/мин'],field:[400,400],mat:'ply',
      cut:function(){var a=[{pts:gearPoly(200,200,142,118,16),closed:true},{pts:circlePoly(200,200,45,40),closed:true}];
        for(var i=0;i<6;i++){var ang=i/6*6.2832;a.push({pts:circlePoly(200+Math.cos(ang)*88,200+Math.sin(ang)*88,12,20),closed:true});}return a;},
      engrave:function(){return [{pts:circlePoly(200,200,104,64),closed:true}];}},
    {id:'map',title:'Нева, прорезная карта',no:'LZ·02',meta:['фанера 3 мм','карта 280×220','гравировка улиц'],field:[400,400],mat:'ply',
      cut:function(){var up=[],dn=[];
        for(var i=0;i<=30;i++){var t=i/30,x=70+t*260,y=200+Math.sin(t*5.2)*34;up.push([x,y-13]);dn.push([x,y+13]);}
        return [{pts:rectPoly(60,90,280,220),closed:true},{pts:up.concat(dn.reverse()),closed:true}];},
      engrave:function(){var a=[];for(var i=0;i<5;i++)a.push({pts:[[70,110+i*42],[330,110+i*42]],closed:false});
        for(var j=0;j<4;j++)a.push({pts:[[95+j*62,100],[95+j*62,300]],closed:false});return a;}},
    {id:'shade',title:'Абажур с перфорацией',no:'LZ·03',meta:['фанера 3 мм','45 отверстий','обдув обязателен'],field:[400,400],mat:'ply',
      cut:function(){var a=[{pts:roundRectPoly(78,118,244,164,18),closed:true}];
        for(var r=0;r<5;r++)for(var c=0;c<9;c++)a.push({pts:circlePoly(102+c*24,146+r*28,7,16),closed:true});return a;},
      engrave:function(){return [{pts:roundRectPoly(88,128,224,144,12),closed:true}];}},
    {id:'key',title:'Брелок «Реслекс»',no:'LZ·04',meta:['акрил 3 мм','росчерк логотипа','1 проход'],field:[400,400],mat:'acr',
      cut:function(){return [{pts:circlePoly(200,205,82,64),closed:true},{pts:circlePoly(200,112,7,16),closed:true}];},
      engrave:function(){return [{pts:circlePoly(200,205,70,64),closed:true},{pts:keySwash(),closed:false}];}}
  ];
  var st={job:0,mat:'ply',power:85,feed:600,passes:2,kerf:0.15,air:true,grid:false,engrave:true,
    running:!RM,i:0,d:0,pass:0,time:0,done:false,particles:[],moves:[],cutLen:1};
  function loadJob(idx){
    st.job=idx;var j=JOBS[idx],b=buildMoves(j.cut());
    st.moves=b.moves;st.cutLen=Math.max(1,b.cutLen);
    st.i=0;st.d=0;st.pass=0;st.time=0;st.done=false;st.particles=[];
    var e=$('#lzJob');if(e)e.textContent=j.title;
    var s=$('#lzState');if(s){s.textContent='рез идёт';s.classList.remove('done');}
  }
  function headPos(){
    if(!st.moves.length)return [0,0,false];
    var m=st.moves[Math.min(st.i,st.moves.length-1)],t=clamp(st.d/Math.max(0.001,m.len),0,1);
    return [m.ax+(m.bx-m.ax)*t,m.ay+(m.by-m.ay)*t,m.cut];
  }
  function draw(ctx,w,h,full){
    var j=JOBS[st.job],M=MATS[st.mat],mp=mapper(w,h,j.field[0],j.field[1],16);
    ctx.fillStyle='#ece7de';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='rgba(0,0,0,.09)';ctx.lineWidth=1;
    for(var gy=mp.oy;gy<mp.oy+j.field[1]*mp.s;gy+=10){ctx.beginPath();ctx.moveTo(mp.ox,gy);ctx.lineTo(mp.ox+j.field[0]*mp.s,gy);ctx.stroke();}
    var sx=Math.round(mp.ox),sy=Math.round(mp.oy),sw=Math.round(j.field[0]*mp.s),sh=Math.round(j.field[1]*mp.s);
    ctx.save();ctx.shadowColor='rgba(0,0,0,.28)';ctx.shadowBlur=12;ctx.shadowOffsetY=3;
    ctx.drawImage(stockTex('lz_'+st.mat,sw,sh,M.base,M.grain,M.kind,11),sx,sy,sw,sh);ctx.restore();
    if(st.grid){
      ctx.strokeStyle='rgba(226,6,18,.22)';ctx.lineWidth=0.6;
      for(var gx=0;gx<=j.field[0];gx+=20){ctx.beginPath();ctx.moveTo(mp.X(gx),mp.Y(0));ctx.lineTo(mp.X(gx),mp.Y(j.field[1]));ctx.stroke();}
      for(var gy2=0;gy2<=j.field[1];gy2+=20){ctx.beginPath();ctx.moveTo(mp.X(0),mp.Y(gy2));ctx.lineTo(mp.X(j.field[0]),mp.Y(gy2));ctx.stroke();}
    }
    var kerfPx=Math.max(0.8,st.kerf*mp.s*3.2);
    if(st.engrave){
      ctx.save();ctx.strokeStyle=M.char;ctx.globalAlpha=0.42;ctx.lineWidth=Math.max(0.6,kerfPx*0.5);ctx.lineCap='round';
      j.engrave().forEach(function(p){ctx.beginPath();p.pts.forEach(function(q,i2){i2?ctx.lineTo(mp.X(q[0]),mp.Y(q[1])):ctx.moveTo(mp.X(q[0]),mp.Y(q[1]));});if(p.closed)ctx.closePath();ctx.stroke();});
      ctx.restore();
    }
    var passesDone=full?st.passes:st.pass;
    ctx.lineCap='round';
    for(var p=0;p<passesDone;p++){
      ctx.strokeStyle=mixHex(M.char,M.cut,p/Math.max(1,st.passes-1));
      ctx.globalAlpha=0.55+0.2*p;ctx.lineWidth=kerfPx*(1+p*0.16)*(st.air?0.9:1.25);
      ctx.beginPath();
      st.moves.forEach(function(m){if(!m.cut)return;ctx.moveTo(mp.X(m.ax),mp.Y(m.ay));ctx.lineTo(mp.X(m.bx),mp.Y(m.by));});
      ctx.stroke();
    }
    ctx.globalAlpha=1;
    if(!full&&!st.done){
      ctx.strokeStyle=mixHex(M.char,M.cut,st.pass/Math.max(1,st.passes-1));
      ctx.globalAlpha=0.6;ctx.lineWidth=kerfPx*(1+st.pass*0.16)*(st.air?0.9:1.25);
      ctx.beginPath();
      for(var i=0;i<st.i&&i<st.moves.length;i++){var m=st.moves[i];if(!m.cut)continue;ctx.moveTo(mp.X(m.ax),mp.Y(m.ay));ctx.lineTo(mp.X(m.bx),mp.Y(m.by));}
      var cur=st.moves[st.i];
      if(cur&&cur.cut){var hp=headPos();ctx.moveTo(mp.X(cur.ax),mp.Y(cur.ay));ctx.lineTo(mp.X(hp[0]),mp.Y(hp[1]));}
      ctx.stroke();ctx.globalAlpha=1;
    }
    if(full||st.done){
      ctx.strokeStyle=M.cut;ctx.lineWidth=Math.max(0.6,kerfPx*0.5);ctx.globalAlpha=0.95;
      ctx.beginPath();st.moves.forEach(function(m){if(!m.cut)return;ctx.moveTo(mp.X(m.ax),mp.Y(m.ay));ctx.lineTo(mp.X(m.bx),mp.Y(m.by));});
      ctx.stroke();ctx.globalAlpha=1;
    }
    if(!full){
      st.particles.forEach(function(pt){ctx.globalAlpha=clamp(pt.life,0,1)*0.5;ctx.fillStyle=M.smoke;ctx.beginPath();ctx.arc(pt.x,pt.y,pt.r,0,6.2832);ctx.fill();});
      ctx.globalAlpha=1;
      if(!st.done){
        var hp2=headPos(),hx=mp.X(hp2[0]),hy=mp.Y(hp2[1]);
        ctx.strokeStyle='rgba(20,20,20,.35)';ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(0,hy);ctx.lineTo(w,hy);ctx.stroke();
        ctx.beginPath();ctx.moveTo(hx,0);ctx.lineTo(hx,h);ctx.stroke();
        if(hp2[2]){var glow=ctx.createRadialGradient(hx,hy,0,hx,hy,18);
          glow.addColorStop(0,'rgba(255,120,90,.95)');glow.addColorStop(0.35,'rgba(226,6,18,.55)');glow.addColorStop(1,'rgba(226,6,18,0)');
          ctx.fillStyle=glow;ctx.beginPath();ctx.arc(hx,hy,18,0,6.2832);ctx.fill();}
        ctx.fillStyle='#1a1a1a';ctx.fillRect(hx-9,hy-13,18,12);
        ctx.fillStyle=BW?'#111':'#E20612';ctx.beginPath();ctx.arc(hx,hy,2.6,0,6.2832);ctx.fill();
      }
    }
    ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=1;ctx.strokeRect(sx+0.5,sy+0.5,sw-1,sh-1);
  }
  var lastProg=-1,lastLen=-1;
  var loop=makeLoop(function(dt){
    var f=fitCanvas(cv);if(!f)return;
    var ctx=f.ctx,w=f.w,h=f.h;
    if(st.running&&!st.done){
      var speed=(st.feed/60)*6,remain=speed*dt,guard=0;
      while(remain>0&&st.i<st.moves.length&&guard++<4000){
        var m=st.moves[st.i],left=m.len-st.d,fac=m.cut?1:4,step=Math.min(left,remain*fac);
        st.d+=step;remain-=step/fac;
        if(m.cut)st.time+=step/speed;
        if(st.d>=m.len-1e-6){st.i++;st.d=0;}
      }
      if(st.i>=st.moves.length){
        st.pass++;st.i=0;st.d=0;
        if(st.pass>=st.passes){st.done=true;st.pass=st.passes;
          var s=$('#lzState');if(s){s.textContent='рез завершён';s.classList.add('done');}
          toast('Лазер закончил: «'+JOBS[st.job].title+'», '+st.passes+' проход(а).');}
      }
      var hp=headPos();
      if(hp[2]&&st.particles.length<(st.air?40:110)){
        var mp=mapper(w,h,JOBS[st.job].field[0],JOBS[st.job].field[1],16);
        st.particles.push({x:mp.X(hp[0]),y:mp.Y(hp[1]),vx:(Math.random()-0.5)*12,vy:-16-Math.random()*22,r:1.5+Math.random()*3.5,life:1});
      }
    }
    st.particles.forEach(function(p){p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=dt*7;p.life-=dt*(st.air?1.5:0.8);});
    st.particles=st.particles.filter(function(p){return p.life>0;});
    draw(ctx,w,h,false);
    if(BW)halftone(cv,cv.width,cv.height,ctx,w,h,5,false);
    var prog=Math.round(((st.pass+(st.i/Math.max(1,st.moves.length)))/st.passes)*100);
    if(prog!==lastProg){lastProg=prog;var e=$('#lzProg');if(e)e.textContent=clamp(prog,0,100)+'%';
      var pe=$('#lzPass');if(pe)pe.textContent=Math.min(st.pass+1,st.passes)+'/'+st.passes;}
    var len=Math.round(st.cutLen*st.pass+st.cutLen*(st.i/Math.max(1,st.moves.length)));
    if(len!==lastLen){lastLen=len;var le=$('#lzLen');if(le)le.textContent=fmtN.format(len)+' мм';
      var te=$('#lzTime');if(te){var mm=Math.floor(st.time/60),ss=Math.floor(st.time%60);te.textContent=mm+':'+String(ss).padStart(2,'0');}}
  });
  watchVis(stage,loop);loadJob(0);
  on($('#lzMat'),'change',function(e){st.mat=e.target.value;});
  rangeBind('lzPower',function(v){st.power=v;},function(v){return Math.round(v)+'%';});
  rangeBind('lzFeed',function(v){st.feed=v;},function(v){return Math.round(v)+' мм/мин';});
  rangeBind('lzPasses',function(v){st.passes=v;st.done=st.pass>=v;},function(v){return String(v);});
  rangeBind('lzKerf',function(v){st.kerf=v;},function(v){return v.toFixed(2)+' мм';});
  on($('#lzAir'),'change',function(e){st.air=e.target.checked;});
  on($('#lzGrid'),'change',function(e){st.grid=e.target.checked;});
  on($('#lzEngrave'),'change',function(e){st.engrave=e.target.checked;});
  var runBtn=$('#lzRun');
  function syncRun(){if(runBtn){runBtn.textContent=st.running?'⏸ Пауза':'▶ Пуск';runBtn.classList.toggle('on',st.running);}}
  on(runBtn,'click',function(){st.running=!st.running;syncRun();});
  on($('#lzReset'),'click',function(){loadJob(st.job);st.running=true;syncRun();lastProg=-1;lastLen=-1;toast('Заготовка заменена — рез пошёл заново.');});
  on($('#lzExport'),'click',function(){try{download(cv.toDataURL('image/png'),BW?'reslex-laser-raster.png':'reslex-laser.png');toast('Кадр реза сохранён.');}catch(e){toast('Экспорт не удался.');}});
  syncRun();
  var host=$('#sheetLaser');
  JOBS.forEach(function(j,i){
    var f=makeFrame({title:j.title,no:j.no,meta:j.meta,badge:'лазер',red:i===3,act:'На стол MK2 →'});
    host.appendChild(f.el);
    var job=function(){
      var box=f.canvas.parentElement.getBoundingClientRect();
      var W=Math.max(140,Math.round(box.width||300)),H=Math.max(98,Math.round(box.height||W*0.7)),d=Math.min(1.5,window.devicePixelRatio||1);
      var c=document.createElement('canvas');c.width=Math.round(W*d);c.height=Math.round(H*d);
      var x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);
      var save={job:st.job,mat:st.mat,pass:st.pass,passes:st.passes,done:st.done,i:st.i,d:st.d,grid:st.grid,engrave:st.engrave,particles:st.particles,moves:st.moves};
      st.job=i;st.mat=j.mat;st.passes=2;st.pass=2;st.done=true;st.grid=false;st.engrave=true;st.particles=[];
      st.moves=buildMoves(j.cut()).moves;
      draw(x,W,H,true);
      st.job=save.job;st.mat=save.mat;st.pass=save.pass;st.passes=save.passes;st.done=save.done;st.i=save.i;st.d=save.d;
      st.grid=save.grid;st.engrave=save.engrave;st.particles=save.particles;st.moves=save.moves;
      if(BW)artHalftone(c,c.width,c.height,x,W,H,5,false);
      paintInto(f.canvas,c);
    };
    bindFrameCanvas(f.canvas,job);
    on(f.el,'click',function(){
      loadJob(i);st.mat=j.mat;$('#lzMat').value=j.mat;st.running=true;syncRun();lastProg=-1;lastLen=-1;
      stage.scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});toast('«'+j.title+'» легла на стол MK2.');});
  });
});
safe('cnc',function(){
  var cv=$('#cncCanvas'),stage=$('#cncStage');if(!cv)return;
  var MATS={
    brass:{base:'#c9a227',grain:'#b8911f',groove:'#7d6210',hi:'#f4e08a',chip:'#e8cf6a',kind:'metal'},
    alu:{base:'#b9bfc4',grain:'#a8b0b6',groove:'#798187',hi:'#eef2f5',chip:'#dfe5e9',kind:'metal'},
    wood:{base:'#c8a06a',grain:'#b78e58',groove:'#7a5a30',hi:'#e8cfa4',chip:'#dfc49a',kind:'wood'},
    pom:{base:'#33383d',grain:'#3d444a',groove:'#1b1f22',hi:'#6b757d',chip:'#8b949b',kind:'metal'}
  };
  var TOOLS={endmill:{w:3.175,name:'Фреза 3,175 мм'},vbit:{w:0.9,name:'V-бит 30°'},engraver:{w:0.3,name:'Гравёр 0,3 мм'}};
  var JOBS=[
    {id:'plate',title:'Шильдик Reslex',no:'CNC·01',meta:['латунь 2 мм','карман + контур','фреза 3,175'],field:[300,180],mat:'brass',strategy:'pocket',tool:'endmill',
      contour:function(){return [{pts:roundRectPoly(40,35,220,110,10),closed:true},{pts:circlePoly(56,51,4,16),closed:true},{pts:circlePoly(244,129,4,16),closed:true}];},
      pocket:function(){return [roundRectPoly(54,49,192,82,6)];}},
    {id:'pcb',title:'Плата, изоляционные канавки',no:'CNC·02',meta:['текстолит','изоляция дорожек','гравёр 0,3'],field:[300,180],mat:'pom',strategy:'contour',tool:'engraver',
      contour:function(){
        var a=[{pts:rectPoly(20,20,260,140),closed:true}];
        a.push({pts:[[40,40],[120,40],[140,60],[240,60]],closed:false});
        a.push({pts:[[40,70],[90,70],[110,90],[200,90],[220,110],[250,110]],closed:false});
        a.push({pts:[[40,100],[70,100],[90,120],[160,120]],closed:false});
        a.push({pts:[[40,130],[240,130]],closed:false});
        for(var i=0;i<5;i++)a.push({pts:circlePoly(60+i*45,145,5,14),closed:true});
        return a;},
      pocket:function(){return [rectPoly(30,30,240,120)];}},
    {id:'neva',title:'Рельеф Невы',no:'CNC·03',meta:['дерево','растровая выборка','шаг 45%'],field:[300,180],mat:'wood',strategy:'raster',tool:'endmill',
      contour:function(){return [{pts:rectPoly(30,30,240,120),closed:true}];},
      pocket:function(){var out=[];
        for(var b=0;b<4;b++){var top=[],bot=[];
          for(var i=0;i<=40;i++){var t=i/40,x=34+t*232,y=52+b*26+Math.sin(t*7+b)*7;top.push([x,y-5]);bot.push([x,y+5]);}
          out.push(top.concat(bot.reverse()));}
        return out;}},
    {id:'rosette',title:'Розетка на латуни',no:'CNC·04',meta:['латунь','V-бит 30°','концентрика'],field:[300,180],mat:'brass',strategy:'contour',tool:'vbit',
      contour:function(){
        var a=[{pts:gearPoly(150,90,74,66,24),closed:true}];
        [56,44,32,20].forEach(function(r){a.push({pts:circlePoly(150,90,r,56),closed:true});});
        for(var i=0;i<12;i++){var ang=i/12*6.2832;
          a.push({pts:[[150+Math.cos(ang)*22,90+Math.sin(ang)*22],[150+Math.cos(ang)*54,90+Math.sin(ang)*54]],closed:false});}
        return a;},
      pocket:function(){return [circlePoly(150,90,56,56)];}}
  ];
  var st={job:0,mat:'brass',strategy:'pocket',tool:'endmill',depth:0.2,feed:400,rpm:8000,step:45,
    running:!RM,i:0,d:0,pass:0,passes:3,done:false,chips:[],moves:[],spin:0,code:[],showCode:true};
  function totalDepth(){return st.tool==='engraver'?0.3:(st.tool==='vbit'?0.6:0.9);}
  function pathsFor(j,strategy,tool,stepPct){
    var paths=j.contour().slice(),tw=TOOLS[tool].w,step=Math.max(0.25,tw*stepPct/100);
    if(strategy==='pocket')j.pocket().forEach(function(poly){paths=paths.concat(hatch(poly,step,0));});
    else if(strategy==='raster')paths=paths.concat(hatch(rectPoly(24,24,j.field[0]-48,j.field[1]-48),step,0));
    return paths;
  }
  function genCode(){
    var lines=['%','O1047 (RESLEX '+JOBS[st.job].id.toUpperCase()+')','G21 G90 G17','G0 Z5.000','M3 S'+st.rpm];
    for(var p=0;p<st.passes;p++){
      lines.push('G1 Z'+(-(st.depth*(p+1))).toFixed(3)+' F120');
      st.moves.forEach(function(m){lines.push((m.cut?'G1':'G0')+' X'+m.bx.toFixed(2)+' Y'+m.by.toFixed(2)+(m.cut?' F'+st.feed:''));});
      lines.push('G0 Z5.000');
    }
    lines.push('M5','G0 X0 Y0','M30','%');
    st.code=lines;
  }
  function buildPath(){
    var j=JOBS[st.job];
    var b=buildMoves(pathsFor(j,st.strategy,st.tool,st.step));
    st.moves=b.moves;
    st.passes=Math.max(1,Math.ceil(totalDepth()/st.depth));
    st.i=0;st.d=0;st.pass=0;st.done=false;st.chips=[];
    genCode();
    var s=$('#cncState');if(s){s.textContent='выборка идёт';s.classList.remove('done');}
    var t=$('#cncTool');if(t)t.textContent=TOOLS[st.tool].name;
    var jb=$('#cncJob');if(jb)jb.textContent=j.title;
  }
  function lineForCurrent(){return 5+st.pass*(st.moves.length+2)+1+Math.min(st.i,Math.max(0,st.moves.length-1));}
  var codeBox=$('#cncCode'),lastLine=-1;
  function renderCode(){
    if(!codeBox)return;
    if(!st.showCode){codeBox.style.display='none';return;}
    codeBox.style.display='block';
    var idx=clamp(lineForCurrent(),0,st.code.length-1);
    if(idx===lastLine)return;
    lastLine=idx;
    var from=Math.max(0,idx-4),to=Math.min(st.code.length,idx+7),html='';
    for(var i=from;i<to;i++)html+='<span class="gl'+(i===idx?' cur':'')+'"><span class="ln">'+String(i+1).padStart(4,'0')+'</span>'+st.code[i].replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</span>';
    codeBox.innerHTML=html;
    var e=$('#cncLine');if(e)e.textContent=String(idx+1);
  }
  function headPos(){
    if(!st.moves.length)return [0,0,false];
    var m=st.moves[Math.min(st.i,st.moves.length-1)],t=clamp(st.d/Math.max(0.001,m.len),0,1);
    return [m.ax+(m.bx-m.ax)*t,m.ay+(m.by-m.ay)*t,m.cut];
  }
  function draw(ctx,w,h,full){
    var j=JOBS[st.job],M=MATS[st.mat],mp=mapper(w,h,j.field[0],j.field[1],16);
    ctx.fillStyle='#e9e6e0';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='rgba(0,0,0,.10)';
    for(var gy=mp.oy;gy<mp.oy+j.field[1]*mp.s;gy+=14)ctx.fillRect(mp.ox,gy,j.field[0]*mp.s,3);
    var sx=Math.round(mp.ox),sy=Math.round(mp.oy),sw=Math.round(j.field[0]*mp.s),sh=Math.round(j.field[1]*mp.s);
    ctx.save();ctx.shadowColor='rgba(0,0,0,.3)';ctx.shadowBlur=12;ctx.shadowOffsetY=3;
    ctx.drawImage(stockTex('cnc_'+st.mat,sw,sh,M.base,M.grain,M.kind,23),sx,sy,sw,sh);ctx.restore();
    var tw=Math.max(1,TOOLS[st.tool].w*mp.s),done=full?st.passes:st.pass;
    ctx.lineCap='round';
    for(var p=0;p<done;p++){
      ctx.strokeStyle=M.groove;ctx.globalAlpha=clamp(0.35+0.2*p,0,0.95);ctx.lineWidth=tw;
      ctx.beginPath();st.moves.forEach(function(m){if(!m.cut)return;ctx.moveTo(mp.X(m.ax),mp.Y(m.ay));ctx.lineTo(mp.X(m.bx),mp.Y(m.by));});ctx.stroke();
      ctx.strokeStyle=M.hi;ctx.globalAlpha=0.30+0.08*p;ctx.lineWidth=Math.max(0.5,tw*0.3);
      ctx.beginPath();st.moves.forEach(function(m){if(!m.cut)return;ctx.moveTo(mp.X(m.ax)-tw*0.22,mp.Y(m.ay)-tw*0.22);ctx.lineTo(mp.X(m.bx)-tw*0.22,mp.Y(m.by)-tw*0.22);});ctx.stroke();
    }
    ctx.globalAlpha=1;
    if(!full&&!st.done){
      ctx.strokeStyle=M.groove;ctx.globalAlpha=0.45;ctx.lineWidth=tw;
      ctx.beginPath();
      for(var i=0;i<st.i&&i<st.moves.length;i++){var m=st.moves[i];if(!m.cut)continue;ctx.moveTo(mp.X(m.ax),mp.Y(m.ay));ctx.lineTo(mp.X(m.bx),mp.Y(m.by));}
      var cur=st.moves[st.i];
      if(cur&&cur.cut){var hp=headPos();ctx.moveTo(mp.X(cur.ax),mp.Y(cur.ay));ctx.lineTo(mp.X(hp[0]),mp.Y(hp[1]));}
      ctx.stroke();ctx.globalAlpha=1;
    }
    if(!full){
      st.chips.forEach(function(c){ctx.globalAlpha=clamp(c.life,0,1);ctx.fillStyle=M.chip;ctx.fillRect(c.x,c.y,c.s,c.s);});
      ctx.globalAlpha=1;
      if(!st.done){
        var hp2=headPos(),hx=mp.X(hp2[0]),hy=mp.Y(hp2[1]);
        ctx.strokeStyle='rgba(20,20,20,.28)';ctx.lineWidth=2;
        ctx.beginPath();ctx.moveTo(0,hy);ctx.lineTo(w,hy);ctx.stroke();
        ctx.beginPath();ctx.moveTo(hx,0);ctx.lineTo(hx,h);ctx.stroke();
        ctx.save();ctx.translate(hx,hy);
        ctx.fillStyle='rgba(0,0,0,.25)';ctx.beginPath();ctx.arc(2,3,13,0,6.2832);ctx.fill();
        ctx.fillStyle='#2b2b2b';ctx.beginPath();ctx.arc(0,0,12,0,6.2832);ctx.fill();
        ctx.rotate(st.spin);ctx.strokeStyle=M.hi;ctx.lineWidth=2.4;
        ctx.beginPath();ctx.moveTo(-9,0);ctx.lineTo(9,0);ctx.moveTo(0,-9);ctx.lineTo(0,9);ctx.stroke();
        ctx.restore();
        ctx.fillStyle=BW?'#111':'#E20612';ctx.beginPath();ctx.arc(hx,hy,2.4,0,6.2832);ctx.fill();
      }
    }
    ctx.strokeStyle='rgba(0,0,0,.28)';ctx.lineWidth=1;ctx.strokeRect(sx+0.5,sy+0.5,sw-1,sh-1);
  }
  var lastProg=-1;
  var loop=makeLoop(function(dt){
    var f=fitCanvas(cv);if(!f)return;
    var ctx=f.ctx,w=f.w,h=f.h;
    st.spin+=dt*(st.rpm/60)*0.35;
    if(st.running&&!st.done){
      var speed=(st.feed/60)*6,remain=speed*dt,guard=0;
      while(remain>0&&st.i<st.moves.length&&guard++<4000){
        var m=st.moves[st.i],left=m.len-st.d,fac=m.cut?1:5,step=Math.min(left,remain*fac);
        st.d+=step;remain-=step/fac;
        if(st.d>=m.len-1e-6){st.i++;st.d=0;}
      }
      if(st.i>=st.moves.length){
        st.pass++;st.i=0;st.d=0;
        if(st.pass>=st.passes){st.done=true;st.pass=st.passes;
          var s=$('#cncState');if(s){s.textContent='программа отработана';s.classList.add('done');}
          toast('G-code отработан: «'+JOBS[st.job].title+'», '+st.passes+' проход(а) по Z.');}
      }
      var hp=headPos();
      if(hp[2]&&st.chips.length<90){
        var mp=mapper(w,h,JOBS[st.job].field[0],JOBS[st.job].field[1],16);
        for(var c=0;c<2;c++)st.chips.push({x:mp.X(hp[0]),y:mp.Y(hp[1]),vx:(Math.random()-0.5)*90,vy:(Math.random()-0.5)*90,s:1+Math.random()*2,life:1});
      }
    }
    st.chips.forEach(function(c){c.x+=c.vx*dt;c.y+=c.vy*dt;c.vy+=90*dt;c.life-=dt*1.6;});
    st.chips=st.chips.filter(function(c){return c.life>0;});
    draw(ctx,w,h,false);
    if(BW)halftone(cv,cv.width,cv.height,ctx,w,h,5,false);
    var prog=Math.round(((st.pass+(st.i/Math.max(1,st.moves.length)))/st.passes)*100);
    if(prog!==lastProg){lastProg=prog;
      var e=$('#cncProg');if(e)e.textContent=clamp(prog,0,100)+'%';
      var pe=$('#cncPass');if(pe)pe.textContent=Math.min(st.pass+1,st.passes)+'/'+st.passes;}
    var hp3=headPos(),xe=$('#cncX'),ye=$('#cncY'),ze=$('#cncZ'),fe=$('#cncF'),se=$('#cncS');
    if(xe)xe.textContent=hp3[0].toFixed(2);
    if(ye)ye.textContent=hp3[1].toFixed(2);
    if(ze)ze.textContent=(st.done?5:-(st.depth*(st.pass+1))).toFixed(2);
    if(fe)fe.textContent=String(st.feed);
    if(se)se.textContent=fmtN.format(st.rpm);
    renderCode();
  });
  watchVis(stage,loop);buildPath();
  on($('#cncMat'),'change',function(e){st.mat=e.target.value;});
  on($('#cncStrategy'),'change',function(e){st.strategy=e.target.value;buildPath();lastProg=-1;lastLine=-1;});
  on($('#cncToolSel'),'change',function(e){st.tool=e.target.value;buildPath();lastProg=-1;lastLine=-1;});
  rangeBind('cncDepth',function(v){st.depth=v;buildPath();lastProg=-1;lastLine=-1;},function(v){return v.toFixed(2)+' мм';});
  rangeBind('cncFeed',function(v){st.feed=v;genCode();lastLine=-1;},function(v){return Math.round(v)+' мм/мин';});
  rangeBind('cncRpm',function(v){st.rpm=v;genCode();lastLine=-1;},function(v){return fmtN.format(v);});
  rangeBind('cncStep',function(v){st.step=v;buildPath();lastProg=-1;lastLine=-1;},function(v){return Math.round(v)+'%';});
  on($('#cncShowCode'),'change',function(e){st.showCode=e.target.checked;lastLine=-1;renderCode();});
  var runBtn=$('#cncRun');
  function syncRun(){if(runBtn){runBtn.textContent=st.running?'⏸ Пауза':'▶ Пуск';runBtn.classList.toggle('on',st.running);}}
  on(runBtn,'click',function(){st.running=!st.running;syncRun();});
  on($('#cncReset'),'click',function(){buildPath();st.running=true;syncRun();lastProg=-1;lastLine=-1;toast('Заготовка заменена — программа пошла заново.');});
  on($('#cncExport'),'click',function(){try{download(cv.toDataURL('image/png'),BW?'reslex-cnc-raster.png':'reslex-cnc.png');toast('Кадр выборки сохранён.');}catch(e){toast('Экспорт не удался.');}});
  on($('#cncSaveCode'),'click',function(){downloadText(st.code.join('\n')+'\n','reslex-'+JOBS[st.job].id+'.nc');toast('G-code сохранён: '+st.code.length+' строк.');});
  syncRun();
  var host=$('#sheetCnc');
  JOBS.forEach(function(j,i){
    var f=makeFrame({title:j.title,no:j.no,meta:j.meta,badge:'ЧПУ',red:i===0,act:'В тиски 3018 →'});
    host.appendChild(f.el);
    var job=function(){
      var box=f.canvas.parentElement.getBoundingClientRect();
      var W=Math.max(140,Math.round(box.width||300)),H=Math.max(98,Math.round(box.height||W*0.7)),d=Math.min(1.5,window.devicePixelRatio||1);
      var c=document.createElement('canvas');c.width=Math.round(W*d);c.height=Math.round(H*d);
      var x=c.getContext('2d');x.setTransform(d,0,0,d,0,0);
      var save={job:st.job,mat:st.mat,tool:st.tool,pass:st.pass,passes:st.passes,done:st.done,i:st.i,d:st.d,moves:st.moves,chips:st.chips};
      st.job=i;st.mat=j.mat;st.tool=j.tool;
      st.moves=buildMoves(pathsFor(j,j.strategy,j.tool,45)).moves;
      st.passes=3;st.pass=3;st.done=true;st.chips=[];
      draw(x,W,H,true);
      st.job=save.job;st.mat=save.mat;st.tool=save.tool;st.pass=save.pass;st.passes=save.passes;
      st.done=save.done;st.i=save.i;st.d=save.d;st.moves=save.moves;st.chips=save.chips;
      if(BW)artHalftone(c,c.width,c.height,x,W,H,5,false);
      paintInto(f.canvas,c);
    };
    bindFrameCanvas(f.canvas,job);
    on(f.el,'click',function(){
      st.mat=j.mat;$('#cncMat').value=j.mat;
      st.strategy=j.strategy;$('#cncStrategy').value=j.strategy;
      st.tool=j.tool;$('#cncToolSel').value=j.tool;
      st.job=i;buildPath();st.running=true;syncRun();lastProg=-1;lastLine=-1;
      stage.scrollIntoView({behavior:RM?'auto':'smooth',block:'center'});
      toast('«'+j.title+'» зажата в тисках 3018 MAX.');});
  });
});

/* ---------- мастерская: вкладки ---------- */
safe('shops',function(){
  var KEYS=['photo','style','pano','scan','splat','laser','cnc'];
  var LABEL={photo:'Цех III · Фотография · 6 отпечатков · серебряная печать',
    style:'Цех IV · Стилизация · акварель, масло, карандаш, гравюра',
    pano:'Цех V · Панорамы 360° · 4 сферы · сшивка 2:1',
    scan:'Цех VI · 3D-сканирование · Creality Pika · 4 предмета',
    splat:'Цех VII · Gaussian splatting · 3 модели · обучение live',
    laser:'Цех VIII · Лазерная резка · AlgoLaser MK2 · 4 задания',
    cnc:'Цех IX · Гравировка на ЧПУ · CNC 3018 MAX 3.0 · 4 заготовки'};
  var tabs=$$('#shopTabs .shop-tab'),panels=$$('.shop-panel'),bar=$('#shopTabs'),count=$('#shopCount');
  var current='photo';
  function activate(key,scroll,quiet){
    if(KEYS.indexOf(key)<0)key='photo';
    current=key;
    tabs.forEach(function(t){
      var a=t.dataset.shop===key;
      t.classList.toggle('act',a);t.setAttribute('aria-selected',a?'true':'false');t.tabIndex=a?0:-1;
      if(a&&bar.scrollWidth>bar.clientWidth)t.scrollIntoView({block:'nearest',inline:'center',behavior:RM?'auto':'smooth'});
    });
    panels.forEach(function(p){p.hidden=p.dataset.shop!==key;});
    $$('#dwShops button').forEach(function(b){b.classList.toggle('act',b.dataset.shop===key);});
    if(count)count.textContent=LABEL[key];
    requestAnimationFrame(function(){
      var panel=$('#shop-'+key);
      renderPanel(panel);
      if(key==='style'&&studioRedraw)studioRedraw();
      if(key==='pano'&&panoRaster)panoRaster();
    });
    if(scroll){var s=$('#studio');if(s)s.scrollIntoView({behavior:RM?'auto':'smooth'});}
    if(!quiet){try{history.replaceState(null,'','#'+key);}catch(e){}}
  }
  openShop=function(key,scroll){activate(key,scroll,false);};
  tabs.forEach(function(t,i){
    on(t,'click',function(){activate(t.dataset.shop,false,false);});
    on(t,'keydown',function(e){
      var d=e.key==='ArrowRight'?1:(e.key==='ArrowLeft'?-1:0);
      if(!d)return;
      e.preventDefault();
      var n=(i+d+tabs.length)%tabs.length;
      tabs[n].focus();activate(tabs[n].dataset.shop,false,false);
    });
  });
  $$('#dwShops button').forEach(function(b){on(b,'click',function(){
    activate(b.dataset.shop,true,false);
    var dr=$('#drawer');if(dr&&dr.classList.contains('open')){var cl=$('#drawerClose');if(cl)cl.click();}
  });});
  $$('#footShops button').forEach(function(b){on(b,'click',function(){activate(b.dataset.shop,true,false);});});
  var hash=(location.hash||'').replace('#','');
  activate(KEYS.indexOf(hash)>=0?hash:'photo',KEYS.indexOf(hash)>=0,true);
});

/* ---------- служебное ---------- */
safe('dateline',function(){
  var el=$('#dateline');if(!el)return;
  var s=new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  el.textContent=s.charAt(0).toUpperCase()+s.slice(1).replace(' г.',' года');
});
safe('menu',function(){
  var burger=$('#burger'),drawer=$('#drawer'),bd=$('#drawerBackdrop'),cl=$('#drawerClose'),open=false,last=null;
  function set(v){
    open=v;drawer.classList.toggle('open',v);bd.classList.toggle('show',v);document.body.classList.toggle('lock',v);
    burger.setAttribute('aria-expanded',v?'true':'false');drawer.setAttribute('aria-hidden',v?'false':'true');
    if(v){last=document.activeElement;var f=$('.dw-link',drawer);if(f)f.focus();}
    else if(last&&last.focus)last.focus();
  }
  on(burger,'click',function(){set(!open);});
  on(cl,'click',function(){set(false);});
  on(bd,'click',function(){set(false);});
  $$('.dw-link',drawer).forEach(function(a){on(a,'click',function(){set(false);});});
  $$('.drawer-acts a',drawer).forEach(function(a){on(a,'click',function(){set(false);});});
  on(document,'keydown',function(e){
    if(e.key==='Escape'&&open)set(false);
    if(e.key==='Tab'&&open){
      var f=$$('a[href],button',drawer).filter(function(x){return x.offsetParent!==null;});
      if(!f.length)return;
      var a=f[0],b=f[f.length-1];
      if(e.shiftKey&&document.activeElement===a){e.preventDefault();b.focus();}
      else if(!e.shiftKey&&document.activeElement===b){e.preventDefault();a.focus();}
    }
  });
  on(window,'resize',function(){if(window.innerWidth>900&&open)set(false);});
});
safe('nav',function(){
  var nav=$('#nav'),sent=$('#navSentinel');
  if(nav&&sent&&'IntersectionObserver' in window)new IntersectionObserver(function(e){nav.classList.toggle('stuck',!e[0].isIntersecting);}).observe(sent);
  var links=$$('.nav-link,.dw-link'),map={};
  links.forEach(function(l){(map[l.dataset.spy]=map[l.dataset.spy]||[]).push(l);});
  var sects=Object.keys(map).map(function(id){return document.getElementById(id);}).filter(Boolean);
  if('IntersectionObserver' in window){
    var spy=new IntersectionObserver(function(es){es.forEach(function(e){
      if(!e.isIntersecting)return;
      links.forEach(function(l){l.classList.remove('act');l.removeAttribute('aria-current');});
      (map[e.target.id]||[]).forEach(function(l){
        l.classList.add('act');l.setAttribute('aria-current','true');
        if(l.classList.contains('nav-link')){
          var box=$('.nav-links');
          if(box&&box.scrollWidth>box.clientWidth)l.scrollIntoView({block:'nearest',inline:'center',behavior:RM?'auto':'smooth'});
        }
      });
    });},{rootMargin:'-40% 0px -54% 0px'});
    sects.forEach(function(s){spy.observe(s);});
  }
  var prog=$('#readProg'),logo=$('#mastLogo'),weather=$('#mastWeather'),tick=false;
  function upd(){
    tick=false;
    var y=window.scrollY||0,max=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);
    if(prog)prog.style.width=(clamp(y/max,0,1)*100)+'%';
    if(!RM&&y<520){
      if(logo)logo.style.transform='translateY('+(y*0.06).toFixed(1)+'px)';
      if(weather)weather.style.transform='translateY('+(y*0.1).toFixed(1)+'px)';
    }
  }
  on(window,'scroll',function(){if(!tick){tick=true;requestAnimationFrame(upd);}},{passive:true});
  upd();
});
safe('weather',function(){
  /* The masthead weather is rendered by the server from its cache; when that
     is stale (or empty) the site refreshes it from Open-Meteo. */
  var box=$('#mastWeather');
  if(!box||!box.dataset.weatherUrl||!window.fetch)return;
  var ttl=Math.max(600,+box.dataset.weatherTtl||1800)*1000,busy=false,last=box.dataset.weatherState==='ok'?Date.now():0;
  function put(k,v){var el=box.querySelector('[data-w="'+k+'"]');if(el&&v!=null)el.textContent=v;}
  function load(){
    if(busy||document.hidden||Date.now()-last<ttl-5000)return;busy=true;last=Date.now();box.classList.add('w-busy');
    fetch(box.dataset.weatherUrl,{credentials:'omit',headers:{'Accept':'application/json'}})
      .then(function(r){return r.ok?r.json():null;})
      .then(function(d){
        if(!d||!d.enabled)return;
        box.dataset.weatherState=d.state;
        if(d.state!=='ok')last=Date.now()-ttl+300000;
        if(d.main){put('main',d.main);put('line',d.line);put('updated',d.updated?' · '+d.updated:'');box.dataset.weatherCode=d.code;}
      })['catch'](function(){})
      .then(function(){busy=false;box.classList.remove('w-busy');});
  }
  load();
  setInterval(load,60000);
  on(document,'visibilitychange',load);
});
safe('reveal',function(){
  if(!('IntersectionObserver' in window)){$$('.rv').forEach(function(e){e.classList.add('in');});return;}
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}});},{threshold:0.08});
  $$('.rv').forEach(function(e){io.observe(e);});
  var cio=new IntersectionObserver(function(es){es.forEach(function(e){
    if(!e.isIntersecting)return;cio.unobserve(e.target);
    var el=e.target,target=+el.dataset.count||0,t0=performance.now();
    if(RM){el.textContent=fmtN.format(target);return;}
    (function step(t){var p=clamp((t-t0)/1300,0,1);el.textContent=fmtN.format(Math.round(target*(1-Math.pow(1-p,3))));if(p<1)requestAnimationFrame(step);})(t0);
  });},{threshold:0.5});
  $$('[data-count]').forEach(function(e){cio.observe(e);});
});
var check=null;
safe('checklist',function(){
  var boxes=['ck1','ck2','ck3','ck4'].map(function(id){return document.getElementById(id);});
  var bar=$('#ckBar'),cnt=$('#ckCount'),stamp=$('#stamp'),card=$('#checkCard'),stamped=false;
  function upd(){
    var n=boxes.filter(function(b){return b&&b.checked;}).length;
    if(bar)bar.style.width=(n/4*100)+'%';
    if(cnt)cnt.textContent=n+' из 4';
    if(n===4&&!stamped){stamped=true;if(stamp)stamp.classList.add('on');
      if(card){card.classList.remove('shake');void card.offsetWidth;card.classList.add('shake');}
      toast('Всё готово. Мастер подключится в течение пары минут.');}
    if(n<4&&stamped){stamped=false;if(stamp)stamp.classList.remove('on');}
  }
  boxes.forEach(function(b){on(b,'change',upd);});
  on($('#ckReset'),'click',function(){boxes.forEach(function(b){if(b)b.checked=false;});upd();});
  upd();
  check=function(id){var b=document.getElementById(id);if(b&&!b.checked){b.checked=true;upd();}};
});
safe('session',function(){
  var sid=$('#sid'),spwd=$('#spwd'),card=$('#sessCard'),prev=$('#sessPreview'),cb=$('#copySession');
  if(!sid)return;
  function preview(){
    var d=sid.value.replace(/\D/g,'');
    if(!d.length){prev.textContent='Бланк пуст — впишите ID из окна RustDesk.';return;}
    prev.innerHTML='';
    var b=document.createElement('b');
    b.textContent='ID: '+sid.value+'  ·  пароль: '+(spwd.value.trim()?spwd.value:'(скажу в чате)');
    prev.appendChild(b);prev.appendChild(document.createTextNode('\n— готово к отправке мастеру'));
  }
  on(sid,'input',function(){var d=sid.value.replace(/\D/g,'').slice(0,9);sid.value=d.replace(/(\d{3})(?=\d)/g,'$1 ');preview();});
  on(spwd,'input',preview);
  on($('#pwdEye'),'click',function(){spwd.type=spwd.type==='password'?'text':'password';preview();});
  function valid(){
    var d=sid.value.replace(/\D/g,'');
    if(d.length!==9){toast('ID — это 9 цифр из главного окна RustDesk.');
      if(card){card.classList.remove('shake');void card.offsetWidth;card.classList.add('shake');}
      sid.focus();return null;}
    return d.replace(/(\d{3})(?=\d)/g,'$1 ');
  }
  function msg(id){return 'Заявка на сеанс RustDesk\nID: '+id+'\nПароль: '+(spwd.value.trim()||'скажу в чате')+'\n— из газеты «Реслекс»';}
  var orig=null;
  on(cb,'click',function(){
    var id=valid();if(!id)return;
    copyText(msg(id)).then(function(ok){
      if(ok){toast('Скопировано. Вставьте сообщение в чат мастеру.');if(check)check('ck2');
        if(!orig)orig=cb.innerHTML;cb.innerHTML='✓ Скопировано';setTimeout(function(){if(orig)cb.innerHTML=orig;},1600);}
      else toast('Скопировать не вышло — перепишите ID вручную.');
    });
  });
  on($('#tgSession'),'click',function(){
    var id=valid();if(!id)return;
    copyText(msg(id)).then(function(){window.open('https://t.me/'+TG,'_blank','noopener');if(check){check('ck2');check('ck3');}toast('Чат открыт — вставьте сообщение.');});
  });
  on($('#clearSession'),'click',function(){sid.value='';spwd.value='';preview();sid.focus();});
  preview();
});
safe('faq',function(){
  $$('.faq-item').forEach(function(it){
    var q=$('.faq-q',it),a=$('.faq-a',it);
    on(q,'click',function(){
      var o=it.classList.contains('open');
      $$('.faq-item.open').forEach(function(x){x.classList.remove('open');$('.faq-a',x).style.maxHeight='0px';$('.faq-q',x).setAttribute('aria-expanded','false');});
      if(!o){it.classList.add('open');a.style.maxHeight=a.scrollHeight+'px';q.setAttribute('aria-expanded','true');}
    });
  });
  on(window,'resize',function(){$$('.faq-item.open .faq-a').forEach(function(a){a.style.maxHeight=a.scrollHeight+'px';});});
});
safe('misc',function(){
  on($('#logoPng'),'click',function(){
    function draw(){
      try{
        var c=document.createElement('canvas');c.width=c.height=512;
        var x=c.getContext('2d');x.scale(2.56,2.56);
        x.fillStyle=BW?'#111':'#E20612';x.beginPath();x.arc(100,100,96,0,6.2832);x.fill();
        x.save();x.translate(100,112);x.rotate(-4*Math.PI/180);
        x.font='58px "Marck Script","Brush Script MT",cursive';x.textAlign='center';
        var w=x.measureText('Реслекс').width||146;x.scale(146/w,1);
        x.fillStyle='#fff';x.fillText('Реслекс',0,0);x.restore();
        x.fillStyle='#fff';x.fill(new Path2D('M30 128 C 70 146, 130 142, 172 112 C 132 134, 74 138, 30 128 Z'));
        download(c.toDataURL('image/png'),'reslex-logo.png');toast('Логотип сохранён в PNG.');
      }catch(e){toast('Экспорт логотипа не удался.');}
    }
    if(document.fonts&&document.fonts.load)document.fonts.load('58px "Marck Script"').then(draw,draw);else draw();
  });
  on($('#printLink'),'click',function(e){e.preventDefault();window.print();});
  on($('#toTopDock'),'click',function(){window.scrollTo({top:0,behavior:RM?'auto':'smooth'});});
  var rt=null;
  on(window,'resize',function(){if(rt)clearTimeout(rt);rt=setTimeout(function(){rerenderAll();},220);});
});
enqueue(function(){rerenderAll();});
})();

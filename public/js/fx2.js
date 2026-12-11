/* FX2:START — hero constellation, headline reveal, eyebrow decode, cursor ring,
   process line, button ripple. Pure vanilla JS, no libraries. Respects reduced motion. */
(function(){
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine=window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var io=('IntersectionObserver' in window);

  /* 1. Ripple on every button tap/click (touch included) */
  if(!reduce)document.addEventListener('pointerdown',function(e){
    var b=e.target.closest&&e.target.closest('.btn');if(!b)return;
    var r=b.getBoundingClientRect(),d=Math.max(r.width,r.height)*2.2,s=document.createElement('span');
    s.className='fx-rip';s.style.width=s.style.height=d+'px';s.style.left=(e.clientX-r.left-d/2)+'px';s.style.top=(e.clientY-r.top-d/2)+'px';
    b.appendChild(s);setTimeout(function(){s.remove();},650);
  },{passive:true});

  /* 2. Process line fills as you scroll; steps light up in turn */
  var grid=document.querySelector('.proc__grid');
  if(grid){var steps=grid.querySelectorAll('.step'),tk=false;
    var upd=function(){tk=false;var r=grid.getBoundingClientRect(),vh=window.innerHeight;
      var p=Math.min(1,Math.max(0,(vh*.85-r.top)/(r.height+vh*.35)));grid.style.setProperty('--p',p.toFixed(3));
      steps.forEach(function(s,i){s.classList.toggle('is-lit',p>=(i+.5)/steps.length);});};
    window.addEventListener('scroll',function(){if(!tk){tk=true;requestAnimationFrame(upd);}},{passive:true});upd();}

  if(reduce)return;

  /* 3. Headline word reveal: h1 on load, h2 when scrolled into view. Text stays in the page for SEO and screen readers. */
  function split(h){
    if(h.dataset.fxSplit)return;h.dataset.fxSplit='1';var i=0;
    (function walk(n){Array.prototype.slice.call(n.childNodes).forEach(function(c){
      if(c.nodeType===3){if(!c.nodeValue.trim())return;var f=document.createDocumentFragment();
        c.nodeValue.split(/(\s+)/).forEach(function(w){if(!w)return;if(/^\s+$/.test(w)){f.appendChild(document.createTextNode(w));return;}
          var s=document.createElement('span');s.className='fx-w';s.style.setProperty('--i',i++);s.textContent=w;f.appendChild(s);});
        c.parentNode.replaceChild(f,c);}
      else if(c.nodeType===1&&!/^(BR|SVG)$/i.test(c.nodeName))walk(c);});})(h);
    h.classList.add('fx-split');
  }
  var heads=document.querySelectorAll('h1, h2.h2, .story__section h2');
  heads.forEach(split);
  if(io){var ho=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('fx-on');ho.unobserve(e.target);}});},{rootMargin:'0px 0px -8% 0px'});
    heads.forEach(function(h){ho.observe(h);});}
  else heads.forEach(function(h){h.classList.add('fx-on');});
  setTimeout(function(){heads.forEach(function(h){var r=h.getBoundingClientRect();if(r.top<window.innerHeight)h.classList.add('fx-on');});},2500);

  /* 4. Eyebrow labels "decode" into place when they appear (real text kept for screen readers) */
  var GL='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/<>_';
  document.querySelectorAll('.eyebrow').forEach(function(el){
    var txt=el.textContent.trim();if(!txt||txt.length>40||el.children.length)return;
    el.textContent='';var sr=document.createElement('span');sr.className='fx-sr';sr.textContent=txt;
    var vis=document.createElement('span');vis.setAttribute('aria-hidden','true');vis.textContent=txt;el.appendChild(sr);el.appendChild(vis);
    var run=function(){var f=0,tot=txt.length*2+8;(function tick(){var o='';for(var k=0;k<txt.length;k++){o+=(k<(f-8)/2||txt[k]===' ')?txt[k]:GL[(Math.random()*GL.length)|0];}
      vis.textContent=o;if(++f<=tot)requestAnimationFrame(tick);else vis.textContent=txt;})();};
    if(io){var o=new IntersectionObserver(function(es){if(es[0].isIntersecting){run();o.disconnect();}});o.observe(el);}
  });

  /* 5. Hero constellation: drifting nodes that link up and lean toward the cursor. Pauses off-screen. */
  var hero=document.querySelector('.hero, .story-hero');
  if(hero&&window.HTMLCanvasElement){
    var cv=document.createElement('canvas');cv.className='fx-net';cv.setAttribute('aria-hidden','true');
    var au=hero.querySelector('.fx-aurora');hero.insertBefore(cv,au?au.nextSibling:hero.firstChild);
    var cx=cv.getContext('2d'),W=0,H=0,dpr=Math.min(window.devicePixelRatio||1,2),pts=[],mx=-9999,my=-9999,vis=true,raf=0;
    var size=function(){var r=hero.getBoundingClientRect();W=r.width;H=r.height;cv.width=W*dpr;cv.height=H*dpr;cx.setTransform(dpr,0,0,dpr,0,0);
      var n=Math.round(Math.min(70,Math.max(24,W*H/16000)));pts=[];for(var k=0;k<n;k++)pts.push({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.35,vy:(Math.random()-.5)*.35});};
    var draw=function(){raf=0;if(!vis||document.hidden)return;cx.clearRect(0,0,W,H);var L=130;
      for(var a=0;a<pts.length;a++){var p=pts[a];p.x+=p.vx;p.y+=p.vy;if(p.x<0||p.x>W)p.vx*=-1;if(p.y<0||p.y>H)p.vy*=-1;
        var dx=mx-p.x,dy=my-p.y,dm=Math.sqrt(dx*dx+dy*dy);if(dm<180){p.x+=dx*.012;p.y+=dy*.012;}
        for(var b=a+1;b<pts.length;b++){var q=pts[b],ex=p.x-q.x,ey=p.y-q.y,d=Math.sqrt(ex*ex+ey*ey);
          if(d<L){cx.strokeStyle='rgba(79,70,229,'+(0.22*(1-d/L)).toFixed(3)+')';cx.lineWidth=1;cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(q.x,q.y);cx.stroke();}}
        if(dm<180){cx.strokeStyle='rgba(8,145,178,'+(0.35*(1-dm/180)).toFixed(3)+')';cx.beginPath();cx.moveTo(p.x,p.y);cx.lineTo(mx,my);cx.stroke();}
        cx.fillStyle=a%3?'rgba(79,70,229,.55)':'rgba(8,145,178,.6)';cx.beginPath();cx.arc(p.x,p.y,a%5?1.6:2.4,0,6.283);cx.fill();}
      raf=requestAnimationFrame(draw);};
    var go=function(){if(!raf&&vis&&!document.hidden)raf=requestAnimationFrame(draw);};
    size();go();var rt;window.addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(size,200);});
    if(io)new IntersectionObserver(function(es){vis=es[0].isIntersecting;go();}).observe(hero);
    document.addEventListener('visibilitychange',go);
    if(fine){hero.addEventListener('pointermove',function(e){var r=hero.getBoundingClientRect();mx=e.clientX-r.left;my=e.clientY-r.top;});
      hero.addEventListener('pointerleave',function(){mx=my=-9999;});}
  }

  if(!fine)return;
  /* 6. Cursor ring that grows over anything clickable */
  var ring=document.createElement('div');ring.className='fx-ring';ring.setAttribute('aria-hidden','true');document.body.appendChild(ring);
  var tx=0,ty=0,rx=0,ry=0,on=false;
  document.addEventListener('pointermove',function(e){if(e.pointerType!=='mouse')return;tx=e.clientX;ty=e.clientY;if(!on){on=true;rx=tx;ry=ty;ring.classList.add('is-on');loop();}
    ring.classList.toggle('is-hot',!!(e.target.closest&&e.target.closest('a,button,summary,label,input,select,textarea,[role="button"]')));},{passive:true});
  document.addEventListener('pointerleave',function(){ring.classList.remove('is-on');on=false;});
  function loop(){if(!on)return;rx+=(tx-rx)*.22;ry+=(ty-ry)*.22;ring.style.transform='translate3d('+rx.toFixed(1)+'px,'+ry.toFixed(1)+'px,0)';requestAnimationFrame(loop);}
})();

/* FX:START — interactive layer: scroll progress, cursor spotlight, gentle 3D tilt.
   Pointer effects only on mouse/trackpad; everything is skipped under reduced motion. */
(function(){
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine=window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var bar=document.createElement('div');bar.className='fx-progress';bar.setAttribute('aria-hidden','true');document.body.appendChild(bar);
  var ticking=false;
  function prog(){var h=document.documentElement;var max=h.scrollHeight-h.clientHeight;bar.style.transform='scaleX('+(max>0?h.scrollTop/max:0)+')';ticking=false;}
  window.addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(prog);}},{passive:true});prog();
  var hero=document.querySelector('.hero, .story-hero');
  if(hero&&!hero.querySelector('.fx-aurora')){var a=document.createElement('div');a.className='fx-aurora';a.setAttribute('aria-hidden','true');a.innerHTML='<i></i><i></i><i></i>';hero.insertBefore(a,hero.firstChild);if(getComputedStyle(hero).position==='static')hero.style.position='relative';hero.style.overflow='hidden';}
  if(!fine||reduce)return;
  document.querySelectorAll('.case,.tpl,.outcome,.addon,.price-col,.callout,.step').forEach(function(el){
    el.classList.add('fx-spot');
    var tilt=el.matches('.case,.outcome,.addon,.callout');
    if(tilt)el.classList.add('fx-tilt');
    el.addEventListener('pointermove',function(e){
      var r=el.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
      el.style.setProperty('--mx',x+'px');el.style.setProperty('--my',y+'px');
      if(tilt){el.style.setProperty('--ry',((x/r.width-.5)*4).toFixed(2)+'deg');el.style.setProperty('--rx',((.5-y/r.height)*4).toFixed(2)+'deg');}
    });
    el.addEventListener('pointerleave',function(){el.style.setProperty('--rx','0deg');el.style.setProperty('--ry','0deg');});
  });
  document.querySelectorAll('.btn--primary').forEach(function(b){
    b.addEventListener('pointermove',function(e){var r=b.getBoundingClientRect();b.style.transform='translate('+((e.clientX-r.left-r.width/2)*.12).toFixed(1)+'px,'+((e.clientY-r.top-r.height/2)*.2).toFixed(1)+'px)';});
    b.addEventListener('pointerleave',function(){b.style.transform='';});
  });
})();

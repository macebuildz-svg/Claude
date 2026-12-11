/* DEV:START — device mockups follow the cursor; phone screens scroll only while on screen; sticky case-study bar. */
(function(){
  var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine=window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var devs=document.querySelectorAll('.dev');
  if('IntersectionObserver' in window){var o=new IntersectionObserver(function(es){es.forEach(function(e){e.target.classList.toggle('is-live',e.isIntersecting);});},{threshold:.25});devs.forEach(function(d){o.observe(d);});}
  if(fine&&!reduce)devs.forEach(function(d){var s=d.querySelector('.dev__stage');
    d.addEventListener('pointermove',function(e){var r=d.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
      s.style.setProperty('--dry',(-6+x*14).toFixed(2)+'deg');s.style.setProperty('--drx',(4-y*10).toFixed(2)+'deg');});
    d.addEventListener('pointerleave',function(){s.style.removeProperty('--dry');s.style.removeProperty('--drx');});});
  var bar=document.querySelector('.cs-bar'),hero=document.querySelector('.story-hero');
  if(bar&&hero){var tk=false;var f=function(){tk=false;var r=hero.getBoundingClientRect(),cta=document.querySelector('.callout');
      var past=r.bottom<0,end=cta&&cta.getBoundingClientRect().top<window.innerHeight;bar.classList.toggle('is-on',past&&!end);bar.toggleAttribute('inert',!(past&&!end));};
    window.addEventListener('scroll',function(){if(!tk){tk=true;requestAnimationFrame(f);}},{passive:true});f();}
})();

// The template and links remain usable when motion is disabled or JavaScript is unavailable.
window.mountOrbit = function mountOrbit(section) {
  if (!section) return
  const controller = new AbortController()
  const {signal} = controller
  const one = sel => section.querySelector(sel)
  const many = sel => Array.from(section.querySelectorAll(sel))
  const stars = many('.star')
  const slides = many('[data-slide]')
  const picker = one('.log-link')
  const world = one('.world')
  const playback = one('.playback')
  const quote = one('#quote')
  const original = quote.textContent
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const canvas = one('.sky')
  const ctx = canvas.getContext('2d')
  let active=0, currentSlide='0', paused=reduced.matches || localStorage.orbitMotion==='off'
  let drag=null
  let visible=true, frame=0, elapsed=0, last=0, intro=null, first=true
  let width,height,cx,cy,radius,ptrX=0,ptrY=0,dx=0,dy=0,warp=0
  let greeting=''
  const seen = sessionStorage.getItem('oneme-visited')
  const again = location.hash || scrollY>0 || seen
  sessionStorage.setItem('oneme-visited','1')

  function select(i) {
    if (!stars.length) return
    active = (i%stars.length+stars.length)%stars.length
    stars.forEach((star,j)=>{
      star.setAttribute('aria-current',String(j===active))
      star.tabIndex=j===active?0:-1
    })
    const selected = stars[active]
    picker.href = selected.getAttribute('href')
    one('.log-title strong').textContent = selected.getAttribute('aria-label')
    one('.readout time').textContent = selected.dataset.date
    one('.readout b').textContent = selected.dataset.id
  }
  if (stars.length) {
    const random = stars[Math.floor(Math.random()*stars.length)]
    one('.roam').href = random.getAttribute('href')
    const tip=one('.star-preview')
    function preview(star,i){
      select(i)
      one('.star-preview span').textContent=star.getAttribute('aria-label')
      tip.hidden=false
      const rect=star.getBoundingClientRect(), box=section.getBoundingClientRect()
      const left=rect.left-box.left+(rect.width-tip.offsetWidth)/2
      tip.style.left=Math.max(12,Math.min(width-tip.offsetWidth-12,left))+'px'
      const top=rect.top-box.top
      tip.style.top=(top<145?top+rect.height+5:top-tip.offsetHeight-5)+'px'
    }
    stars.forEach((star,i)=>{
      star.onfocus=()=>{if(star.matches(':focus-visible'))preview(star,i)}
      star.onpointerenter=e=>{if(e.pointerType==='mouse')preview(star,i)}
      star.onpointerleave=star.onblur=()=>tip.hidden=true
      star.onkeydown=e=>{
        const step={ArrowLeft:-1,ArrowRight:1}[e.key]
        if(step){e.preventDefault();stars[(i+step+stars.length)%stars.length].focus()}
      }
    })
    one('.previous').onclick=()=>select(active-1)
    one('.next').onclick=()=>select(active+1)
  }

  // Direct manipulation on touch screens, with the same selection as the keyboard and arrows.
  const scrub=one('.scrub')
  if(scrub) {
    const hint=one('.scrub span'), initial=hint.textContent
    scrub.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return
      drag={x:e.clientX, start:active}
      scrub.setPointerCapture(e.pointerId)
      scrub.classList.add('dragging')
    }
    scrub.onpointermove=e=>{
      if(!drag||!scrub.hasPointerCapture(e.pointerId))return
      const steps=Math.round((drag.x-e.clientX)/Math.max(22,radius*.19))
      if(!steps&&active===drag.start)return
      select(drag.start+steps)
      hint.textContent=stars[active].getAttribute('aria-label')
    }
    scrub.onlostpointercapture=()=>{
      drag=null
      scrub.classList.remove('dragging')
      hint.textContent=initial
    }
  }

  function setSlide(btn) {
    currentSlide=section.dataset.scene=btn.dataset.slide
    slides.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)))
    one('.scene-name').textContent=btn.title
    const space=currentSlide==='0'
    if(!space) {
      const image='url('+JSON.stringify(btn.dataset.src)+')'
      one('.landscape').style.backgroundImage='linear-gradient(0deg,#020617d9,transparent 65%),linear-gradient(90deg,#030b20ac,transparent),'+image
      if(quote.dataset.live==='true'&&!greeting){
        fetch('https://v1.hitokoto.cn',{signal}).then(r=>r.json()).then(data=>{
          if(data.hitokoto?.length<=30){
            greeting=data.hitokoto
            if(currentSlide!=='0')quote.textContent=greeting
          }
        }).catch(()=>{})
      }
    }
    quote.textContent=space?original:greeting||original
    motion()
  }
  slides.forEach(btn=>btn.onclick=()=>setSlide(btn))
  one('.enter').onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
    e.preventDefault()
    const target=document.getElementById('latest')
    target.focus({preventScroll:true})
    target.scrollIntoView({behavior:paused?'instant':'smooth'})
  }

  // A sparse point field in perspective. The planet masks the far side of the field.
  let points=[]
  function resize(){
    width=section.clientWidth; height=section.clientHeight
    const scale=Math.min(devicePixelRatio||1,1.6)
    canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale)
    ctx?.setTransform(scale,0,0,scale,0,0)
    cx=world.offsetLeft;cy=world.offsetTop;radius=world.offsetWidth/2
    let seed=1287
    const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
    points=Array.from({length:Math.min(1800,Math.ceil(width*height/850))},()=>({
      x:(rand()*1.12-.06)*width-cx, y:(rand()*1.12-.06)*height-cy,
      z:rand(), phase:rand()*6.283, r:.29+Math.pow(rand(),6)*1.04
    }))
    scroll()
    draw(0)
  }
  function draw(rush) {
    if(!ctx)return
    ctx.clearRect(0,0,width,height)
    if(currentSlide!=='0')return
    const s=1+1.6*warp
    const px=cx+dx,py=cy+dy
    const time=elapsed*.001
    ctx.fillStyle='#d7e7ff'
    ctx.strokeStyle='#a5ccff'
    for(const p of points){
      const depth=p.z
      const mag=(1+.025*Math.sin(time*.18+p.phase)+warp*(.5+depth*3))*(1+depth*rush)
      const x=cx+p.x*mag+dx*(depth*1.65), y=cy+p.y*mag+dy*(depth*1.65)
      if(x<0||x>width||y<0||y>height)continue
      const dist=(x-px)**2+(y-py)**2
      if(dist<(radius*s)**2 && !rush)continue
      const flicker=.62+.32*Math.sin(p.phase+time*(.6+depth))
      ctx.globalAlpha=flicker*(.28+depth*.72)
      const stretch=(rush*.28+warp*.075)*depth
      if(stretch>.002){
        ctx.beginPath();ctx.moveTo(x,y)
        ctx.lineTo(x+(cx-x)*stretch,y+(cy-y)*stretch)
        ctx.lineWidth=p.r
        ctx.stroke()
      }else{
        ctx.beginPath();ctx.arc(x,y,p.r,0,Math.PI*2);ctx.fill()
        if(p.r>1.24 && depth>.58){
          ctx.globalAlpha*=.38
          ctx.fillRect(x-4,y-.36,8,.72);ctx.fillRect(x-.36,y-4,.72,8)
        }
      }
    }
    // The meteor crosses above the wordmark at long intervals.
    const phase=((time+10)%12)/1.25
    if(phase<1 && !warp){
      const x=width*(.46-.42*phase),y=height*(.06+.2*phase)
      const tailX=x+width*.1,tailY=y-height*.048
      const streak=ctx.createLinearGradient(x,y,tailX,tailY)
      streak.addColorStop(0,'#e8f7ff');streak.addColorStop(1,'#6aaaff00')
      ctx.globalAlpha=Math.sin(phase*Math.PI)*.8
      ctx.strokeStyle=streak;ctx.lineWidth=1.15
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tailX,tailY);ctx.stroke()
      ctx.beginPath();ctx.arc(x,y,1.2,0,Math.PI*2);ctx.fill()
    }
    ctx.globalAlpha=1
  }
  function tick(now){
    frame=0
    if(!visible||paused||document.hidden||currentSlide!=='0')return
    const diff=last?now-last:33
    if(diff>=30 || intro){
      elapsed+=Math.min(diff,60);last=now
      dx+=(ptrX-dx)*.085;dy+=(ptrY-dy)*.085
      world.style.setProperty('--pan-x',dx.toFixed(2)+'px')
      world.style.setProperty('--pan-y',dy.toFixed(2)+'px')
      draw(intro ? Math.pow(Math.max(0,1-intro.currentTime/1100),2) : 0)
    }
    frame=requestAnimationFrame(tick)
  }
  function motion(){
    cancelAnimationFrame(frame)
    section.classList.toggle('paused',paused)
    playback.title=paused?'播放星空动画':'暂停星空动画'
    playback.setAttribute('aria-label',playback.title)
    if(paused||currentSlide!=='0'){
      intro?.cancel();intro=null
      dx=dy=0
      world.style.removeProperty('--pan-x');world.style.removeProperty('--pan-y')
      scroll()
      draw(0)
    } else if(visible&&!document.hidden)frame=requestAnimationFrame(tick)
  }
  function scroll(){
    const top=section.getBoundingClientRect().top
    document.body.classList.toggle('in-space',top+height>64 && top<innerHeight)
    const t=Math.min(1,Math.max(0,-top/height))
    warp=paused?0:t*t
    section.style.setProperty('--warp',warp.toFixed(4))
    section.style.setProperty('--fade',Math.max(0,1-3*warp).toFixed(3))
  }
  playback.onclick=()=>{
    paused=!paused
    localStorage.orbitMotion=paused?'off':'on'
    motion()
  }
  reduced.addEventListener('change',e=>{paused=e.matches||localStorage.orbitMotion==='off';motion()},{signal})
  section.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'||paused||drag)return
    ptrX=(e.clientX/width-.5)*16
    ptrY=(e.clientY/height-.5)*14
  },{signal})
  section.addEventListener('pointerleave',()=>{ptrX=ptrY=0},{signal})
  window.addEventListener('scroll',scroll,{passive:true,signal})
  document.addEventListener('visibilitychange',motion,{signal})
  const sizeObserver=new ResizeObserver(resize)
  sizeObserver.observe(section)
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    if(first&&visible&&!again&&!paused){
      first=false
      intro=world.animate([
        {scale:'0.64',opacity:.12,transformOrigin:'0% 0%'},
        {scale:'1',opacity:1,transformOrigin:'0% 0%'}
      ],{duration:1450,easing:'cubic-bezier(.16,.81,.2,1)'})
      intro.onfinish=()=>{intro=null}
      one('.launch-copy').animate([{opacity:.2,translate:'0 16px'},{opacity:1,translate:'0 0'}],{duration:850,easing:'ease-out'})
    }
    motion()
  })
  resize()
  observer.observe(section)
  return ()=>{
    controller.abort();observer.disconnect();sizeObserver.disconnect()
    cancelAnimationFrame(frame)
    document.body.classList.remove('in-space')
  }
}



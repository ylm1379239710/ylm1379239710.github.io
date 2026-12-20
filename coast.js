window.mountCoast = function mountCoast(scene) {
  if (!scene) return
  if(scene.classList.contains('personal')) mountDesk(scene, document.getElementById('desk'))
  mountPostcard(scene,document.getElementById('postcard'))
  const get = selector => scene.querySelector(selector)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const hear = get('.surf')
  const cat = get('.kitten')
  const message = get('.cat-says')
  const chime = get('.chime')
  const random = get('.surprise')
  const phrases = ['喵～再睡五分钟…', '今天也要好好休息呀！', '给你留了个晒太阳的位置。', '呼噜呼噜…']
  let count = 0, timeout, bellTimeout
  if (random) {
    const urls=JSON.parse(random.dataset.posts)
    random.href=urls[Math.floor(Math.random()*urls.length)]
  }
  get('.enter').onclick = event => {
    if(event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return
    event.preventDefault()
    const list=document.getElementById('latest')
    list.focus({preventScroll:true})
    list.scrollIntoView({behavior:reduced.matches?'instant':'smooth'})
  }
  cat.onclick=()=>{
    clearTimeout(timeout)
    message.textContent=phrases[count++ % phrases.length]
    cat.classList.add('purring')
    timeout=setTimeout(()=>{
      cat.classList.remove('purring')
      message.textContent=''
    },2700)
  }

  // Local Web Audio, created only after a user gesture.
  let audio, sea, volume
  function connect(){
    audio ||= new AudioContext()
    if(audio.state==='suspended') audio.resume()
    return audio
  }
  chime.onclick=()=>{
    clearTimeout(bellTimeout)
    chime.classList.add('ringing')
    bellTimeout=setTimeout(()=>chime.classList.remove('ringing'),1400)
    if(!window.AudioContext) return
    const ac=connect()
    const pitch=[1174.66,1318.51,1567.98,1760][Math.floor(Math.random()*4)]
    for(const [multiple,delay,strength] of [[1,0,.055],[2.72,.003,.008],[1.5,.16,.018]]){
      const tone=ac.createOscillator(),gain=ac.createGain(),t=ac.currentTime+delay
      tone.frequency.value=pitch*multiple
      gain.gain.setValueAtTime(0,t)
      gain.gain.linearRampToValueAtTime(strength,t+.005)
      gain.gain.exponentialRampToValueAtTime(.00001,t+1.8)
      tone.connect(gain).connect(ac.destination)
      tone.start(t);tone.stop(t+1.9)
    }
  }
  function startWaves(){
    const ac=connect()
    const buffer=ac.createBuffer(2,ac.sampleRate*9,ac.sampleRate)
    for(let channel=0;channel<2;channel++){
      const samples=buffer.getChannelData(channel)
      let low=0
      for(let i=0;i<samples.length;i++){
        const wave=Math.sin(2*Math.PI*i/samples.length-.16*channel)
        const noise=Math.random()*2-1
        low=.985*low+.015*noise
        samples[i]=(.24*noise+low*4)*(.52+.28*wave+.12*wave*wave)
      }
    }
    sea=ac.createBufferSource()
    sea.buffer=buffer
    sea.loop=true
    const filter=ac.createBiquadFilter()
    filter.frequency.value=1700
    volume=ac.createGain()
    volume.gain.value=0
    sea.connect(filter).connect(volume).connect(ac.destination)
    sea.start()
    volume.gain.setTargetAtTime(.28,ac.currentTime,.33)
  }
  if(!window.AudioContext) hear.hidden=true
  hear.onclick=()=>{
    if(sea){
      volume.gain.setTargetAtTime(0,audio.currentTime,.05)
      sea.stop(audio.currentTime+.3)
      sea=null
    }else startWaves()
    hear.setAttribute('aria-pressed',String(!!sea))
    get('.surf span').textContent=sea?'关掉海浪声':'听听海'
  }
  const scroll=()=>{
    const top=scene.getBoundingClientRect().bottom
    document.body.classList.toggle('at-coast',top>65)
    if(sea)volume.gain.setTargetAtTime(top>0 ? .28 : 0,audio.currentTime,.14)
  }
  scroll()
  window.addEventListener('scroll',scroll,{passive:true})
  return ()=>{
    clearTimeout(timeout)
    clearTimeout(bellTimeout)
    window.removeEventListener('scroll',scroll)
    document.body.classList.remove('at-coast')
    audio?.close()
  }
}


function mountPostcard(scene,dialog){
  const canvas=dialog.querySelector('canvas'),ctx=canvas.getContext('2d')
  const input=dialog.querySelector('input'),save=dialog.querySelector('.export-card button')
  const note=dialog.querySelector('small')
  const styles={day:'/coast.webp',night:'/coast-evening.webp',sunset:'/landscape/top_img_8.jpg'}
  const stamp=new Date().toLocaleDateString('sv-SE').replaceAll('-','.')
  let image
  function paint(){
    if(!image?.naturalWidth)return
    // A high-resolution print with the image, inscription and a dated postmark.
    ctx.fillStyle='#fffcf0'
    ctx.fillRect(0,0,1440,1040)
    const w=1360,h=770,k=Math.max(w/image.width,h/image.height)
    ctx.drawImage(image,(image.width-w/k)/2,(image.height-h/k)*.87,w/k,h/k,40,40,w,h)
    ctx.fillStyle='#183e4a'
    ctx.font='600 46px Nunito,"Microsoft YaHei",sans-serif'
    ctx.fillText(input.value,62,904,1030)
    ctx.font='700 39px Kalam,cursive'
    ctx.fillStyle='#09796f'
    ctx.fillText('OneMe.Log',64,986)
    ctx.font='600 27px Nunito,sans-serif'
    ctx.fillStyle='#587c7e'
    ctx.fillText('·   '+stamp,298,982)
    ctx.save()
    ctx.translate(1260,907);ctx.rotate(-.18)
    ctx.strokeStyle=ctx.fillStyle='#db6547'
    ctx.lineWidth=4
    for(const radius of [98,87]){
      ctx.beginPath();ctx.arc(0,0,radius,0,2*Math.PI);ctx.stroke()
    }
    ctx.textAlign='center'
    ctx.font='900 22px Nunito,sans-serif'
    ctx.fillText('BY THE SEA',0,-40)
    ctx.fillText('POST',0,61)
    ctx.beginPath();ctx.arc(0,7,27,Math.PI,2*Math.PI);ctx.stroke()
    for(const y of [10,26]){
      ctx.beginPath()
      for(let x=-57;x<=57;x+=2)ctx.lineTo(x,y+4*Math.sin(x/7))
      ctx.stroke()
    }
    for(const y of [-12,4,20]){
      ctx.beginPath()
      for(let x=-173;x<-78;x+=2)ctx.lineTo(x,y+4*Math.sin(x/8))
      ctx.stroke()
    }
    ctx.restore()
  }
  async function select(key){
    dialog.querySelectorAll('[data-sky]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.sky===key)))
    note.textContent='正在准备预览…'
    save.disabled=true
    const pic=new Image()
    image=pic
    pic.src=styles[key]
    try{
      await Promise.all([pic.decode(),document.fonts.ready])
      if(pic!==image)return
      paint()
      save.disabled=false
      note.textContent='只在本机生成 · PNG'
    }catch{if(pic===image)note.textContent='图片未加载，请重试'}
  }
  scene.querySelector('.card-maker').onclick=()=>{
    dialog.showModal()
    select(document.documentElement.dataset.mode==='dark'?'night':'day')
  }
  dialog.querySelectorAll('[data-sky]').forEach(el=>el.onclick=()=>select(el.dataset.sky))
  input.oninput=paint
  save.onclick=()=>canvas.toBlob(blob=>{
    if(!blob){note.textContent='请重试';return}
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='OneMe-'+stamp+'.png'
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  })
}

function mountDesk(scene, dialog) {
  const note=scene.querySelector('.desk-note')
  const interests=[...scene.querySelectorAll('[data-peek]')]
  const labels=[...note.querySelectorAll('span')]
  const tabs=[...dialog.querySelectorAll('[data-switch]')]
  const pages=[...dialog.querySelectorAll('.desk-sheet')]
  let current=0
  function show(index){
    current=index
    labels.forEach((el,i)=>el.hidden=i!==index)
    pages.forEach((el,i)=>el.hidden=i!==index)
    tabs.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)))
    interests.forEach((el,i)=>el.classList.toggle('inked',i===index))
  }
  function open(index){
    show(index)
    dialog.showModal()
    tabs[index].focus({preventScroll:true})
    dialog.scrollTop=0
  }
  interests.forEach((el,i)=>{
    el.onpointerenter=event=>{if(event.pointerType==='mouse')show(i)}
    el.onfocus=()=>show(i)
    el.onclick=()=>open(i)
  })
  tabs.forEach((el,i)=>el.onclick=()=>show(i))
  note.onclick=()=>open(current)
  dialog.addEventListener('click',event=>{
    if(event.target.closest('a[href^="/"]'))dialog.close()
  })
  show(0)
}

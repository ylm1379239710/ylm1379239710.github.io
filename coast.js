window.mountCoast = function mountCoast(scene) {
  if (!scene) return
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


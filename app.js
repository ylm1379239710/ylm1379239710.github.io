'use strict'
const $ = (selector, root=document) => root.querySelector(selector)
const all = (selector, root=document) => Array.from(root.querySelectorAll(selector))
const settings = document.body.dataset
const menu = $('#context'), finder = $('#finder'), zoom = $('#zoom')
const mode = () => document.documentElement.dataset.mode = localStorage.mode =
  document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark'
$('#mode').onclick = mode
document.body.classList.toggle('wide',localStorage.wide==='1')
$('#columns').onclick=()=>localStorage.wide=document.body.classList.toggle('wide')?'1':'0'
$('#menu').onclick = () => $('nav').classList.toggle('open')
$('#top').onclick = () => scrollTo({top:0,behavior:'smooth'})
let selection='', positions=[], player, inlinePlayer, generation=0
function scrollState(){
  $('progress').value=scrollY / Math.max(1,document.documentElement.scrollHeight-innerHeight)
  $('#top').hidden=scrollY<350
  const active=positions.filter(([a,target])=>target.getBoundingClientRect().top<100).pop()
  positions.forEach(([a])=>a.classList.toggle('current',a===active?.[0]))
  if(active){
    const aside=$('.contents'), link=active[0]
    if(aside && (link.offsetTop<aside.scrollTop||link.offsetTop>aside.scrollTop+aside.clientHeight-35))
      aside.scrollTop=link.offsetTop-40
  }
}
addEventListener('scroll',scrollState,{passive:true})
document.addEventListener('contextmenu',e=>{
 if(e.shiftKey||e.target.closest('a,input,textarea,img,[contenteditable]'))return
 e.preventDefault()
 selection=getSelection().toString()
 $('[data-act=copy]').hidden=!selection
 menu.hidden=false
 menu.style.left=Math.max(0,Math.min(innerWidth-menu.offsetWidth,e.clientX))+'px'
 menu.style.top=Math.max(0,Math.min(innerHeight-menu.offsetHeight,e.clientY))+'px'
})
async function copy(text,el){
 const label=el.textContent
 try{await navigator.clipboard.writeText(text);el.textContent='已复制'}
 catch{prompt('请手动复制',text)}
 setTimeout(()=>el.textContent=label,1400)
}
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]')
 if(el)switch(el.dataset.act){
   case 'mode':mode();break
   case 'back':history.back();break
   case 'forward':history.forward();break
   case 'reload':location.reload();break
   case 'focus':document.body.classList.toggle('focus');break
   case 'copy':copy(selection,el);break
   case 'share':copy(location.href.split('#')[0],el);break
 }
 menu.hidden=true
 if(!e.target.closest('nav,#menu')||e.target.closest('a'))$('nav').classList.remove('open')
 all('nav details').forEach(d=>{if(!d.contains(e.target)||e.target.closest('a'))d.open=false})
 if(e.target.matches('article img')){$('img',zoom).src=e.target.src;zoom.showModal()}
 if(e.target.closest('#zoom'))zoom.close()
 if(e.target===finder||e.target.closest('#matches a'))finder.close()
 if(e.target.closest('a,button,input,summary,dialog,.aplayer,.launch,.coast,header')||matchMedia('(prefers-reduced-motion:reduce)').matches)return
 const heart=document.createElement('span')
 heart.textContent='♥'
 heart.style.cssText='position:fixed;pointer-events:none;color:#ff805b;left:'+e.clientX+'px;top:'+e.clientY+'px'
 document.body.append(heart)
 heart.animate([{opacity:1},{opacity:0,transform:'translateY(-58px) scale(1.8)'}],650).onfinish=()=>heart.remove()
})
let index
async function search(){
 const input=$('input',finder),out=$('#matches')
 out.textContent='正在读取索引…'
 try{
  index ||= await fetch('/search.json').then(r=>r.json())
  const q=input.value.trim().toLowerCase()
  out.replaceChildren()
  for(const p of index){
    if(![p.title,...p.tags,p.text].join(' ').toLowerCase().includes(q))continue
  const a=document.createElement('a')
    a.href='/'+p.url.replace(/^\/+/, '')
    a.textContent=p.title
    out.append(a)
  }
  if(!out.childElementCount)out.textContent='没有匹配的文章'
 }catch{out.textContent='索引加载失败，请刷新重试'}
}
$('#search').onclick=()=>{finder.showModal();$('input',finder).focus();search()}
$('input',finder).oninput=search
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'){menu.hidden=true;document.body.classList.remove('focus')}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();$('#search').click()}
})
function traditional(){
 const map=new Map(Array.from(JTPYStr(),(ch,i)=>[ch,FTPYStr()[i]]))
 const walk=document.createTreeWalker($('main'),NodeFilter.SHOW_TEXT)
 while(walk.nextNode()){
  const n=walk.currentNode
  if(!n.parentElement.closest('pre,code,script,style'))n.nodeValue=n.nodeValue.replace(/[一-龥]/g,c=>map.get(c)||c)
 }
}
$('#translate').onclick=()=>{localStorage.traditional=localStorage.traditional==='1'?'0':'1';location.reload()}
function pagination(panel,page=0){
 const items=all('.media',panel),pager=$('.pager',panel)
 if(!pager)return
 items.forEach((item,i)=>item.hidden=Math.floor(i/10)!==page)
 pager.replaceChildren()
 if(items.length<=10)return
 for(let i=0;i<Math.ceil(items.length/10);i++){
   const btn=document.createElement('button')
   btn.textContent=i+1
   btn.classList.toggle('active',i===page)
   btn.onclick=()=>{pagination(panel,i);panel.scrollIntoView()}
   pager.append(btn)
 }
}
async function music(el,fixed=false){
 const id=fixed?settings.playlist:el.dataset.music
 const token=generation
 try{
  const audio=await fetch('https://api.i-meto.com/meting/api?server=netease&type=playlist&id='+id,{signal:AbortSignal.timeout(9000)}).then(r=>r.json())
  if(!fixed&&(token!==generation||el.closest('.panel').hidden))return
  if(!audio.length)throw Error()
  const ap=new APlayer({container:el,fixed,audio,preload:'none',volume:.2,theme:'#e47755',order:fixed?'random':'list',listFolded:fixed,listMaxHeight:'640px'})
  if(fixed){player=ap;ap.play()}else inlinePlayer=ap
 }catch{
  if(fixed)location.href='/music/'
  else {
    const frame=document.createElement('iframe')
    frame.src='https://music.163.com/outchain/player?type=0&id='+encodeURIComponent(id)+'&auto=0&height=430'
    frame.title='网易云音乐歌单'
    frame.style.cssText='width:100%;height:520px;border:none'
    el.replaceChildren(frame)
  }
 }
}
$('#audio').onclick=async()=>{
 if(player)return player.toggle()
 if(!settings.playlist){location.href='/music/';return}
 $('#audio').disabled=true
 await music($('#player'),true)
 $('#audio').disabled=false
}
function tab(i){
 all('.tabs button').forEach((b,j)=>b.classList.toggle('active',i===j))
 inlinePlayer?.destroy()
 inlinePlayer=null
 all('.panel').forEach((panel,j)=>{
   panel.hidden=i!==j
   if(panel.hidden)return
   pagination(panel)
   const target=$('[data-music]',panel)
   if(target)music(target)
 })
}
function external(src){
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src=src;script.onload=resolve;script.onerror=reject
  document.head.append(script)
 })
}
function comments(){
 const target=$('#twikoo')
 if(!target)return
 const observer=new IntersectionObserver(async entries=>{
  if(!entries[0].isIntersecting)return
  observer.disconnect()
  try{
    if(!window.twikoo)await external('https://cdn.jsdelivr.net/npm/twikoo/dist/twikoo.all.min.js')
    if(target.isConnected){target.textContent='';await window.twikoo.init({envId:settings.twikoo,el:'#twikoo'})}
  }catch{target.textContent='评论服务暂时不可用。'}
 },{rootMargin:'320px'})
 observer.observe(target)
}
let disposeLanding
function init(){
 generation++
 disposeLanding?.()
 disposeLanding=window.mountCoast?.($('.coast')) || window.mountOrbit?.($('.launch'))
 document.body.classList.remove('focus')
 all('nav a').forEach(a=>a.classList.toggle('active',a.pathname===location.pathname))
 all('[data-repo]').forEach(el=>fetch('https://api.github.com/repos/'+el.dataset.repo).then(r=>r.json()).then(data=>{
  if(typeof data.stargazers_count==='number')el.textContent=' · ★ '+data.stargazers_count
 }).catch(()=>{}))
 all('.tabs button').forEach((b,i)=>b.onclick=()=>tab(i))
 tab(0)
 all('article figure.highlight').forEach(el=>{
   const b=document.createElement('button')
   b.className='copy';b.textContent='复制代码'
   b.onclick=()=>copy($('.code pre',el).innerText,b)
   el.append(b)
 })
 const notice=$('.notice[data-date]')
 if(notice){
   const days=Math.floor((Date.now()-Date.parse(notice.dataset.date))/86400000)
   if(days>90){notice.hidden=false;notice.textContent='距上次更新已有 '+days+' 天，部分内容可能已过时。'}
 }
 positions=all('.contents a').map(a=>[a,document.getElementById(decodeURIComponent(a.hash.slice(1)))]).filter(pair=>pair[1])
 if(localStorage.traditional==='1')traditional()
 scrollState()
 comments()
 if(settings.count==='true')external('https://busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js').catch(()=>{})
}
init()
if(window.Pjax){
 new Pjax({elements:'a[href^="/"]:not([target])',selectors:['title','meta[name=description]','link[rel=canonical]','main'],cacheBust:false})
 document.addEventListener('pjax:success',init)
}



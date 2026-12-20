'use strict'
const $ = (selector, root=document) => root.querySelector(selector)
const all = (selector, root=document) => Array.from(root.querySelectorAll(selector))
const settings = document.body.dataset
const menu = $('#context'), finder = $('#finder'), zoom = $('#zoom')
const prefs=(()=>{try{return localStorage}catch{return {}}})()
const mode = () => document.documentElement.dataset.mode = prefs.mode =
  document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark'
$('#mode').onclick = mode
document.body.classList.toggle('wide',prefs.wide==='1')
$('#columns').onclick=()=>prefs.wide=document.body.classList.toggle('wide')?'1':'0'
$('#menu').onclick = () => $('#menu').setAttribute('aria-expanded',String($('nav').classList.toggle('open')))
function focusMode(on){
  document.body.classList.toggle('focus',on)
  const b=$('.reading-tools [data-act=focus] span')
  if(b)b.textContent=on?'退出阅读':'阅读模式'
}
$('#unfocus').onclick=()=>focusMode(false)
$('#top').onclick = () => scrollTo({top:0,behavior:'smooth'})
let selection='', positions=[], activeLink, player, inlinePlayer, generation=0
function scrollState(){
  if(!$('.post'))$('progress').value=scrollY / Math.max(1,document.documentElement.scrollHeight-innerHeight)
  $('#top').hidden=scrollY<350
  let lo=0,hi=positions.length
  while(lo<hi){
    const mid=(lo+hi)>>1
    if(positions[mid][1].getBoundingClientRect().top<100)lo=mid+1
    else hi=mid
  }
  const link=positions[lo-1]?.[0]
  if(link===activeLink)return
  activeLink?.classList.remove('current')
  activeLink=link
  if(link){
    link.classList.add('current')
    const aside=$('.contents')
    if(aside?.clientHeight && (link.offsetTop<aside.scrollTop+58||link.offsetTop>aside.scrollTop+aside.clientHeight-35))
      aside.scrollTop=link.offsetTop-68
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
   case 'focus':if($('.post'))focusMode(!document.body.classList.contains('focus'));break
   case 'copy':copy(selection,el);break
   case 'share':copy(location.href.split('#')[0],el);break
 }
 menu.hidden=true
 if(!e.target.closest('nav,#menu')||e.target.closest('a'))$('nav').classList.remove('open')
 all('nav details').forEach(d=>{if(!d.contains(e.target)||e.target.closest('a'))d.open=false})
 if(e.target.matches('article img')){$('img',zoom).src=e.target.src;$('img',zoom).alt=e.target.alt;zoom.showModal()}
 if(e.target.closest('#zoom'))zoom.close()
 if(e.target.closest('#matches a'))finder.close()
 if(!$('nav').classList.contains('open'))$('#menu').setAttribute('aria-expanded','false')
 if(e.target.closest('a,button,input,summary,dialog,.aplayer,.launch,.coast,header,article')||matchMedia('(prefers-reduced-motion:reduce)').matches)return
 const heart=document.createElement('span')
 heart.textContent='♥'
 heart.style.cssText='position:fixed;pointer-events:none;color:#ff805b;left:'+e.clientX+'px;top:'+e.clientY+'px'
 document.body.append(heart)
 heart.animate([{opacity:1},{opacity:0,transform:'translateY(-58px) scale(1.8)'}],650).onfinish=()=>heart.remove()
})
let index,selected=-1
const query=$('input',finder),matches=$('#matches'),total=$('#total')
function highlight(parent,text,q){
 const pos=text.toLowerCase().indexOf(q)
 if(!q||pos<0){parent.textContent=text;return}
 const mark=document.createElement('mark')
 mark.textContent=text.slice(pos,pos+q.length)
 parent.append(text.slice(0,pos),mark,text.slice(pos+q.length))
}
async function search(){
 total.textContent='读取中…'
 try{
  index ||= fetch('/search.json').then(r=>r.json())
  const posts=await index,q=query.value.trim().toLowerCase()
  const results=[]
  for(const p of posts){
    const title=p.title.toLowerCase(),items=[...new Set([p.category,...p.tags].filter(Boolean))].join(' · ')
    const pos=q?p.text.toLowerCase().indexOf(q):-1
    const rank=title.startsWith(q)?0:title.includes(q)?1:items.toLowerCase().includes(q)?2:pos>=0?3:-1
    if(rank>=0)results.push({p,rank,pos,items})
  }
  total.textContent=q?'找到 '+results.length+' 篇文章':'全部文章 · '+results.length
  matches.replaceChildren()
  selected=-1
  for(const {p,pos,items,rank} of results.sort((a,b)=>a.rank-b.rank)){
    const a=document.createElement('a'),title=document.createElement('strong'),sub=document.createElement('small')
    a.href='/'+p.url.replace(/^\/+/, '')
    highlight(title,p.title,q)
    const snippet=rank===3?(pos>25?'…':'')+p.text.slice(Math.max(pos-25,0),pos+52)+'…':p.date+' · '+items
    highlight(sub,snippet,q)
    a.append(title,sub)
    matches.append(a)
  }
  matches.scrollTop=0
  if(!results.length)matches.textContent='没有匹配的文章，换个关键词试试。'
 }catch{index=null;matches.replaceChildren();total.textContent='索引加载失败，请重试'}
}
$('#search').onclick=()=>{finder.showModal();query.focus();query.select();search()}
query.oninput=search
query.onkeydown=e=>{
 if(e.isComposing||!['ArrowDown','ArrowUp','Enter'].includes(e.key))return
 e.preventDefault()
 const links=all('a',matches)
 if(!links.length)return
 if(e.key==='Enter'){links[Math.max(0,selected)].click();return}
 selected=(selected<0?(e.key==='ArrowDown'?0:links.length-1):(selected+(e.key==='ArrowDown'?1:-1)+links.length)%links.length)
 links.forEach((a,i)=>a.classList.toggle('chosen',i===selected))
 links[selected].scrollIntoView({block:'nearest'})
}
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('dialog[open]')){menu.hidden=true;focusMode(false);$('nav').classList.remove('open');$('#menu').setAttribute('aria-expanded','false');all('nav details').forEach(d=>d.open=false)}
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
$('#translate').onclick=()=>{prefs.traditional=prefs.traditional==='1'?'0':'1';location.reload()}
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
 focusMode(false)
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
 if(prefs.traditional==='1')traditional()
 window.journal.mount()
 scrollState()
 comments()
 if(settings.count==='true')external('https://busuanzi.ibruce.info/busuanzi/2.3/busuanzi.pure.mini.js').catch(()=>{})
}
init()
if(window.Pjax){
 new Pjax({elements:'a[href^="/"]:not([target])',selectors:['title','meta[name=description]','link[rel=canonical]','main'],cacheBust:false})
 document.addEventListener('pjax:success',init)
}


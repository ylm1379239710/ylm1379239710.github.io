'use strict'
// Keep reading data on this device. Restricted browsers can still read normally.
window.journal = (()=>{
 const one=(s,el=document)=>el.querySelector(s)
 const list=(s,el=document)=>[...el.querySelectorAll(s)]
 const make=(name,text)=>{const el=document.createElement(name);el.textContent=text;return el}
 const shelf=one('#library'),flash=one('#flash'),storeKey='oneme.reading.v1'
 let recent=[], saved=[], size=0, article, tab, timer, saveTimer, record, lastY
 const valid=p=>p && typeof p.title==='string' && typeof p.url==='string' && /^\/(?![\\/])/.test(p.url)
 function load(){
   try{
     const data=JSON.parse(localStorage.getItem(storeKey)||'{}')
     saved=(data.saved||[]).filter(valid)
     recent=(data.recent||[]).filter(valid)
     size=Math.min(5,Math.max(-2,Number(data.size)||0))
   }catch{}
 }
 function message(text){
   flash.textContent=text
   flash.hidden=false
   clearTimeout(timer)
   timer=setTimeout(()=>flash.hidden=true,1850)
 }
 function persist(){
   try{localStorage.setItem(storeKey,JSON.stringify({saved,recent,size}))}
   catch{message('当前浏览器无法保存阅读记录')}
 }
 function bookmarks(){
   for(const b of list('[data-save]')){
     const on=saved.some(p=>p.url===b.dataset.save)
     b.setAttribute('aria-pressed',String(on))
     b.title=on?'取消收藏':'收藏文章'
     b.setAttribute('aria-label',b.title+' · '+b.dataset.title)
     if(one('span',b))one('span',b).textContent=on?'已收藏':'收藏'
   }
   one('#shelf').classList.toggle('marked',saved.length>0)
 }
 function render(view){
   tab=view
   const out=one('#shelf-list'),posts=view==='saved'?saved:recent
   list('[data-list]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.list===view)))
   one('#clear-recent').hidden=view!=='recent'||!posts.length
   out.replaceChildren()
   if(!posts.length)out.append(make('p',view==='saved'?'点击文章上的书签，就能在这里找到它。':'还没有阅读记录。'))
   for(const post of posts){
     const row=make('div',''),link=make('a',''),remove=make('button',view==='saved'?'取消收藏':'移除')
     const progress=recent.find(p=>p.url===post.url)?.progress||0
     const resume=progress>0 && progress<1
     link.href=post.url+(resume?'#resume':'')
     link.append(make('strong',post.title),make('small',resume?'继续阅读 · '+Math.round(progress*100)+'%':progress===1?'已读完 · 重新阅读':'开始阅读'))
     link.onclick=e=>{
       if(e.ctrlKey||e.metaKey||e.shiftKey)return
       shelf.close()
       if(article && post.url===record?.url){
         e.preventDefault()
         if(resume)restore(progress)
         else scrollTo(0,0)
       }
     }
     remove.onclick=()=>{
       if(view==='saved')saved=saved.filter(p=>p.url!==post.url)
       else recent=recent.filter(p=>p.url!==post.url)
       persist();bookmarks();render(view)
     }
     row.append(link,remove);out.append(row)
   }
 }
 one('#shelf').onclick=()=>{
   render(saved.length || !recent.length?'saved':'recent')
   shelf.showModal()
 }
 one('#clear-recent').onclick=()=>{
   if(!confirm('清空这个浏览器中的阅读记录？收藏会保留。'))return
   recent=[];persist();render('recent')
 }
 list('[data-list]').forEach(b=>b.onclick=()=>render(b.dataset.list))
 function resize(){
   document.documentElement.style.setProperty('--size-step',size+'px')
   list('[data-size]').forEach(b=>b.disabled=+b.dataset.size>0?size>=5:size<=-2)
 }
 document.addEventListener('click',e=>{
   const target=e.target,save=target.closest('[data-save]'),font=target.closest('[data-size]')
   if(save){
     const {save:url,title}=save.dataset
     if(saved.some(p=>p.url===url)){
       saved=saved.filter(p=>p.url!==url);message('已取消收藏')
     }else{saved.unshift({url,title});message('已加入收藏')}
     persist();bookmarks()
   }
   if(font){size+=+font.dataset.size;resize();persist()}
   if(target.closest('[data-close]'))target.closest('dialog').close()
   if(target.matches('dialog')&&target.id!=='zoom'){
     const r=target.getBoundingClientRect()
     if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)target.close()
   }
 })
 addEventListener('storage',e=>{
   if(e.key!==storeKey)return
   load();resize();bookmarks()
   if(shelf.open)render(tab)
 })
 // Progress ends at the last line rather than the footer or comments.
 function range(){
   const r=article.getBoundingClientRect()
   return {start:scrollY+r.top-100,span:Math.max(1,r.height-innerHeight+140)}
 }
 function restore(value){
   const {start,span}=range()
   scrollTo(0,start+span*value)
 }
 function onScroll(){
   if(!article?.isConnected||lastY===scrollY)return
   lastY=scrollY
   const {start,span}=range()
   const progress=Math.max(0,Math.min(1,(scrollY-start)/span))
   one('progress').value=progress
   const percent=one('#percent')
   if(percent)percent.textContent=Math.round(progress*100)+'%'
   if(scrollY<8)return
   const current=recent.find(p=>p.url===record.url)
   if(!current||current.progress===progress)return
   current.progress=progress
   clearTimeout(saveTimer)
   saveTimer=setTimeout(persist,250)
 }
 addEventListener('scroll',onScroll,{passive:true})
 addEventListener('resize',()=>{lastY=undefined;onScroll()})
 document.addEventListener('pjax:send',()=>{if(article)persist()})
 addEventListener('pagehide',()=>{if(article)persist()})
 const toc=make('dialog','')
 toc.className='mobile-toc'
 toc.setAttribute('aria-label','文章目录')
 document.body.append(toc)
 one('#toc-open').onclick=()=>{
   const copy=one('.contents').cloneNode(true)
   one('#percent',copy)?.remove()
   copy.className='toc-list'
   const close=make('button','关闭')
   close.dataset.close=''
   one('h3',copy).append(close)
   toc.replaceChildren(copy)
   toc.showModal()
   one('.current',toc)?.scrollIntoView({block:'center'})
 }
 toc.onclick=e=>{if(e.target.closest('a'))toc.close()}
 function mount(){
   clearTimeout(saveTimer)
   const topics=one('.topics')
   if(topics){
     topics.hidden=false
     for(const button of list('[data-topic]')){
       button.onclick=()=>{
         const chosen=button.dataset.topic
         for(const b of list('[data-topic]'))b.setAttribute('aria-pressed',String(b===button))
         for(const card of list('.story'))card.hidden=chosen?!JSON.parse(card.dataset.topics).includes(chosen):card.hasAttribute('data-extra')
         const pager=one('#latest .pager')
         if(pager)pager.hidden=!!chosen
       }
     }
   }
   article=one('.post article')
   one('#toc-open').hidden=!one('.contents')
   one('#unfocus').hidden=!article
   if(article){
     const {save:url,title}=one('.post [data-save]').dataset
     const progress=recent.find(p=>p.url===url)?.progress||0
     record={url,title,progress}
     recent=[record,...recent.filter(p=>p.url!==url)].slice(0,24)
     persist()
     lastY=undefined
     const current=article
     one('progress').value=0
     requestAnimationFrame(()=>{if(current.isConnected)onScroll()})
     if(location.hash==='#resume'&&progress>0){
       history.replaceState(history.state,'',location.pathname+location.search)
       Promise.all([document.fonts.ready,...list('img',article).map(img=>img.decode().catch(()=>{}))])
         .then(()=>{if(current.isConnected&&scrollY<10)restore(progress)})
     }
   }
   bookmarks();resize()
 }
 load()
 return {mount}
})()

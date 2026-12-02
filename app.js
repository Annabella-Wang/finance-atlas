// Chapter order is defined by the tree. Each published chapter keeps a stable URL fragment.
function ordered(chapters) {
  const result = [];
  function walk(parent) {
    for (const row of chapters.filter(c => c.parent === parent)) {
      result.push(row);
      walk(row.id);
    }
  }
  walk(null);
  return result;
}
function esc(value) {
  return String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
}
function inline(text) {
  return esc(text).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}
function formatBody(chapter) {
  const lines = chapter.body.replace(/\r/g,'').split('\n');
  const out = [];
  let rows = [];
  function flushTable() {
    if (!rows.length) return;
    out.push('<div class="tableWrap"><table>'+rows.map((row,i) => '<tr>'+row.map(cell => i===0 ? '<th scope="col">'+inline(cell)+'</th>' : '<td>'+inline(cell)+'</td>').join('')+'</tr>').join('')+'</table></div>');
    rows = [];
  }
  for (const line of lines) {
    if (line.includes('\t')) { rows.push(line.split('\t')); continue; }
    flushTable();
    const text = line.trim();
    if (!text) continue;
    const pic = /^!\[(.*?)\]\((pic-[a-z0-9-]+)\)$/.exec(text);
    if (pic) {
      const url = chapter.images[pic[2]];
      if (!url) throw new Error('请重新插入「'+chapter.title+'」中缺少的图片。');
      out.push('<figure><img alt="'+esc(pic[1])+'" src="'+esc(url)+'">'+(pic[1]?'<figcaption>'+esc(pic[1])+'</figcaption>':'')+'</figure>');
    } else if (/^##[^#].*##$/.test(text)) {
      out.push('<h2>'+inline(text.slice(2,-2).trim())+'</h2>');
    } else if (/^#{1,3}\s/.test(text)) {
      out.push('<h2>'+inline(text.replace(/^#{1,3}\s+/,''))+'</h2>');
    } else out.push('<p>'+inline(text)+'</p>');
  }
  flushTable();
  return out.join('\n');
}
function createBook(chapters, template) {
  const orderedList = ordered(chapters);
  const byId = new Map(chapters.map(c=>[c.id,c]));
  const visible = new Set(['home']);
  for (const c of orderedList.filter(c=>c.publish && c.body.trim())) {
    for (let item=c; item; item=byId.get(item.parent)) visible.add(item.id);
  }
  const list = orderedList.filter(c => visible.has(c.id));
  const children = parent => list.filter(c => c.parent===parent);
  const number = new Map(list.map((c,i)=>[c.id,String(i+1).padStart(2,'0')]));
  if (list.length===1 && !(list[0].publish && list[0].body.trim())) throw new Error('请至少收录一篇有正文的章节。');
  function anchor(c,cls='') {
    return '<a'+(cls?' class="'+cls+'"':'')+' href="#'+c.id+'">'+esc(c.title)+'<small>'+number.get(c.id)+'</small></a>';
  }
  function tree(parent) {
    return children(parent).map(c=>{
      if (!children(c.id).length) return '<div class="leaf">'+anchor(c)+'</div>';
      return '<div class="row"><button class="toggle" aria-label="展开或收起 '+esc(c.title)+'" aria-controls="tree-'+c.id+'" aria-expanded="true">⌄</button>'+anchor(c)+'</div><div class="sub" id="tree-'+c.id+'">'+tree(c.id)+'</div>';
    }).join('\n');
  }
  const pages = list.map(c=>{
    if (!c.title.trim() || /(?:…|\.{3})\s*$/.test(c.title)) throw new Error('请先补全章节标题「'+(c.title||'空标题')+'」。');
    const text = c.title+'\n'+(c.publish?c.body:'');
    const word = /截图|导入|占位符|正文待补|待完善|待补充/.exec(text);
    if (word) throw new Error('「'+c.title+'」里含有「'+word[0]+'」。请修改读者可见的文字，或先取消收录此章。');
    const crumbs = [];
    for (let p=byId.get(c.parent); p; p=byId.get(p.parent)) crumbs.unshift('<a href="#'+p.id+'">'+esc(p.id==='home'?'首页':p.title)+'</a>');
    if (c.id!=='home' && !crumbs.some(a=>a.includes('href="#home"'))) crumbs.unshift('<a href="#home">首页</a>');
    const nav=crumbs.length?'<nav class="crumb" aria-label="返回上级">'+crumbs.join(' › ')+'</nav>':'';
    const sub=children(c.id);
    // Top-level modules are also reachable from the opening page.
    if(c.id==='home') sub.push(...children(null).filter(row=>row.id!=='home'));
    return '<article id="'+c.id+'" hidden>'+nav+'<h1 tabindex="-1">'+esc(c.title)+'</h1>'+(sub.length?'<div class="cards">'+sub.map(d=>anchor(d,'card')).join('')+'</div>':'')+(c.publish?formatBody(c):'')+'</article>';
  }).join('\n');
  return template.replace('%%PAGES%%',()=>pages).replace('%%NAV%%',()=>'<nav aria-label="知识库目录">'+tree(null)+'</nav>');
}

function parseManuscript(s){
  const levels='篇章节目', parents=[], pages=[], seen=new Set();
  let p;
  for(const line of s.replace(/\r/g,'').split('\n')){
    const h=/^【(篇|章|节|目|层[1-9]\d*)】(.*?)(?:\s*<!-- id:([a-z0-9-]+) -->)?\s*$/.exec(line);
    if(h){
      const depth=h[1].startsWith('层')?Number(h[1].slice(1))-1:levels.indexOf(h[1]), id=h[3]||(pages.length?'entry-'+(pages.length+1):'home');
      if(!h[2].trim()||seen.has(id)||depth>parents.length||(depth&&!parents[depth-1]))throw Error('请检查书稿标题：'+h[2]);
      seen.add(id);p={id,title:h[2].trim(),parent:depth?parents[depth-1]:null,body:'',images:{},publish:true};
      parents[depth]=id;parents.length=depth+1;pages.push(p);
    }else if(p){
      const m=/^!\[(.*?)\]\((images\/[\w.-]+\.(?:webp|png|jpe?g|gif)|data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/=]+)\)\s*$/i.exec(line.trim());
      if(m){const id='pic-'+Object.keys(p.images).length;p.images[id]=m[2];p.body+='!['+m[1]+']('+id+')\n';}
      else p.body+=(/^\\+【(?:篇|章|节|目|层\d+)】/.test(line)?line.slice(1):line)+'\n';
    }
  }
  if(pages[0]?.id!=='home')throw Error('书稿缺少首页。');
  return pages;
}
async function loadManuscript(){
  const r=await fetch('./书稿.md',{cache:'no-cache'});
  if(!r.ok)throw Error('无法读取书稿。');
  const data=parseManuscript(await r.text());
  const fragment=document.createElement('template');
  fragment.innerHTML=createBook(data,'<div class="new-tree">%%NAV%%</div><div class="new-pages">%%PAGES%%</div>');
  document.querySelector('#sidebar nav').replaceWith(fragment.content.querySelector('nav'));
  document.querySelector('#scroll').replaceChildren(...fragment.content.querySelector('.new-pages').children);
}

async function startReader(){
if (location.protocol !== 'file:') await loadManuscript();
// 每篇原文对应一个 article。目录和页码均引用它的固定 id。
const get = id => document.getElementById(id);
const articles = [...document.querySelectorAll('#scroll article')];
const pages = new Map(articles.map((page, index) => [page.id, index]));
const narrow = matchMedia('(max-width:740px)');
const reduced = matchMedia('(prefers-reduced-motion:reduce)');
const links = [...document.querySelectorAll('#sidebar nav a')];
let current = -1;
let coverDelay;
let showIndexOnEntry = false;
let turnAnimation;
const pageNumber = i => String(i + 1).padStart(2, '0');

function setIndex(visible, focus = false) {
  get('sidebar').hidden = !visible;
  for (const button of [get('topIndex'), get('mobileIndex')]) {
    button.setAttribute('aria-expanded', String(visible));
    button.setAttribute('aria-controls', 'sidebar');
  }
  if (visible && focus) get('hideIndex').focus();
}
function browseIndex() {
  if (current === -1) {
    showIndexOnEntry = true;
    clearTimeout(coverDelay);
    location.hash = 'home';
  } else setIndex(true, true);
}
get('topIndex').onclick = browseIndex;
document.querySelectorAll('[data-index]').forEach(button => button.onclick = browseIndex);
get('hideIndex').onclick = () => {
  setIndex(false);
  get('topIndex').focus();
};
for (const button of document.querySelectorAll('.toggle')) {
  button.onclick = () => {
    const branch = get(button.getAttribute('aria-controls'));
    branch.hidden = !branch.hidden;
    button.setAttribute('aria-expanded', String(!branch.hidden));
  };
}
links.forEach(link => link.addEventListener('click', () => {
  if (narrow.matches) {
    setIndex(false);
    if (link.hash === location.hash && current >= 0) articles[current].querySelector('h1').focus();
  }
}));
function updateIndex(page) {
  for (const link of links) {
    if (link.hash !== '#' + page.id) {
      link.removeAttribute('aria-current');
      continue;
    }
    link.setAttribute('aria-current', 'page');
    for (let branch = link.closest('.sub'); branch; branch = branch.parentElement.closest('.sub')) {
      branch.hidden = false;
      branch.previousElementSibling.querySelector('button').setAttribute('aria-expanded', 'true');
    }
  }
}
function flip(forward) {
  if (reduced.matches || !Element.prototype.animate) return;
  const paper = get('paper');
  const leaf = document.createElement('div');
  leaf.className = 'leafFx';
  leaf.setAttribute('aria-hidden','true');
  const snapshot = get('scroll').cloneNode(false);
  snapshot.append(articles[current].cloneNode(true));
  // The outgoing paper is a visual copy only. Avoid duplicate IDs and tab stops.
  snapshot.removeAttribute('id');
  snapshot.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
  snapshot.querySelectorAll('a,button,[tabindex]').forEach(el => el.tabIndex = -1);
  leaf.inert = true;
  const original = get('scroll');
  Object.assign(snapshot.style,{position:'absolute',left:original.offsetLeft+'px',top:original.offsetTop+'px',width:original.clientWidth+'px',height:original.clientHeight+'px',overflow:'hidden'});
  leaf.append(snapshot);
  paper.append(leaf);
  snapshot.scrollTop = original.scrollTop;
  leaf.style.transformOrigin = forward ? 'left center' : 'right center';
  const animation = leaf.animate([
    {transform:'rotateY(0deg)', opacity:1},
    {transform:'rotateY('+(forward ? -34 : 34)+'deg)',opacity:.97,offset:.55},
    {transform:'rotateY('+(forward ? -91 : 91)+'deg)',opacity:.22}
  ], {duration:460,easing:'cubic-bezier(.32,.04,.25,1)'});
  turnAnimation = animation;
  animation.onfinish = animation.oncancel = () => {
    leaf.remove();
    if (turnAnimation === animation) turnAnimation = undefined;
  };
}
function render() {
  clearTimeout(coverDelay);
  const id = location.hash.slice(1);
  const target = pages.has(id) ? pages.get(id) : -1;
  const opening = current < 0;
  if (turnAnimation) turnAnimation.cancel();
  if (target >= 0 && !opening && target !== current) flip(target > current);
  get('exhibit').hidden = target >= 0;
  get('reader').hidden = target < 0;
  get('closeBook').hidden = target < 0;
  get('volume').classList.remove('is-opening');
  articles.forEach((page,i) => {page.hidden = i !== target;});
  current = target;
  if (current < 0) {
    setIndex(false);
    document.title = 'Annabella 的财务BP知识库 3.0';
    if (id === 'cover') get('volume').focus({preventScroll:true});
    return;
  }
  const page = articles[current];
  if (opening) setIndex(showIndexOnEntry || !narrow.matches);
  updateIndex(page);
  get('folio').textContent = pageNumber(current)+' / '+articles.length;
  get('prev').disabled = current === 0;
  get('next').disabled = current === articles.length - 1;
  get('scroll').scrollTop = 0;
  window.scrollTo(0,0);
  document.title = page.querySelector('h1').textContent + ' · Annabella';
  if (showIndexOnEntry) get('hideIndex').focus();
  else page.querySelector('h1').focus({preventScroll:true});
  showIndexOnEntry = false;
}
function turn(delta) {
  const page = articles[current + delta];
  if (current >= 0 && page) location.hash = page.id;
}
get('prev').onclick = () => turn(-1);
get('next').onclick = () => turn(1);
document.addEventListener('keydown', event => {
  if (current < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Escape' && !get('sidebar').hidden) {
    setIndex(false); get('topIndex').focus(); return;
  }
  if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  turn(event.key === 'ArrowLeft' ? -1 : 1);
});
document.querySelectorAll('[data-open]').forEach(button => button.onclick = () => {
  clearTimeout(coverDelay);
  get('volume').classList.add('is-opening');
  coverDelay = setTimeout(() => {location.hash = 'home';},reduced.matches ? 0 : 540);
});
// 水平轻扫翻页。纵向滚动、文本选择和多指缩放沿用浏览器行为。
const readingArea = get('scroll');
let swipeStart;
readingArea.addEventListener('touchstart', event => {
  swipeStart = event.touches.length === 1 && !event.target.closest('a,button')
    ? {x:event.touches[0].clientX, y:event.touches[0].clientY} : null;
}, {passive:true});
readingArea.addEventListener('touchcancel', () => {swipeStart = null;});
readingArea.addEventListener('touchend', event => {
  if (!swipeStart) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - swipeStart.x;
  const dy = touch.clientY - swipeStart.y;
  swipeStart = null;
  if (!event.touches.length && Math.abs(dx) >= 65 && Math.abs(dx) > Math.abs(dy)*2 && !window.getSelection().toString()) {
    turn(dx < 0 ? 1 : -1);
  }
}, {passive:true});
const stage = get('stage');
stage.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || reduced.matches) return;
  const box = stage.getBoundingClientRect();
  get('volume').style.setProperty('--angleY',(-19 + 15*((event.clientX-box.left)/box.width-.5))+'deg');
  get('volume').style.setProperty('--angleX',(9 - 10*((event.clientY-box.top)/box.height-.5))+'deg');
});
stage.addEventListener('pointerleave', () => {
  get('volume').style.removeProperty('--angleY');
  get('volume').style.removeProperty('--angleX');
});
narrow.addEventListener('change',() => setIndex(current >= 0 && !narrow.matches));
window.addEventListener('hashchange', render);
render();

}
startReader().catch(error=>{const p=document.createElement('p');p.setAttribute('role','alert');p.textContent='本书暂时无法打开。'+error.message;document.querySelector('.actions').replaceChildren(p);});

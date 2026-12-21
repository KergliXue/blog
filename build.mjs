import fs from 'node:fs'
import MarkdownIt from 'markdown-it'
const read=file=>fs.readFileSync(file,'utf8')
const about=read('content/about.md').replaceAll('\r','').trim()
const [,heading,intro]=about.match(/^# +([^\n]+)\n?([\s\S]*)$/)||[null,'~/blog',about]
const files={'about.md':heading+'\n\n'+intro.trim()}
const aboutMd=new MarkdownIt({html:false})
const normalizeAbout=aboutMd.normalizeLink
aboutMd.normalizeLink=href=>normalizeAbout(/^(?:[a-z]+:|#|\/)/i.test(href)?href:'content/'+href)
const html={'about.md':aboutMd.render(intro.trim())}
const recent=[]
for(const folder of fs.readdirSync('content',{withFileTypes:true})){
 const group=folder.name
 if(!folder.isDirectory()||/^[._]/.test(group)||group==='about.md')continue
 const root='content/'+group
 const md=new MarkdownIt({html:false})
 const base=new URL('content/'+encodeURIComponent(group)+'/', 'https://local.invalid/')
 const basePath=base.pathname
 const normalize=md.normalizeLink
 md.normalizeLink=href=>{
  if(!href||/^(?:[a-z]+:|#|\/)/i.test(href))return normalize(href)
  const url=new URL(href,base)
  if(!url.pathname.startsWith(base.pathname))throw Error('请将资源放在 '+root+' 内：'+href)
  return url.pathname.slice(1)+url.search+url.hash
 }
 const entries=[]
 for(const f of fs.readdirSync(root,{withFileTypes:true})){
  if(f.name.startsWith('.')||f.name.startsWith('_'))continue
  const nested=f.isDirectory()
  const src=root+'/'+f.name+(nested?'/index.md':'')
  if(nested?!fs.existsSync(src):!f.isFile()||!f.name.endsWith('.md'))continue
  const key=f.name+(nested?'.md':'')
  const raw=read(src).replaceAll('\r','').trim()
  const [,title,body]=raw.match(/^# +([^\n]+)\n?([\s\S]*)$/)||[null,key.slice(0,-3),raw]
  if(nested)base.pathname=basePath+encodeURIComponent(f.name)+'/'
  if(Object.hasOwn(html,group+'/'+key))throw Error('重复文章 '+key)
  html[group+'/'+key]=md.render(body.trim())
  base.pathname=basePath
  entries.push({key,text:title+'\n\n'+body.trim(),time:fs.statSync(src).mtimeMs})
 }
 for(const {key,time} of entries)recent.push({path:group+'/'+key,time})
 if(entries.length)files[group]=Object.fromEntries(entries.sort((a,b)=>b.time-a.time).map(e=>[e.key,e.text]))
}
const latestPaths=recent.sort((a,b)=>b.time-a.time).slice(0,5).map(item=>item.path)
const json=JSON.stringify({files,html,latestPaths}).replaceAll('<','\\u003c')
fs.writeFileSync('index.html',read('template.html').replace('/*CONTENT*/',()=>json))
console.log('已生成 index.html，共 '+recent.length+' 篇')

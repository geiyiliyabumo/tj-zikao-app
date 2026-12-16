import * as m from './schema.js'
import * as db from './db.js'
import {createInitialState,getSeedPack} from './seed-pack.js'
import {buildAiHandoffSummary} from './ai-export.js'

const $=q=>document.querySelector(q)
const main=$('main'), notice=$('#notice'), error=$('#error')
const tabs=[...document.querySelectorAll('nav button')]
const today=()=>m.toLocalDateStr()
const weekday=()=>new Date().getDay()
const days=[...'日一二三四五六']
const statuses={todo:'未开始',learning:'学习中',pending_verify:'待验收',mastered:'已掌握'}
const lines=v=>v.split(/[，,、\n]/).map(x=>x.trim()).filter(Boolean)
let state,tab=0,selected,detail,persistent=false,busy=false,empty=false
const goal=()=>state.goals.find(g=>g.id===selected)
const progress=n=>state.progressByNodeId[n.id]

function el(tag,...children) {
  const x=document.createElement(tag)
  x.append(...children)
  return x
}
function styled(cls,...items) {
  const x=el('div',...items)
  x.className=cls
  return x
}
const row=(...items)=>styled('row',...items)
const card=(title,...items)=>el('section',el('h2',title),...items)
const fold=(title,...items)=>el('details',el('summary',title),...items)
function button(label,action,cls='') {
  const b=el('button',label)
  b.className=cls
  b.onclick=async()=>{
    if (busy) return
    try { await action() } catch(e) { alert(e.message) }
  }
  return b
}
const primary=(label,action)=>button(label,action,'primary')
function field(type='text',value='') {
  const x=el(type==='area'?'textarea':'input')
  if (type!=='area') x.type=type
  x.value=value
  return x
}
function number(x) {
  if (!x.value.trim()) throw new Error('请填完整数值')
  return Number(x.value)
}
function select(options,value) {
  const x=el('select')
  for (const [key,label] of options) x.add(new Option(label,key))
  if (options.length) x.value=value ?? options[0][0]
  return x
}
function emergency(e,draft) {
  error.hidden=false
  error.replaceChildren('保存失败，请立即复制下方 JSON 备份',el('p',e.message),
    field('area',JSON.stringify(m.createBackupEnvelope(draft))))
  error.scrollIntoView()
}
async function commit(change,after,restore=false,backup=false,inline=false) {
  if (busy) return
  const draft=structuredClone(state)
  const msg=change(draft)
  if (!backup) draft.meta.lastModifiedAt=new Date().toISOString()
  const check=m.validateBackupEnvelope(m.createBackupEnvelope(draft))
  if (!check.ok) throw new Error(check.error)
  busy=true
  main.inert=true
  try { await db.save(draft,restore) }
  catch(e) { emergency(e,draft); return }
  finally { busy=false; main.inert=false }
  state=draft
  empty=false
  error.hidden=true
  after?.()
  if (inline) return true
  render(msg || '已保存')
}
function go(i,key) {
  if (busy) return
  tab=i
  detail=key
  render()
}
function render(message='') {
  notice.textContent=message
  tabs.forEach((b,i)=>b.setAttribute('aria-current',String(i===tab)))
  main.replaceChildren()
  if (detail) showNode(m.allNodes(state).find(n=>n.id===detail))
  else [showToday,showRoute,showData][tab]()
  window.scrollTo(0,0)
}
function nodeButton(n) {
  const p=progress(n)
  const b=button(n.title,()=>{
    selected=state.goals.find(g=>m.nodes(g).includes(n)).id
    go(1,n.id)
  },'node')
  b.append(el('small',p.needsReverify?'标准已变 · 复验':statuses[p.status]))
  return b
}
function showToday() {
  const d=weekday(),date=today(),id=state.week[d]
  const g=state.goals.find(x=>x.id===id)
  const schedule=days.map((_,i)=>select(state.goals.map(x=>[x.id,x.title]),state.week[i]))
  const budget=field('number',state.budget)
  const plan=fold('切换周课表',...[1,2,3,4,5,6,0].map(i=>el('label','周'+days[i],schedule[i])),
    el('label','每天预算（分钟）',budget),primary('保存周课表',()=>commit(s=>{
      s.week=schedule.map(x=>x.value)
      s.budget=number(budget)
    })))
  const guidance={
    'goal-writing':'轻复盘 · 清理到期错字，纸笔自由写一段',
    'goal-15042':d===4?'纸笔复验 · 重写周一忘字与采分点':'纸笔手写 · 10 个考字与 1 条简答',
    'goal-math-0':'手算 6–8 题 · 乘回或代入验算',
    'goal-eng-0':'跟读与拼写 · 第 4 周周六对比抽测 13807 与 15041'
  }
  main.append(styled('hero',el('small',date+'  /  周'+days[d]+'  ·  '+state.budget+' 分钟'),
    el('h1',g.title),guidance[id] || '专注一个节点，纸笔脱稿复验'),plan)
  if (empty) main.append(button('本机暂无记录 · 从备份恢复',()=>go(2),'warn'))
  if (m.needsBackupReminder(state,date)) main.append(button('进度有更新 · 请立即备份到手机',()=>go(2),'warn'))
  const due=m.due(state,date)
  if (due.length) main.append(card('到期复验 · '+due.length,...due.map(nodeButton)))
  const next=m.nodes(g).find(n=>progress(n).needsReverify ||
    (progress(n).status!=='mastered' && (!progress(n).nextReviewDate || progress(n).nextReviewDate<=date)))
  main.append(card('今日主攻',next?nodeButton(next):button('查看路线与阶段',()=>{selected=id;go(1)})))
  const minutes=field('number',state.budget)
  const log=maintain=>commit(s=>{
    if (today()!==date) throw new Error('日期已变，请点今日刷新课表')
    const time=maintain?5:number(minutes)
    if (!(time>0)) throw new Error('请输入实际分钟数')
    s.dailyLogs.push({id:m.uid(),date:today(),minutes:time,goalId:id,tags:[maintain?'maintain':'normal'],note:''})
    return '已记录 '+time+' 分钟'
  })
  const total=state.dailyLogs.filter(x=>x.date===date).reduce((n,x)=>n+x.minutes,0)
  main.append(card('今日已学 '+total+' 分钟',el('label','本次实际分钟',minutes),
    row(primary('正常计划日',()=>log(false)),button('5 分钟维持日',()=>log(true)))))
  blind()
}
function blind() {
  const g=state.goals.find(x=>x.id==='goal-writing')
  if (!g) return
  const pool=m.nodes(g).flatMap(n=>(n.handwritingItems || []).map(w=>({...w,nodeId:n.id})))
  const block=card('纸笔盲写','先在纸上补全，再核对字形。')
  const sample=[]
  while (sample.length<4 && pool.length) sample.push(...pool.splice(Math.floor(Math.random()*pool.length),1))
  for (const w of sample) {
    const line=styled('cue',w.cue)
    const mark=async ok=>{
      const saved=await commit(s=>{
        if (!ok) m.miss(s,g.id,w.nodeId,'手写',w.cue,w.word,today())
        else {
          const known=s.mistakeCards.find(c=>c.tag==='手写' && c.prompt===w.cue && c.nodeId===w.nodeId)
          if (!known) m.miss(s,g.id,w.nodeId,'手写',w.cue,w.word,today())
          const card=known || s.mistakeCards.at(-1)
          card.mastered=true
        }
        return ok?'已核对':'已加入手写台账'
      },null,false,false,true)
      if (saved) line.replaceChildren(w.cue+' · '+w.word+(ok?' ✓':' · 已加入手写台账'))
    }
    const reveal=button('揭晓字形',()=>{
      reveal.replaceWith(row(el('strong',w.word),button('会写',()=>mark(true)),button('忘了',()=>mark(false))))
    })
    line.append(reveal)
    block.append(line)
  }
  if (sample.length) {
    block.append(button('再抽一组',()=>{block.remove();blind()}))
    main.append(block)
  }
}

function exams() {
  const box=fold('2027.10 考期排课 · 510201')
  box.open=examOpen
  box.ontoggle=()=>{examOpen=box.open}
  const labels={planned:'拟报',registered:'已报',passed:'通过',failed:'未过',deferred:'延期'}
  const slot=c=>c.examSlot?.slice(5).replace('_AM',' 上午').replace('_PM',' 下午') ||
    (c.assessmentType==='practical'?'实践另排':'仅 4 月')
  for (const e of state.entries.filter(x=>x.targetTerm==='2027-10')) {
    const c=m.course(state,e.goalId)
    const status=select(Object.entries(labels),e.state)
    box.append(el('p',c.courseCode+' '+c.title+' · '+slot(c)),row(status,
      button('更新',()=>apply({...e,state:status.value})),
      button('移除',()=>commit(s=>{s.entries=s.entries.filter(x=>x.id!==e.id)}))))
  }
  function apply(e) {
    const check=m.checkExamSlotConflict(state,e)
    if (check.conflict) throw new Error(check.message)
    return commit(s=>{
      const old=s.entries.find(x=>x.id===e.id)
      if (old) Object.assign(old,e)
      else s.entries.push(e)
      return check.message || '排课已保存'
    })
  }
  const pick=select(state.catalog510201.map(c=>[c.id,c.courseCode+' '+c.title+' · '+slot(c)]))
  const hint=el('p')
  const candidate=()=>({goalId:pick.value,targetTerm:'2027-10',state:'planned',
    examSlot:m.course(state,pick.value).examSlot})
  pick.onchange=()=>{
    const e=candidate()
    const c=m.course(state,e.goalId)
    hint.textContent=!e.examSlot ? slot(c) : m.checkExamSlotConflict(state,e).message || slot(c)
  }
  pick.onchange()
  box.append(el('label','选择拟报科目',pick),hint,primary('加入拟报',()=>{
    const e=candidate()
    if (state.entries.some(x=>x.goalId===e.goalId && x.targetTerm===e.targetTerm)) throw new Error('该科已在排课中')
    if (!e.examSlot && m.course(state,e.goalId).assessmentType==='written') throw new Error('10 月不开考')
    return apply({...e,id:m.uid()})
  }))
  return box
}
let examOpen=false
function showRoute() {
  const newGoalTitle=field('text')
  const newStageTitle=field('text')
  main.append(el('h1','学习路线'),styled('chips',...state.goals.map(g=>
    button(g.title,()=>{selected=g.id;render()},g.id===selected?'primary':''))),
    fold('＋ 新建学习目标',el('label','目标名称',newGoalTitle),primary('添加目标',()=>{
      let key
      return commit(s=>{key=m.addCustomGoal(s,newGoalTitle.value.trim()).id},()=>{selected=key})
    })),exams())
  for (const t of goal().stages) {
    const title=field(),criteria=field('area'),hint=field()
    main.append(card(t.title,...t.nodes.map(nodeButton),
      fold('＋ 新增节点',el('label','节点名',title),el('label','验收标准（每行一条）',criteria),
        el('label','搜索词',hint),primary('添加节点',()=>commit(s=>{
          m.addCustomNode(s,t.id,title.value,lines(criteria.value),lines(hint.value))
        })))))
  }
  main.append(fold('＋ 新增阶段',el('label','阶段名称',newStageTitle),primary('添加阶段',()=>
    commit(s=>{m.addCustomStage(s,selected,newStageTitle.value.trim())}))))
}

async function copy(value,onSuccess,label='') {
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    const area=field('area',value)
    const box=card('请长按全选并复制',area,button('已复制',()=>{
      box.remove()
      return onSuccess?.()
    }))
    main.prepend(box)
    area.focus()
    area.select()
    box.scrollIntoView()
    return
  }
  notice.textContent=label?'已复制：'+label:'已复制'
  return onSuccess?.()
}
function showNode(n) {
  const p=progress(n)
  const note=field('area',p.userNote),url=field('url')
  const saveNotes=remove=>commit(s=>{
    const x=s.progressByNodeId[n.id]
    x.userNote=note.value
    if (remove!==undefined) x.userLinks.splice(remove,1)
    else if (url.value) {
      if (!m.validLink(url.value)) throw new Error('仅支持 HTTP 或 HTTPS 链接')
      x.userLinks.push(url.value)
    }
    if (x.status==='todo') x.status='learning'
  })
  main.append(button('‹ 返回路线',()=>go(1)),el('h1',n.title),
    el('p',statuses[p.status]+(p.needsReverify?' · 标准已变，需复验':'')+
      (p.nextReviewDate?' · 复习 '+p.nextReviewDate:'')),
    card('掌握标准 · 勾选仅自检',...n.masteryCriteria.map(c=>el('label',field('checkbox'),c))),
    fold('搜索词、收藏与个人笔记',...n.searchHints.map(h=>{
      const {source,query}=m.parseSearchHint(h)
      const label=(source?'['+source+'] ':'')+query
      return button('复制 · '+label,()=>copy(query,null,query))
    }),
      ...p.userLinks.map((href,i)=>{
        const link=el('a',href)
        link.href=href
        link.target='_blank'
        link.rel='noopener noreferrer'
        return row(link,button('删除',()=>saveNotes(i)))
      }),el('label','新增收藏网址',url),el('label','笔记',note),primary('保存并开始学习',()=>saveNotes())))
  const paper=card('离线纸笔自测')
  for (const q of n.quizzes || []) paper.append(el('p',q.prompt))
  if (n.quizzes?.length) {
    const reveal=button('我已在纸上写完，揭晓答案',()=>{
      reveal.replaceWith(...n.quizzes.map((q,i)=>styled('answer',
        el('strong',(i+1)+' · '+q.referenceAnswer),el('p','采分点：'+q.keyPoints.join('、')))))
    })
    paper.append(reveal)
  } else paper.append(el('p','按标准默写，或使用 AI 换题。'))
  paper.append(primary('复制 AI 验收提示词',()=>copy(n.aiVerifyPrompt ||
    '请出新题，等我作答后按以下标准验收：'+n.masteryCriteria.join('、'))))
  const mode=select([['node_quiz','节点验收'],['full_mock','整卷模考']])
  const closed=field('checkbox'),source=field('text','纸笔自测')
  const score=field('number'),max=field('number',10),minutes=field('number')
  const content=field('area'),writing=field('area')
  main.append(paper,card('登记闭卷验收',mode,el('label','题源或卷名',source),
    el('label',closed,'我已脱稿闭卷作答'),
    row(el('label','得分',score),el('label','满分',max),el('label','分钟',minutes)),
    el('label','内容漏点（每行一项）',content),el('label','手写忘字',writing),
    primary('提交验收',()=>commit(s=>{
      s.progressByNodeId[n.id].userNote=note.value
      return m.recordVerification(s,{
        goalId:selected,nodeId:n.id,mode:mode.value,sourceRef:source.value,closedBook:closed.checked,
        score:number(score),maxScore:number(max),durationMin:number(minutes),
        contentMissed:lines(content.value),handwritingMissed:lines(writing.value)
      })
    }))))
}
function importer(restore) {
  const file=field('file'),area=field('area'),result=el('div')
  file.accept='.json,application/json'
  area.placeholder='粘贴 JSON 或在上方选文件'
  area.oninput=()=>result.replaceChildren()
  file.onchange=async()=>{
    result.replaceChildren()
    if (!file.files?.length) return
    area.value=''
    try { area.value=await file.files[0].text() }
    catch { result.textContent='读取失败，请重新选择' }
  }
  const preview=button('先校验预览',()=>{
    result.replaceChildren()
    if (!area.value.trim()) { result.textContent='请先选择文件或粘贴 JSON'; return }
    let raw
    try { raw=JSON.parse(area.value) }
    catch { result.textContent='JSON 格式损坏或未复制完整，原记录不受影响'; return }
    if (restore) {
      const check=m.validateBackupEnvelope(raw)
      if (!check.ok) { result.textContent=check.error; return }
      const a=check.summary
      result.append(el('p',new Date(a.exportedAt).toLocaleString()+' · '+a.goalsCount+
        ' 目标 · '+a.nodesCount+' 节点 · '+a.logsCount+' 打卡 · '+a.attemptsCount+' 验收'),
        primary('确认替换本机数据',()=>commit(s=>{
          for (const k of Object.keys(s)) delete s[k]
          Object.assign(s,raw.state)
          return '恢复完成，已暂存原库快照'
        },()=>{selected=state.week[weekday()]},true)))
    } else {
      let stats
      try { stats=m.mergeStudyPack(structuredClone(state),raw) }
      catch(e) { result.textContent=e.message; return }
      const {added,updated}=stats
      result.append(el('p','新增 '+added+' 节点 · 更新 '+updated+' 节点'))
      if (state.packs.some(p=>p.packId===raw.packId && p.packVersion===raw.packVersion)) {
        result.append('同版同内容，零变化')
      } else result.append(primary('确认合并',()=>commit(s=>{m.mergeStudyPack(s,raw)})))
    }
  })
  return card(restore?'全量备份恢复':'导入课程包',file,area,preview,result)
}
function showData() {
  const summary=buildAiHandoffSummary(state,today())
  const json=()=>JSON.stringify(m.createBackupEnvelope(state))
  const mark=()=>commit(s=>{s.meta.lastBackupAt=new Date().toISOString()
    return '已记录备份时间，请确认外部副本可用'
  },null,false,true)
  main.append(el('h1','数据与 AI'),el('small',persistent?'已获持久存储权限':'浏览器可能清理本机数据，请保留外部备份'),
    card('AI 接手辅导摘要',el('pre',summary),primary('复制摘要',()=>copy(summary))),
    card('全量 JSON 备份','仅在本机保存。下载后请核对文件。',row(primary('下载备份',()=>{
      const a=el('a')
      const blobUrl=URL.createObjectURL(new Blob([json()],{type:'application/json'}))
      a.href=blobUrl
      a.download='津考伴-'+today()+'.json'
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(()=>URL.revokeObjectURL(blobUrl),30000)
      return mark()
    }),button('复制备份 JSON',()=>copy(json(),mark)))),importer(true),importer(false))
  const ledger=card('待巩固 · 内容与手写')
  for (const c of state.mistakeCards.filter(x=>!x.mastered)) {
    ledger.append(el('p',c.tag+' · '+c.nextReviewDate+' · '+c.prompt+' '+c.answer),
      button('已巩固',()=>commit(s=>{s.mistakeCards.find(x=>x.id===c.id).mastered=true})))
  }
  main.append(ledger)
}
async function offline() {
  const status=$('#offline'),update=$('#update')
  try {
    const sw=navigator.serviceWorker
    const reg=await sw.register('./sw.js')
    const offer=worker=>{
      update.hidden=false
      update.onclick=()=>{
        sw.addEventListener('controllerchange',()=>location.reload(),{once:true})
        worker.postMessage('activate')
      }
    }
    if (reg.waiting) offer(reg.waiting)
    const watch=()=>{
      const w=reg.installing
      if (w) w.onstatechange=()=>{
        if (w.state==='installed' && sw.controller) offer(w)
        if (w.state==='redundant' && !reg.active) status.textContent='缓存未完成，请联网刷新'
      }
    }
    reg.onupdatefound=watch
    watch()
    await sw.ready
    status.textContent='● 离线就绪'
  } catch { status.textContent='离线未就绪，请检查 HTTPS' }
}
offline()
try {
  state=await db.load()
  empty=state===undefined
  if (empty) state=createInitialState()
  else {
    const seedPack=getSeedPack()
    const installed=state.packs?.find(p=>p.packId===seedPack.packId)
    if (installed && installed.packVersion!==seedPack.packVersion) {
      try {
        const draft=structuredClone(state)
        m.mergeStudyPack(draft,seedPack)
        await db.save(draft,false)
        state=draft
      } catch {}
    }
  }
  const check=m.validateBackupEnvelope(m.createBackupEnvelope(state))
  if (!check.ok) throw new Error(check.error)
  selected=state.week[weekday()]
  tabs.forEach((b,i)=>{b.onclick=()=>go(i)})
  render()
  persistent=await db.persist()
} catch(e) {
  main.textContent='无法读取本机数据，请检查浏览器存储设置并重试。'
  emergency(e,state || createInitialState())
}

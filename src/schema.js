export const SCHEMA_VERSION = 1
export const APP_VERSION = '1.0.1'
export const REVIEW_INTERVALS_DAYS = [3, 14, 30]
export const uid = () => crypto.randomUUID()
export function parseSearchHint(raw) {
  const m = /^([^：:]{1,8})[：:]\s*(.+)$/.exec(String(raw ?? '').trim())
  return m ? { source: m[1].trim(), query: m[2].trim() } : { source: '', query: String(raw ?? '').trim() }
}
const pad = n => String(n).padStart(2, '0')
export const toLocalDateStr = (d = new Date()) =>
  [d.getFullYear(), pad(d.getMonth()+1), pad(d.getDate())].join('-')

function requireValid(ok, message = '数据类型或字段不合法') {
  if (!ok) throw new Error(message)
}
function day(s) {
  const d = new Date(s + 'T00:00:00Z')
  requireValid(typeof s === 'string' && Number.isFinite(+d) &&
    d.toISOString().startsWith(s+'T'), '日期无效')
  return +d
}
export const daysBetweenLocal = (a,b) => (day(b)-day(a))/86400000
export function addDaysLocal(s,n) {
  const d = new Date(day(s)+n*86400000)
  return [d.getUTCFullYear(),pad(d.getUTCMonth()+1),pad(d.getUTCDate())].join('-')
}
const str = s => typeof s === 'string'
const text = s => str(s) && !!s.trim()
const id = s => text(s) && s.trim() === s && !(s in Object.prototype)
const list = a => Array.isArray(a) && a.every(text)
const positive = x => Number.isSafeInteger(x) && x > 0
const nonnegative = x => Number.isFinite(x) && x >= 0
const bool = b => typeof b === 'boolean'
const step = x => [0,1,2,3].includes(x)
const object = x => x && typeof x === 'object' && !Array.isArray(x)
const timestamp = s => text(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s
export function validLink(s) {
  try { return text(s) && ['https:', 'http:'].includes(new URL(s).protocol) }
  catch { return false }
}
export const nodes = g => g.stages.flatMap(s => s.nodes)
export const allNodes = s => s.goals.flatMap(nodes)
export const course = (s,key) => s.catalog510201.find(g=>g.id===key) || s.goals.find(g=>g.id===key)
export const fresh = nodeId => ({
  nodeId, status:'todo', reviewStep:0, nextReviewDate:null,
  userLinks:[], userNote:'', needsReverify:false
})
export function due(s,date) {
  return allNodes(s).filter(n=>{
    const p = s.progressByNodeId[n.id]
    return p.needsReverify || (p.nextReviewDate && p.nextReviewDate <= date)
  }).sort((a,b)=>(s.progressByNodeId[a.id].nextReviewDate || '').localeCompare(
    s.progressByNodeId[b.id].nextReviewDate || ''))
}
export function needsBackupReminder(s,today) {
  const {lastBackupAt:b,lastModifiedAt:m} = s.meta
  return b ? m>b && daysBetweenLocal(toLocalDateStr(new Date(b)),today)>=7 :
    !!(s.verificationLog.length || s.dailyLogs.length)
}

export function checkExamSlotConflict(s,e) {
  const active = x => ['planned','registered'].includes(x.state) &&
    course(s,x.goalId)?.assessmentType === 'written'
  if (!active(e)) return { conflict:false, status:'excluded' }
  if (!e.examSlot) return { conflict:false, status:'unconfirmed', message:'时间槽待核' }
  const hits = s.entries.filter(x=>active(x) && (!e.id || x.id!==e.id) &&
    x.targetTerm===e.targetTerm && x.examSlot===e.examSlot)
  return hits.length ? { conflict:true, conflictingEntries:hits,
    message:'同场冲突 '+e.examSlot+' · '+[e,...hits].map(x=>course(s,x.goalId).courseCode).join(' 与 ') }
    : { conflict:false, status:'clear' }
}

export function miss(s,goalId,nodeId,tag,prompt,answer,date,attemptId=null) {
  let card = s.mistakeCards.find(c=>c.nodeId===nodeId && c.tag===tag && c.prompt===prompt)
  if (!card) {
    card = {id:uid(),goalId,nodeId,tag,prompt}
    s.mistakeCards.push(card)
  }
  Object.assign(card,{answer,attemptId,reviewStep:0,mastered:false,nextReviewDate:addDaysLocal(date,1)})
}
function checkAttempt(a) {
  day(a.date)
  requireValid(['node_quiz','full_mock'].includes(a.mode) && text(a.sourceRef) &&
    bool(a.closedBook) && list(a.contentMissed) && list(a.handwritingMissed) &&
    nonnegative(a.score) && Number.isFinite(a.maxScore) && a.maxScore>0 &&
    a.score<=a.maxScore && nonnegative(a.durationMin), '请检查题源、分数、用时与漏点')
  return a.closedBook && a.score/a.maxScore>=0.7 && !a.contentMissed.length
}
// Mutators operate on a caller-owned draft. Commit only after validation.
export function recordVerification(s,payload) {
  const a = {date:toLocalDateStr(), ...payload, id:uid()}
  const g = s.goals.find(x=>x.id===a.goalId)
  const n = g && nodes(g).find(x=>x.id===a.nodeId)
  requireValid(n && (a.passed===undefined || bool(a.passed)))
  a.criteriaVersion = n.criteriaVersion
  a.passed = checkAttempt(a) && a.passed!==false
  const history = s.verificationLog.filter(x=>x.nodeId===a.nodeId &&
    x.mode==='node_quiz' && x.criteriaVersion===a.criteriaVersion && x.closedBook && x.passed)
  s.verificationLog.push(a)
  if (a.mode==='full_mock') return '整卷成绩已记录，章节进度不变'
  if (!a.passed && !a.contentMissed.length) {
    miss(s,a.goalId,n.id,'内容',n.title+' · '+(a.closedBook?'得分未达标':'需闭卷重做'),
      n.masteryCriteria.join('、'),a.date,a.id)
  }
  for (const [tag,items] of [['内容',a.contentMissed],['手写',a.handwritingMissed]]) {
    for (const item of items) miss(s,a.goalId,n.id,tag,item,
      tag==='手写' ? item : n.masteryCriteria.join('、'),a.date,a.id)
  }
  const p = s.progressByNodeId[n.id]
  if (!a.passed || !history.some(x=>x.date<a.date)) {
    p.needsReverify=false
    Object.assign(p,{status:'pending_verify',reviewStep:0,nextReviewDate:addDaysLocal(a.date,1)})
    return a.passed ? '首次通过，请隔日换题脱稿复验解锁已掌握' : '未通过，已回退待验收，明天复验'
  }
  if (p.status!=='mastered' || !history.some(x=>x.date===a.date)) {
    p.reviewStep = Math.min(3,p.reviewStep+1)
  }
  p.status='mastered'
  p.needsReverify=false
  p.nextReviewDate=addDaysLocal(a.date,REVIEW_INTERVALS_DAYS[p.reviewStep-1])
  return '隔日复验通过，已掌握，下次复习 '+p.nextReviewDate
}

export function addCustomGoal(s,title) {
  requireValid(text(title),'请填写目标')
  const g={id:uid(),packId:'local',title,category:'custom',archived:false,stages:[]}
  s.goals.push(g)
  return g
}
export function addCustomStage(s,goalId,title) {
  requireValid(text(title),'请填写阶段')
  const g=s.goals.find(x=>x.id===goalId)
  const stage={id:uid(),title,order:g.stages.length+1,nodes:[]}
  g.stages.push(stage)
  return stage
}
export function addCustomNode(s,stageId,title,masteryCriteria,searchHints=[]) {
  requireValid(text(title) && list(masteryCriteria) && masteryCriteria.length && list(searchHints),'请填写节点与标准')
  const stage=s.goals.flatMap(g=>g.stages).find(x=>x.id===stageId)
  const n={id:uid(),title,masteryCriteria,criteriaVersion:1,searchHints,
    aiVerifyPrompt:'请围绕'+title+'出新题，先不公布答案，按以下标准逐项评分：'+masteryCriteria.join('、')}
  stage.nodes.push(n)
  s.progressByNodeId[n.id]=fresh(n.id)
  return n
}

function keys(x,allowed) {
  requireValid(object(x) && Object.keys(x).every(k=>allowed.split(' ').includes(k)),
    '含个人进度或未知字段')
}
function unique(rows,seen=new Set()) {
  requireValid(Array.isArray(rows))
  for (const x of rows) {
    requireValid(id(x.id) && !seen.has(x.id),'标识重复或无效')
    seen.add(x.id)
  }
  return seen
}
function content(goals) {
  const seen=unique(goals)
  for (const g of goals) {
    keys(g,'id title packId category programId courseCode assessmentType relatedGoalId credits archived stages')
    requireValid(text(g.title) && ['exam','foundation','skill','custom'].includes(g.category) &&
      [g.packId,g.programId,g.courseCode,g.relatedGoalId].every(x=>x===undefined || id(x)) &&
      [undefined,'written','practical'].includes(g.assessmentType) &&
      (g.credits===undefined || nonnegative(g.credits)) && (g.archived===undefined || bool(g.archived)))
    unique(g.stages,seen)
    for (const t of g.stages) {
      keys(t,'id title order nodes')
      requireValid(text(t.title) && Number.isSafeInteger(t.order))
      unique(t.nodes,seen)
      for (const n of t.nodes) {
        keys(n,'id title searchHints masteryCriteria criteriaVersion prerequisites quizzes handwritingItems aiVerifyPrompt')
        requireValid(text(n.title) && list(n.searchHints) && list(n.masteryCriteria) &&
          n.masteryCriteria.length && positive(n.criteriaVersion) &&
          (n.aiVerifyPrompt===undefined || text(n.aiVerifyPrompt)) &&
          (n.prerequisites===undefined || list(n.prerequisites)))
        const qs=n.quizzes===undefined ? [] : n.quizzes
        unique(qs.map(q=>({id:q.qid})))
        for (const q of qs) {
          keys(q,'qid prompt keyPoints referenceAnswer')
          requireValid(text(q.prompt) && list(q.keyPoints) && text(q.referenceAnswer))
        }
        if (n.handwritingItems!==undefined) {
          requireValid(Array.isArray(n.handwritingItems))
          for (const w of n.handwritingItems) {
            keys(w,'word cue')
            requireValid(text(w.word) && text(w.cue))
          }
        }
      }
    }
  }
}
function version(v) {
  requireValid(text(v) && /^(0|[1-9]\d*)(\.(0|[1-9]\d*)){2}$/.test(v) &&
    v.split('.').every(x=>Number.isSafeInteger(+x)), '版本须为三段数字')
  return v.split('.').map(Number)
}
function envelope(x,kind) {
  requireValid(x.kind===kind,'文件类型不匹配')
  requireValid(x.schemaVersion===SCHEMA_VERSION,x.schemaVersion>1?'未来版本，请升级应用':'数据版本无效')
}
export function createBackupEnvelope(state) {
  return {kind:'backup',schemaVersion:SCHEMA_VERSION,appVersion:APP_VERSION,
    exportedAt:new Date().toISOString(),state:structuredClone(state)}
}
export function validateBackupEnvelope(raw) {
  try {
    envelope(raw,'backup')
    requireValid(timestamp(raw.exportedAt) && text(raw.appVersion))
    const s=raw.state
    content(s.goals)
    const goals=unique(s.goals)
    requireValid(goals.size && object(s.progressByNodeId))
    unique(s.catalog510201)
    requireValid(s.catalog510201.length===22, '510201 目录不完整')
    for (const c of s.catalog510201) {
      requireValid(text(c.courseCode) && c.id==='goal-'+c.courseCode && text(c.title) &&
        nonnegative(c.credits) && ['written','practical'].includes(c.assessmentType) &&
        (c.examSlot===null || text(c.examSlot)))
    }
    const packs=unique(s.packs.map(p=>({id:p.packId})))
    for (const p of s.packs) {
      version(p.packVersion)
      requireValid(text(p.signature))
    }
    const owner=new Map(), graph=new Map()
    for (const g of s.goals) {
      requireValid(g.packId==='local' || packs.has(g.packId))
      if (g.relatedGoalId) requireValid(course(s,g.relatedGoalId))
      for (const n of nodes(g)) {
        owner.set(n.id,g.id)
        graph.set(n.id,n.prerequisites || [])
        const p=s.progressByNodeId[n.id]
        requireValid(p.nodeId===n.id && ['todo','learning','pending_verify','mastered'].includes(p.status) &&
          step(p.reviewStep) && bool(p.needsReverify) && str(p.userNote) &&
          list(p.userLinks) && p.userLinks.every(validLink))
        if (p.nextReviewDate!==null) day(p.nextReviewDate)
      }
    }
    requireValid(Object.keys(s.progressByNodeId).length===owner.size)
    const visiting=new Set(), done=new Set()
    function visit(k) {
      if (done.has(k)) return
      requireValid(graph.has(k) && !visiting.has(k),'先修节点缺失或成环')
      visiting.add(k)
      graph.get(k).forEach(visit)
      visiting.delete(k)
      done.add(k)
    }
    graph.forEach((_,k)=>visit(k))
    const terms=unique(s.terms)
    for (const t of s.terms) {
      requireValid(text(t.title) && list(t.examDates) && ['confirmed','estimated','pending'].includes(t.status))
      t.examDates.forEach(day)
    }
    unique(s.entries)
    for (const e of s.entries) {
      const c=course(s,e.goalId)
      requireValid((e.examSlot===null || /^\d{4}-\d{2}-\d{2}_(AM|PM)$/.test(e.examSlot)) &&
        c?.assessmentType && terms.has(e.targetTerm) &&
        ['planned','registered','passed','failed','deferred'].includes(e.state) &&
        (e.examSlot===null || text(e.examSlot)) &&
        (e.targetTerm!=='2027-10' || c.examSlot===undefined || e.examSlot===c.examSlot) &&
        !checkExamSlotConflict(s,e).conflict,'排课无效或撞场')
    }
    requireValid(list(s.week) && s.week.length===7 && s.week.every(k=>goals.has(k)) &&
      positive(s.budget) && timestamp(s.meta.lastModifiedAt) &&
      (s.meta.lastBackupAt===null || timestamp(s.meta.lastBackupAt)))
    const attempts=unique(s.verificationLog)
    for (const a of s.verificationLog) {
      const eligible=checkAttempt(a)
      requireValid(goals.has(a.goalId) && owner.get(a.nodeId)===a.goalId &&
        positive(a.criteriaVersion) && bool(a.passed) && (!a.passed || eligible))
    }
    unique(s.dailyLogs)
    unique(s.mistakeCards)
    for (const l of [...s.dailyLogs,...s.mistakeCards]) {
      requireValid(goals.has(l.goalId) && (l.nodeId===undefined || owner.get(l.nodeId)===l.goalId))
    }
    for (const l of s.dailyLogs) {
      day(l.date)
      requireValid(nonnegative(l.minutes) && list(l.tags) && str(l.note))
    }
    for (const c of s.mistakeCards) {
      day(c.nextReviewDate)
      requireValid(text(c.prompt) && str(c.answer) && ['手写','内容'].includes(c.tag) &&
        step(c.reviewStep) && bool(c.mastered) && (c.attemptId===null || attempts.has(c.attemptId)))
    }
    return {ok:true,summary:{exportedAt:raw.exportedAt,goalsCount:goals.size,
      nodesCount:owner.size,logsCount:s.dailyLogs.length,attemptsCount:attempts.size}}
  } catch (e) { return {ok:false,error:'校验失败：'+e.message} }
}
export function canonical(x) {
  if (Array.isArray(x)) return x.map(canonical)
  if (!object(x)) return x
  return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]))
}
export function mergeStudyPack(state,pack) {
  envelope(pack,'pack')
  keys(pack,'kind schemaVersion exportedAt appVersion packId packVersion goals')
  const {packId,packVersion,goals}=pack
  requireValid(id(packId) && packId!=='local' && goals.length)
  content(goals)
  const v=version(packVersion)
  const signature=JSON.stringify(canonical(goals))
  const s=structuredClone(state)
  const old=s.packs.find(p=>p.packId===packId)
  if (old) {
    const prev=version(old.packVersion)
    const i=v.findIndex((x,j)=>x!==prev[j])
    if (i<0) {
      requireValid(old.signature===signature,'同版内容不同')
      return {added:0,updated:0}
    }
    requireValid(v[i]>prev[i],'拒绝降版')
  }
  const record={packId,packVersion,signature}
  if (old) Object.assign(old,record)
  else s.packs.push(record)
  let added=0,updated=0
  for (const {stages,...fields} of structuredClone(goals)) {
    let g=s.goals.find(x=>x.id===fields.id)
    const ref=course(s,fields.id)
    requireValid((!fields.packId || fields.packId===packId) && (!g || g.packId===packId) &&
      (!ref || (fields.courseCode===ref.courseCode && fields.assessmentType===ref.assessmentType)),
      '课程标识归属不符')
    if (!g) {
      g={stages:[],archived:false}
      s.goals.push(g)
    }
    Object.assign(g,fields,{packId})
    for (const {nodes:items,...info} of stages) {
      let stage=g.stages.find(x=>x.id===info.id)
      if (!stage) {
        stage={nodes:[]}
        g.stages.push(stage)
      }
      Object.assign(stage,info)
      for (const n of items) {
        const existing=stage.nodes.find(x=>x.id===n.id)
        if (existing) {
          requireValid(n.criteriaVersion>=existing.criteriaVersion,'标准版本回退')
          if (n.criteriaVersion>existing.criteriaVersion) s.progressByNodeId[n.id].needsReverify=true
          Object.assign(existing,n)
          updated++
        } else {
          requireValid(!Object.hasOwn(s.progressByNodeId,n.id),'节点归属变化')
          stage.nodes.push(n)
          s.progressByNodeId[n.id]=fresh(n.id)
          added++
        }
      }
    }
    g.stages.sort((a,b)=>a.order-b.order)
  }
  const result=validateBackupEnvelope(createBackupEnvelope(s))
  requireValid(result.ok,result.error)
  Object.assign(state,s)
  return {added,updated}
}

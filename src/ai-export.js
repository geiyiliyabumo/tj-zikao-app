import {nodes,due,daysBetweenLocal} from './schema.js'

export function buildAiHandoffSummary(s,today) {
  const logs=s.dailyLogs.filter(l=>{
    const age=daysBetweenLocal(l.date,today)
    return age>=0 && age<7
  })
  const pending=due(s,today)
  const short=t=>t.replace(/\s+/g,' ').slice(0,14)
  const mistakes=tag=>s.mistakeCards.filter(c=>!c.mastered && c.tag===tag)
    .slice(-5).map(c=>short(c.answer && tag==='手写'?c.answer:c.prompt)).join('、') || '无'
  const titles=new Map()
  const progress=s.goals.map(g=>{
    const ps=nodes(g).map(n=>{
      titles.set(n.id,n.title)
      return s.progressByNodeId[n.id]
    })
    return '- '+short(g.title)+' '+[ps.filter(p=>p.status==='mastered'&&!p.needsReverify).length,
      ps.filter(p=>p.status==='pending_verify'||p.needsReverify).length,ps.length].join('/')
  })
  const examDate=s.terms[0]?.examDates?.[0] || '2027-10-23'
  const attempts=s.verificationLog.slice(-5).reverse().map(a=>
    a.date.slice(5)+' '+(a.mode==='full_mock'?'整卷':short(titles.get(a.nodeId) || a.nodeId || '已归档节点'))+
    ' '+a.score+'/'+a.maxScore+(a.passed?' 过':' 未过'))
  return [
    '## 津考伴 · '+today+'｜距 '+examDate+' 考期 '+daysBetweenLocal(today,examDate)+' 天',
    '近7天打卡 '+new Set(logs.map(l=>l.date)).size+' 天，共 '+logs.reduce((n,l)=>n+l.minutes,0)+' 分钟',
    '已掌握 / 待验收 / 总节点',...progress,
    '最近5次验收（节点与整卷分开）',attempts.join('\n')||'暂无验收记录',
    '内容漏点：'+mistakes('内容'),'手写错字：'+mistakes('手写'),
    '今日到期 '+pending.length+' 项：'+(pending.slice(0,3).map(n=>short(n.title)).join('、')||'无'),
    '下一步：'+(pending.length?'先复验到期项':'按周课表推进一个节点')+
    '。请出换题纸笔闭卷测试，等我作答再逐项评分，分列漏点与忘字，隔日复验。'
  ].join('\n')
}

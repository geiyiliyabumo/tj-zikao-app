import {allNodes,fresh,canonical} from './schema.js'

const catalog = [
  ["15042","思想道德与法治",3],
  ["14480","信息安全标准与法律法规",2],
  ["02318","计算机组成原理",4],
  ["13181","数据结构",3],
  ["15040","习近平新时代中国特色社会主义思想概论",3],
  ["00022","高等数学（工专）",7],
  ["13793","计算机程序设计基础",3],
  ["14565","移动应用程序设计",4],
  ["15041","毛泽东思想和中国特色社会主义理论体系概论",3],
  ["13807","计算机基础与应用技术",3],
  ["02141","计算机网络技术",4],
  ["04729","大学语文",4],
  ["13124","英语（专）",7],
  ["02323","操作系统概论",4],
  ["13170","数据库及其应用",4],
  ["07871","多媒体应用技术",5],
  ["08660","网络技术和电子商务",4],
  ["13808","计算机基础与应用技术（实践）",2],
  ["13794","计算机程序设计基础（实践）",2],
  ["13182","数据结构（实践）",1],
  ["13171","数据库及其应用（实践）",1],
  ["14566","移动应用程序设计（实践）",1]
]

const words = [
  ['想','我___找工作'],['赚','___钱'],['钱','赚___'],['历','学___'],['卑','自___'],
  ['本质属性','社会属性是人的____'],['辩证统一','自我价值与社会价值____'],
  ['客观规律','符合社会发展的____'],['实践','社会____是实现人生价值的根本途径'],
  ['基本原则','处理问题遵循的根本准则，又称____'],['制度','人民代表大会___'],
  ['核心','社会主义___价值观'],['维护','___国家安全'],['提高','___学习效率'],
  ['影响','产生深远的___'],['原因','分析问题产生的___']
].map(([word,cue])=>({word,cue}))

function lesson(id,title,criterion,hint,questions,items=[]) {
  return {id,title,criteriaVersion:1,masteryCriteria:criterion.split('；'),
    searchHints:hint.split('|'),handwritingItems:items,
    quizzes:questions.map(([prompt,referenceAnswer,points],i)=>({
      qid:id+'-'+i,prompt,referenceAnswer,keyPoints:points.split('、')
    })),
    aiVerifyPrompt:'请按「'+title+'」出两道全新易混题和一道纸笔简答。等我脱稿回答后再公布答案，按“'+
      criterion+'”逐项评分，分列内容漏点和忘字。'}
}
const stage=(id,title,order,nodes)=>({id,title,order,nodes})
function ethics(i,title,standard,q,a,points,start) {
  return lesson('tj510201:15042:'+i,title,standard,'B站 15042 '+title+' 真题|思想道德与法治 2023版 '+title,
    [[q,a,points]],words.slice(start,start+2))
}
const politics=[
  stage('ch1','第一章 领悟人生真谛 把握人生方向',1,[
    ethics(1,'人生观与人的本质','写出人生观三要素；区分自然与社会属性','自然属性决定人的本质吗？人生观中什么居核心？','社会属性是人的本质属性。人生目的居核心，另有人生态度、人生价值。','社会属性、人生目的、态度与价值',5),
    ethics(2,'正确的人生观','区分自我价值和社会价值；写出评价根本尺度','收入高就等于人生价值高吗？','不能等同。看实践是否符合社会发展客观规律、是否促进历史进步，自我价值与社会价值辩证统一。','客观规律、历史进步、辩证统一',6),
    ethics(3,'创造有意义的人生','说明顺逆境关系；举例说明实践的作用','只要想得明白，是否就实现了人生价值？','还需社会实践。如在逆境中坚持服务社区，在贡献中成长。','实践、具体贡献',7)
  ]),
  stage('ch2','第二章 追求远大理想 坚定崇高信念',2,[
    ethics(4,'理想信念的内涵','写清理想与信念区别；解释理想的实践性','理想就是任何愿望吗？','理想是在实践中形成、有实现可能的未来追求。信念是认知、情感和意志的统一。','实践基础、可能性、知情意',8),
    ethics(5,'坚定信仰信念信心','分别写出最高理想和共同理想','中国特色社会主义是最高理想吗？','它是共同理想，最高理想是共产主义。','共同理想、最高理想',9),
    ethics(6,'理想与现实','举例说明个人与社会理想的联系','个人理想应当被社会理想取代吗？','个人理想以社会理想为指引，社会理想靠个人奋斗实现，如学技术服务社会。','指引、奋斗、实例',10)
  ]),
  stage('ch36','第三至第六章核心框架',3,[
    ethics(7,'中国精神','准确配对两种精神及核心','改革创新是民族精神的核心吗？','民族精神以爱国主义为核心，时代精神以改革创新为核心。','爱国主义、改革创新',11),
    ethics(8,'社会主义核心价值观','按三个层面默写十二个词','自由与爱国分别属于哪个层面？','国家：富强民主文明和谐。社会：自由平等公正法治。个人：爱国敬业诚信友善。','社会自由、个人爱国',11),
    ethics(9,'社会主义道德核心与原则','不颠倒核心和原则','集体主义是社会主义道德建设的核心吗？','核心是为人民服务，原则是集体主义。','为人民服务、集体主义',9),
    ethics(10,'法治思想与法律运行','写出法律运行四环节；准确说出修宪表决基数','修宪只需出席代表三分之二吗？列出法律运行四环节。','须全国人大全体代表的三分之二以上通过。法律制定、执行、适用、遵守。','全体代表、三分之二以上、四环节',12)
  ])
]
function math(i,title,q,a,criterion,extra=[]) {
  return lesson('math:'+i,title,criterion+'；另换两题独立验算全对',
    '乐乐课堂 '+title+'|数学微课帮 '+title+'|一数 '+title,[[q,a,criterion],...extra])
}
const arithmetic=[
  math(1,'九九表提速与多位数竖式除法','竖式算 252÷7，如何验算？','25÷7 商3余4，落下2得42，商6。36×7=252。','一分钟内算出36并乘回原数'),
  math(2,'小数乘除与商不变规律','0.6÷0.2 是 0.3 吗？','两数同乘10，6÷2=3。','说出同时移动小数点的理由',[
    ['0.6×0.2 呢？','0.12','积有两位小数'],['0.06÷0.2 呢？','0.6÷2=0.3','同乘10']]),
  math(3,'分数通分、约分与加减乘除','1/3 + 1/4 怎么加？再算差、积、商。','4/12+3/12=7/12，差1/12，积1/12，商4/3。','通分后加减，除法乘倒数并约分'),
  math(4,'简易一元一次方程','2x + 3 = 11','两边减3再除2，x=4，代入得11。','写出两步等式变形和代入验算')
]
const algebra=[
  ['有理数','−3² 与 (−3)²','−9，9','分清负号与乘方顺序'],
  ['整式与因式分解','分解 2x²−8','2(x−2)(x+2)','先提公因式再用平方差'],
  ['一元与二元一次方程','x+y=5，x−y=1','相加得2x=6，x=3，y=2','消元并回代两式'],
  ['不等式','−2x>6','x<−3','除负数变号'],
  ['分式','化简 (x²−1)/(x−1)','x+1，且 x≠1','约分后保留限制'],
  ['二次根式与一元二次方程','x²=8','x=±2√2','化简根式且不漏负根'],
  ['一次与二次函数','y=x 和 y=x² 交点','解 x(x−1)=0，得 (0,0)、(1,1)','列式并写全坐标']
].map((r,i)=>math(i+5,...r))
function english(i,title,standard,q,a) {
  return lesson('eng:'+i,title,standard,i<=4?'英语兔 音标 '+title+'|赖世雄 美语音标 '+title:
    '英语兔 基础语法 '+title+'|新概念英语第一册 '+title,[[q,a,standard]])
}
const packId='tj-510201-exam1'
const goal=(id,title,category,stages)=>({id,title,category,stages,packId,archived:false})
const goals=[
  goal('goal-writing','高频考字手写复健','skill',[
    stage('writing1','个人实测忘字与题干核心词',1,[
      lesson('writing:1','白纸盲写 16 词','不借拼音写出全部词；逐字核笔画','硬笔楷书 基础笔画',
        words.map(w=>[w.cue,w.word,'字形完整、无拼音替代']),words)
    ])
  ]),
  {...goal('goal-15042','15042 思想道德与法治','exam',politics),
    programId:'510201',courseCode:'15042',credits:3,assessmentType:'written'},
  goal('goal-math-0','数学零基础补漏（算术 → 初中代数）','foundation',[
    stage('primary','小学五六年级实测断点',1,arithmetic),stage('middle','初中代数核心',2,algebra)
  ]),
  goal('goal-eng-0','英语零基础起步（音标 → 句型词汇）','foundation',[
    stage('ipa','48 个国际音标与自然拼读',1,[
      english(1,'单元音','辨读12个单元音并对照录音','ship 与 sheep 的元音？','/ɪ/ 和 /iː/'),
      english(2,'双元音','读出8个双元音的滑动','day、my 的元音？','/eɪ/ 和 /aɪ/'),
      english(3,'清浊辅音','读出28个辅音并指出清浊对','/p/ 与 /b/ 哪个声带振动？','/b/ 是浊辅音'),
      english(4,'CVC 拼读','独立拼读 map/desk/bed/cat','哪个词尾有两个辅音？','desk /desk/，另三个为 /mæp/、/bed/、/kæt/')
    ]),
    stage('basic','基础语法骨架与核心 500 词',2,[
      english(5,'主谓宾简单句','独立拆解三句并仿写','I study math every day. 如何划分？','I 主语，study 谓语，math 宾语，every day 时间状语。'),
      english(6,'核心 500 词','每组抽10词拼对至少9个并造句','用 book 和 read 造句','I read a book every day.')
    ])
  ])
]
export function createInitialState() {
  const catalog510201=catalog.map(([courseCode,title,credits],i)=>({
    id:'goal-'+courseCode,courseCode,title,credits,assessmentType:i>=17?'practical':'written',
    examSlot:i<15?'2027-10-'+(i<4?'23_AM':i<8?'23_PM':i<11?'24_AM':'24_PM'):null
  }))
  const progressByNodeId=Object.fromEntries(allNodes({goals}).map(n=>[n.id,fresh(n.id)]))
  for (const n of politics[0].nodes) progressByNodeId[n.id].status='pending_verify'
  return {
    goals:structuredClone(goals),catalog510201,progressByNodeId,
    packs:[{packId,packVersion:'1.0.0',signature:JSON.stringify(canonical(goals))}],
    terms:[{id:'2027-10',title:'2027 年 10 月',examDates:['2027-10-23','2027-10-24'],status:'confirmed'}],
    entries:[{id:'first',goalId:'goal-15042',targetTerm:'2027-10',state:'planned',examSlot:'2027-10-23_AM'}],
    week:[0,1,2,3,1,2,3].map(i=>goals[i].id),budget:60,
    dailyLogs:[],verificationLog:[],mistakeCards:[],
    meta:{lastBackupAt:null,lastModifiedAt:new Date().toISOString()}
  }
}

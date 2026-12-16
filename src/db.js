let db
export async function load() {
  db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('tj_zikao_study_v1',1)
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('app_state')
      req.result.createObjectStore('pre_restore_backup')
    }
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
    req.onblocked=()=>reject(new Error('请先关闭其他窗口'))
  })
  return new Promise((resolve,reject)=>{
    const req=db.transaction('app_state').objectStore('app_state').get('main')
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}
export function save(state,restore=false) {
  if (!db) return Promise.reject(new Error('数据库未初始化'))
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(restore?['app_state','pre_restore_backup']:['app_state'],'readwrite')
    tx.oncomplete=()=>resolve()
    tx.onerror=()=>reject(tx.error || new Error('写入失败'))
    tx.onabort=()=>reject(tx.error || new Error('写入中断'))
    const store=tx.objectStore('app_state')
    if (!restore) return store.put(state,'main')
    const req=store.get('main')
    req.onsuccess=()=>{
      if (req.result) tx.objectStore('pre_restore_backup').put(req.result,'main')
      store.put(state,'main')
    }
  })
}
export async function persist() {
  try { return !!(await navigator.storage?.persist?.()) }
  catch { return false }
}

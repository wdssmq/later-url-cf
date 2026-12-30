import { gob } from '../gob'
import { readDb } from './read'
import { DEFAULT_SITE, getSite } from './sites'

// 判断由对象组成的数组中是否存在符合条件的成员
function hasItemInArrData(item, arr, key = 'url') {
    return arr.some(i => i[key] === item[key])
}

// kvStore.put()
async function setKeyValue(key, data, metadata = {}) {
    const result = await gob.kvStore.put(key, JSON.stringify(data), { metadata })
    return result
}

// kvStore.delete()
async function delKeyValue(key) {
    const result = await gob.kvStore.delete(key)
    return result
}

// 严格校验 Y-m-d H:i:s，返回秒级时间戳
function parseTime(str) {
    if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(str.trim()))
        return 0
    const ms = Date.parse(`${str.trim().replace(' ', 'T')}+08:00`)
    if (!Number.isFinite(ms) || ms <= 0)
        return 0
    const ts = Math.floor(ms / 1000)
    const back = new Date(ts * 1000 + 8 * 3600000).toISOString().slice(0, 19).replace('T', ' ')
    return back === str.trim()
        ? ts
        : 0
}

// 校验推送字段并返回落盘所需数据
async function validateItem(data) {
    const site = getSite(data.site)
    if (!site)
        return { err: 2, msg: `站点未登记：${data.site}` }
    const cfg = (await readDb(site.cfgKey)).find(u => String(u.uid) === data.uid)
    if (!cfg)
        return { err: 2, msg: `uid 未匹配已有数据：${data.uid}` }
    const cfgName = String(cfg.name ?? '').trim()
    if (!data.name || data.name !== cfgName)
        return { err: 3, msg: `name 与已有数据不一致：${data.name} ≠ ${cfgName}` }
    if (!site.uidPattern.test(data.uid))
        return { err: 1, msg: `uid 缺失或不是数字：${data.uid}` }
    if (!/^https?:\/\//i.test(data.url))
        return { err: 4, msg: 'url 缺失或不合法' }
    if (!data.title)
        return { err: 5, msg: 'title 缺失' }
    if (!parseTime(data.pubTime) || !parseTime(data.pickTime))
        return { err: 7, msg: '视频发布时间或提交时间缺失或不合法' }
    const last = await readDb(site.dedupKey)
    if (last.includes(data.url))
        return { err: 6, msg: '重复推送' }

    return { err: 0, msg: '', last, site }
}

// 独立的去重表上限
const MAX_ITEMS = 100

// 写入用户记录与去重表
async function writeItem(data, last, site) {
    const key = site.userKey(data.uid)
    const db = await readDb(key)
    const list = Array.isArray(db)
        ? db
        : []
    list.unshift(site.buildItem(data))
    await setKeyValue(key, list, { author: data.name })
    await setKeyValue(site.dedupKey, [data.url, ...last].slice(0, MAX_ITEMS))
    return list.length
}

// 添加一条记录
async function addItem(body = {}) {
    const data = {
        site: String(body.site || DEFAULT_SITE).trim(),
        uid: String(body.uid ?? '').trim(),
        name: String(body.name ?? '').trim(),
        url: String(body.url ?? '').trim(),
        title: String(body.title ?? '').trim(),
        pubTime: String(body.pubTime ?? '').trim(),
        pickTime: String(body.pickTime ?? '').trim(),
        desc: String(body.desc ?? '').trim(),
    }
    const { err, msg, last, site } = await validateItem(data)
    if (err)
        return { err, msg, data: {} }
    const count = await writeItem(data, last, site)
    return {
        err: 0,
        msg: '',
        data: { count },
    }
}

// 删除指定分类下的某条 url
async function delUrl(category, url, dbInfo) {
    const db = await readDb(category)
    const metadata = dbInfo.metadata
    const newDb = db.filter(item => item.url !== url)
    await setKeyValue(category, newDb, metadata)
    return dbInfo
}

// 删除指定分类
async function delCategory(category) {
    return delKeyValue(category)
}

export {
    addItem,
    delCategory,
    delKeyValue,
    delUrl,
    hasItemInArrData,
    setKeyValue,
}

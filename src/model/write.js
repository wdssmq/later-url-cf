import { gob } from '../gob'
import { readDb, readDedup } from './read'
import { DEFAULT_SITE, getSite, parseCategory } from './sites'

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
    await setKeyValue(key, list, {
        author: encodeURIComponent(data.name),
    })
    await setKeyValue(site.dedupKey, [data.url, ...last].slice(0, MAX_ITEMS))
    return list.length
}

// 写入站点 author 名单
async function writeAuthors(body = {}) {
    const site = getSite(String(body.site || DEFAULT_SITE).trim())
    if (!site)
        return { err: 1, msg: '站点未登记', data: null }
    if (!Array.isArray(body.authors))
        return { err: 1, msg: 'authors 须为数组', data: null }
    const authors = []
    const uids = new Set()
    for (const item of body.authors) {
        const uid = String(item?.uid ?? '').trim()
        const name = String(item?.name ?? '').trim()
        if (!site.uidPattern.test(uid))
            return { err: 1, msg: `uid 不合法：${uid}`, data: null }
        if (!name)
            return { err: 1, msg: `name 缺失：${uid}`, data: null }
        if (uids.has(uid))
            return { err: 1, msg: `uid 重复：${uid}`, data: null }
        uids.add(uid)
        authors.push({
            ...item,
            uid,
            name,
        })
    }
    await setKeyValue(site.cfgKey, authors)
    return {
        err: 0,
        msg: '',
        data: { site: site.prefix, count: authors.length },
    }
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

// 解析分类并返回站点配置与 uid，不合法时返回空
function resolveCategory(category) {
    const parsed = parseCategory(category)
    const site = parsed && getSite(parsed.site)
    if (!site || !site.uidPattern.test(parsed.uid))
        return null
    return { site, uid: parsed.uid }
}

// 删除指定用户下某条 url，同时清理对应站点去重表
async function delUrl(category, url) {
    const resolved = resolveCategory(category)
    if (!resolved)
        return false
    const { site, uid } = resolved
    const key = site.userKey(uid)
    const db = await readDb(key)
    const newDb = (Array.isArray(db)
        ? db
        : []).filter(item => item.url !== url)
    const { metadata = {} } = await gob.kvStore.getWithMetadata(key, { type: 'json' })
    await setKeyValue(key, newDb, metadata)
    const last = await readDedup(site.prefix)
    await setKeyValue(site.dedupKey, last.filter(u => u !== url))
    return true
}

// 删除指定用户记录，并清理去重表中该用户的链接
async function delCategory(category) {
    const resolved = resolveCategory(category)
    if (!resolved)
        return false
    const { site, uid } = resolved
    const key = site.userKey(uid)
    const db = await readDb(key)
    const urls = new Set((Array.isArray(db)
        ? db
        : []).map(item => item.url))
    await delKeyValue(key)
    const last = await readDedup(site.prefix)
    await setKeyValue(site.dedupKey, last.filter(u => !urls.has(u)))
    return true
}

// 从站点 author 名单中移除指定 uid
async function removeAuthor(body = {}) {
    const site = getSite(String(body.site || DEFAULT_SITE).trim())
    const uid = String(body.uid ?? '').trim()
    if (!site || !site.uidPattern.test(uid))
        return { err: 1, msg: '站点或 uid 不合法', data: null }
    const cfg = await readDb(site.cfgKey)
    const list = Array.isArray(cfg)
        ? cfg
        : []
    const remain = list.filter(item => String(item.uid) !== uid)
    await setKeyValue(site.cfgKey, remain)
    return {
        err: 0,
        msg: '',
        data: { site: site.prefix, uid, count: remain.length },
    }
}

// 清空站点去重表
async function clearDedup(body = {}) {
    const site = getSite(String(body.site || DEFAULT_SITE).trim())
    if (!site)
        return { err: 1, msg: '站点未登记', data: null }
    await setKeyValue(site.dedupKey, [])
    return {
        err: 0,
        msg: '',
        data: { site: site.prefix, count: 0 },
    }
}

export {
    addItem,
    clearDedup,
    delCategory,
    delKeyValue,
    delUrl,
    hasItemInArrData,
    removeAuthor,
    setKeyValue,
    writeAuthors,
}

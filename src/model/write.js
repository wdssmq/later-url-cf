import { gob } from '../gob'
import { readDb } from './read'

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

// 添加一条记录
async function addItem({ oRlt, category, addInfo, getParams }) {
    // 判断字段是否完整
    const checked = addInfo.url && addInfo.title && addInfo.date
    if (!checked) {
        return {
            code: 400,
            msg: 'Bad Request',
            more: 'Missing required fields',
        }
    }
    // 附加信息
    const metadata = {
        author: getParams('author', 'later-url'),
    }
    const db = await readDb(category)
    // 添加新的记录
    const item = addInfo
    if (!gob.isAuth(gob.reqToken)) {
        oRlt.code = 401
        oRlt.msg = 'Unauthorized'
        oRlt.more = `Authorization error ${gob.reqToken}`
    }
    else if (!hasItemInArrData(item, db)) {
        db.push(item)
        await setKeyValue(category, db, metadata)
        oRlt.more = `added ${item.url}, count: ${db.length}, category: ${category}`
    }
    else {
        oRlt.code = 400
        oRlt.msg = 'url already exists'
        oRlt.more = `${item.url} is exists, count: ${db.length}, category: ${category}`
    }
    oRlt.data.count = db.length
    return oRlt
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

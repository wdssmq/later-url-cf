import { gob } from '../gob'
import { getFeedUrl, getSite, parseCategory } from './sites'

// 时间戳秒数除转换成天数
function getDayStamp(dayNum = 4, offset = 0) {
    const timestamp = Math.floor(Date.now() / 1000)
    // 一天的秒数 86400
    const daySec = 86400
    const divNum = daySec * (dayNum + offset)
    return Math.floor(timestamp / divNum)
}

// 传入数组和每份的数量，计算出总共的份数
function getAllChunksNum(arr, perChunkNum = 4) {
    return Math.ceil(arr.length / perChunkNum)
}

// 由键名获取数据源 url
function getUrlByKey(key) {
    return getFeedUrl(key)
}

// 仅 <site>_<uid> 且站点已登记、uid 符合约定视为用户数据键
function isUserKey(key) {
    const parsed = parseCategory(key)
    if (!parsed)
        return false
    const site = getSite(parsed.site)
    return Boolean(site && site.uidPattern.test(parsed.uid))
}

// 按站点读取 author 名单
async function readSiteCfg(siteName) {
    const site = getSite(siteName)
    if (!site)
        return []
    const data = await getKeyValue(site.cfgKey)
    return Array.isArray(data)
        ? data
        : []
}

// 按站点读取单个 author 的链接数组
async function readUser(siteName, uid) {
    const site = getSite(siteName)
    if (!site)
        return []
    const data = await getKeyValue(site.userKey(uid))
    return Array.isArray(data)
        ? data
        : []
}

// 按站点读取去重表（URL 字符串数组）
async function readDedup(siteName) {
    const site = getSite(siteName)
    if (!site)
        return []
    const data = await getKeyValue(site.dedupKey)
    return Array.isArray(data)
        ? data
        : []
}

// 拼接 RSS Item Description（由 genRSS 统一做 XML 转义）
function getItemDesc(feedName, feedUrl, itemTitle) {
    return `<p>${itemTitle} - ${feedName}</p><p><a href="${feedUrl}" title="${feedName}">${feedUrl}</a></p>`
}

// kvStore.list()
async function listKeyValue() {
    const list = await gob.kvStore.list()
    return list
}

// kvStore.get()
async function getKeyValue(key, type = 'json') {
    const data = await gob.kvStore.get(key, { type })
    return data
}

// 读取指定 key 的数据
async function readDb(key, type = 'json') {
    const db = await getKeyValue(key, type) || []
    // 数量到达上限时，删除最早的一个
    if (gob.isAuth(gob.reqToken) && db.length > gob.config.max_count) {
        db.shift()
        // await setKeyValue(key, db)
    }
    return db
}

// 管理列表组织（仅用户数据键）
async function manageList() {
    const kvInfo = await listKeyValue()
    const dbKeys = kvInfo.keys.filter(key => isUserKey(key.name))

    const dbList = []
    for (const key of dbKeys) {
        const db = await getKeyValue(key.name)
        dbList.push(Object.assign(
            key,
            {
                count: Array.isArray(db)
                    ? db.length
                    : 0,
            },
        ))
    }
    return dbList
}

// 从合法用户数据键中随机获取一个
async function getRndKeyInfo() {
    const kvInfo = await listKeyValue()
    const dbKeys = kvInfo.keys.filter(key => isUserKey(key.name))
    if (dbKeys.length === 0)
        return { name: 'default', metadata: {} }
    gob.tmp.keys_num = dbKeys.length
    const randomIndex = Math.floor(Math.random() * dbKeys.length)
    return dbKeys[randomIndex]
}

// 按条件返回一部分数据
function lessDb(db) {
    const { day_num, item_num } = gob.config.pick_rule
    const newDb = []
    const offsetDays = Math.floor(gob.tmp.keys_num / day_num)
    // console.log(offsetDays, gob.tmp.keys_num)
    const dayStamp = getDayStamp(day_num, offsetDays)
    const chunksNum = getAllChunksNum(db, item_num)
    db.forEach((item, i) => {
        if (i % chunksNum === dayStamp % chunksNum) {
            newDb.push(item)
        }
    })
    return newDb
}

// 由条目 pubTime 生成 RSS 日期，缺失或非法时回退当前时间
function getPubDate(item) {
    const date = item.pubTime
        ? new Date(`${String(item.pubTime).replace(' ', 'T')}+08:00`)
        : new Date()
    return Number.isFinite(date.getTime())
        ? date.toUTCString()
        : new Date().toUTCString()
}

// 解码 metadata 中的 author 名称，兼容明文旧值
function parseAuthorName(author) {
    if (!author)
        return ''
    try {
        return decodeURIComponent(author)
    }
    catch {
        return author
    }
}

// 组装 RSS 输出所需的数据
async function getFeedData(category = '') {
    let keyInfo
    if (isUserKey(category)) {
        const kvInfo = await listKeyValue()
        const dbKeys = kvInfo.keys.filter(key => isUserKey(key.name))
        gob.tmp.keys_num = dbKeys.length
        keyInfo = dbKeys.find(key => key.name === category) || { name: category, metadata: {} }
    }
    else {
        keyInfo = await getRndKeyInfo()
    }
    const { name: keyName, metadata = {} } = keyInfo
    const db = await readDb(keyName)
    const lessDbData = lessDb(db)
    const parsed = parseCategory(keyName)
    const feedName = parseAuthorName(metadata.author) || parsed?.uid || 'null'
    const feedUrl = getUrlByKey(keyName)
    return {
        title: 'later-url',
        url: feedUrl,
        description: 'later-url',
        items: lessDbData.map(item => ({
            title: `${feedName} - ${item.title}`,
            link: item.url,
            description: getItemDesc(feedName, feedUrl, item.title),
            pubDate: getPubDate(item),
        })),
    }
}

export {
    getAllChunksNum,
    getDayStamp,
    getFeedData,
    getItemDesc,
    getKeyValue,
    getRndKeyInfo,
    getUrlByKey,
    isUserKey,
    lessDb,
    listKeyValue,
    manageList,
    parseAuthorName,
    readDb,
    readDedup,
    readSiteCfg,
    readUser,
}

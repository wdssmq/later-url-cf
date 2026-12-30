import { gob } from '../gob'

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
    // 如果 key 格式为 bilibili_1234567890
    if (/^bilibili_\d+$/.test(key)) {
        return `https://space.bilibili.com/${key.split('_')[1]}/video`
    }
}

// 拼接 RSS Item Description
function getItemDesc(feedName, feedUrl, itemTitle) {
    return `<![CDATA[
            <p>${itemTitle} - ${feedName}</p>
            <p><a href="${feedUrl}" title="${feedName}">${feedUrl}</a></p>
        ]]>`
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

// 管理列表组织
async function manageList() {
    const kvInfo = await listKeyValue()
    const dbKeys = kvInfo.keys

    // 拼接操作选项
    const _act = (keyInfo, act = 'del-cate') => {
        if (act === 'del-cate') {
            return `/admin/${keyInfo.name}/${act}`
        }
    }

    const dbList = []
    for (const key of dbKeys) {
        const db = await getKeyValue(key.name)
        dbList.push(Object.assign(
            key,
            {
                count: db.length,
                act: _act(key),
            },
        ))
    }
    return dbList
}

// 随机获取一个 key
async function getRndKeyInfo() {
    const kvInfo = await listKeyValue()
    const dbKeys = kvInfo.keys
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

// 组装 RSS 输出所需的数据
async function getFeedData() {
    const rndKeyInfo = await getRndKeyInfo()
    const { name: keyName, metadata } = rndKeyInfo
    const db = await readDb(keyName)
    const lessDbData = lessDb(db)
    const feedName = metadata.author || 'null'
    const feedUrl = getUrlByKey(keyName)
    return {
        title: 'later-url',
        url: feedUrl,
        description: 'later-url',
        items: lessDbData.map(item => ({
            title: `${feedName} - ${item.title}`,
            link: item.url,
            description: getItemDesc(feedName, feedUrl, item.title),
            pubDate: new Date().toUTCString(),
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
    lessDb,
    listKeyValue,
    manageList,
    readDb,
}

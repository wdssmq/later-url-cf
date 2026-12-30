// 站点描述表：每个站点约定键名、去重表、来源链接与条目字段
function parseBvid(url) {
    const m = url.match(/BV[0-9A-Za-z]{10}/) || url.match(/av\d+/i)
    if (!m)
        return ''
    const val = m[0]
    return val.toLowerCase().startsWith('av')
        ? val.toLowerCase()
        : val
}

const DEFAULT_SITE = 'bilibili'

const sites = {
    bilibili: {
        prefix: DEFAULT_SITE,
        cfgKey: 'bili.json',
        userKey: uid => `bilibili_${uid}`,
        dedupKey: 'bili-last',
        feedUrl: uid => `https://space.bilibili.com/${uid}/video`,
        uidPattern: /^\d+$/,
        fields: [
            'url',
            'title',
            'desc',
            'bvid',
            'pubTime',
            'pickTime',
        ],
        buildItem: data => ({
            url: data.url,
            title: data.title,
            desc: data.desc,
            bvid: parseBvid(data.url),
            pubTime: data.pubTime,
            pickTime: data.pickTime,
        }),
    },
}

// category 约定为 <site>_<uid>，其余形式视为无效
function parseCategory(category = '') {
    const raw = String(category || '').trim()
    const m = raw.match(/^([a-z][a-z0-9]*)_(.+)$/)
    return m
        ? { site: m[1], uid: m[2] }
        : null
}

// 仅缺省参数时使用默认站点，未登记站点返回空
function getSite(name = DEFAULT_SITE) {
    return sites[name] || null
}

// 供管理端列出可用站点及其条目字段约定
function listSites() {
    return Object.values(sites)
}

// 仅对已登记站点且符合 uid 约定的分类生成来源链接
function getFeedUrl(key) {
    const parsed = parseCategory(key)
    if (!parsed)
        return ''
    const conf = getSite(parsed.site)
    if (!conf || !conf.uidPattern.test(parsed.uid))
        return ''
    return conf.feedUrl(parsed.uid)
}

export {
    DEFAULT_SITE,
    getFeedUrl,
    getSite,
    listSites,
    parseCategory,
    sites,
}

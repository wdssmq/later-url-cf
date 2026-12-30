import { gob } from '../gob'
import { getFeedData, manageList, parseAuthorName, readDedup, readSiteCfg, readUser } from '../model/read'
import { getSite, listSites } from '../model/sites'
import { addItem, clearDedup, delCategory, delUrl, removeAuthor, writeAuthors } from '../model/write'
import genRSS from '../view/feed'

// 管理 API 统一响应封装
function apiResponse(data, code = 0, msg = '', cookie = '') {
    const headers = { 'Content-Type': 'application/json' }
    if (cookie)
        headers['Set-Cookie'] = cookie
    return new Response(JSON.stringify({
        data,
        err: {
            code,
            msg,
            timestamp: Math.floor(Date.now() / 1000),
        },
    }), {
        headers,
        status: code === 9
            ? 401
            : code ? 400 : 200,
    })
}

// 汇总站点清单、author 名单与统计信息
async function getState() {
    const sites = listSites().map(site => ({
        prefix: site.prefix,
        cfgKey: site.cfgKey,
        dedupKey: site.dedupKey,
        fields: site.fields,
    }))
    const keys = await manageList()
    for (const key of keys) {
        if (key.metadata?.author)
            key.metadata.author = parseAuthorName(key.metadata.author)
    }
    const authors = []
    const stats = {}
    for (const site of listSites()) {
        const cfg = await readSiteCfg(site.prefix)
        const dedup = await readDedup(site.prefix)
        authors.push(...cfg.map(item => ({ site: site.prefix, ...item })))
        stats[site.prefix] = {
            authors: cfg.length,
            urls: keys
                .filter(key => key.name.startsWith(`${site.prefix}_`))
                .reduce((sum, key) => sum + key.count, 0),
            dedup: dedup.length,
        }
    }
    return {
        sites,
        authors,
        keys,
        stats,
        config: {
            max_count: gob.config.max_count,
            pick_rule: gob.config.pick_rule,
            debug: gob.config.debug,
        },
    }
}

// 管理 API 分发
async function adminApiResponse({ pathname, method, reqData }) {
    const parts = pathname.split('/').filter(Boolean)
    const section = parts[2]

    if (section === 'login') {
        if (method === 'DELETE')
            return apiResponse({ ok: true }, 0, '', gob.setCookie('Auth_Token', 'empty', 11))
        if (method === 'POST') {
            const token = String(reqData.token ?? '').trim()
            if (!gob.isAuth(`Bearer ${token}`))
                return apiResponse(null, 9, 'token 无效')
            return apiResponse({ ok: true }, 0, '', gob.setCookie('Auth_Token', token, 11))
        }
        return apiResponse(null, 1, 'method not allowed')
    }

    if (!gob.isAuth(gob.reqToken))
        return apiResponse(null, 9, '未登录')

    if (section === 'state' && method === 'GET')
        return apiResponse(await getState())

    if (section === 'authors' && method === 'POST') {
        const { err, msg, data } = await writeAuthors(reqData)
        return apiResponse(data, err, msg)
    }

    if (section === 'authors' && method === 'DELETE') {
        const site = getSite(parts[3])
        const uid = parts[4] || ''
        if (!site || !site.uidPattern.test(uid))
            return apiResponse(null, 1, '站点或 uid 不合法')
        const { err, msg, data } = await removeAuthor({ site: site.prefix, uid })
        return apiResponse(data, err, msg)
    }

    if (section === 'users' && method === 'GET') {
        const site = getSite(parts[3])
        const uid = parts[4] || ''
        if (!site || !site.uidPattern.test(uid))
            return apiResponse(null, 1, '站点或 uid 不合法')
        return apiResponse({
            site: site.prefix,
            uid,
            items: await readUser(site.prefix, uid),
        })
    }

    if (section === 'users' && method === 'DELETE') {
        const site = getSite(parts[3])
        const uid = parts[4] || ''
        if (!site || !site.uidPattern.test(uid))
            return apiResponse(null, 1, '站点或 uid 不合法')
        return apiResponse({ ok: await delCategory(`${site.prefix}_${uid}`) })
    }

    if (section === 'urls' && method === 'DELETE') {
        const site = getSite(parts[3])
        const uid = parts[4] || ''
        const url = String(reqData.url ?? '').trim()
        if (!site || !site.uidPattern.test(uid) || !url)
            return apiResponse(null, 1, '站点、uid 或 url 不合法')
        return apiResponse({ ok: await delUrl(`${site.prefix}_${uid}`, url) })
    }

    if (section === 'dedup' && method === 'DELETE') {
        const site = getSite(parts[3])
        if (!site)
            return apiResponse(null, 1, '站点未登记')
        const { err, msg, data } = await clearDedup({ site: site.prefix })
        return apiResponse(data, err, msg)
    }

    if (section === 'debug' && parts[3] === 'push' && method === 'POST') {
        const { err, msg, data } = await addItem(reqData)
        return apiResponse(data, err, msg)
    }

    if (section === 'debug' && parts[3] === 'rss' && method === 'GET') {
        const site = getSite(parts[4])
        const uid = parts[5] || ''
        let category = ''
        if (parts[4] || uid) {
            if (!site || !site.uidPattern.test(uid))
                return apiResponse(null, 1, '站点或 uid 不合法')
            category = `${site.prefix}_${uid}`
        }
        const feed = await getFeedData(category)
        return apiResponse({
            category,
            feed,
            xml: genRSS(feed),
        })
    }

    return apiResponse(null, 1, 'not found')
}

export {
    adminApiResponse,
}

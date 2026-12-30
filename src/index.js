import Router from './class/router'

// 基础函数封装
import { gob } from './gob'
import { addItem } from './model/write'
import { adminView } from './view/admin'
// 返回 RSS 格式的数据
import genRSS, { feedView } from './view/feed'

const routes = {
    '/': {
        type: 'index',
    },
    '/add/:category': {
        type: 'add',
        category: 'default',
    },
    '/about': {
        type: 'about',
    },
    '/list/:category': {
        type: 'list',
        category: 'default',
    },
    '/admin/:category/:act': {
        type: 'admin',
        category: 'default',
        act: 'null',
    },
}

const router = new Router(routes)

function initGob(env) {
    gob.init(
        // 绑定的 KV 空间
        env.LATER_URL,
        // 环境变量
        {
            full_token: `Bearer ${env.BEARER_TOKEN}`,
            max_count: env.MAX_COUNT || 137,
            pick_rule: {
                day_num: env.PICK_RULE?.DAY_NUM ?? 4,
                item_num: env.PICK_RULE?.ITEM_NUM ?? 4,
            },
            debug: env.IS_DEBUG || false,
        },
        routes,
    )
}

export default {
    async fetch(request, env) {
        try {
            return await handleRequest(request, env)
        }
        catch (err) {
            return new Response(err.stack, { status: 500 })
        }
    },
}

// 返回 JSON 格式的数据
function jsonResponse(data) {
    return new Response(JSON.stringify(data), {
        headers: {
            'Content-Type': 'application/json',
            'Set-Cookie': data.resCookie || '',
        },
        status: data.code || 200,
        statusText: data.msg || 'success',
    })
}

// 推送响应封装
function writeResponse(data, code = 0, msg = '') {
    return new Response(JSON.stringify({
        data,
        err: {
            code,
            msg,
            timestamp: Math.floor(Date.now() / 1000),
        },
    }), {
        headers: { 'Content-Type': 'application/json' },
    })
}

function rssResponse(data) {
    return new Response(genRSS(data), {
        headers: { 'Content-Type': 'text/xml; charset=utf-8' },
    })
}

// 处理请求
async function handleRequest(request, env) {
    initGob(env)

    const oRlt = {
        code: 200,
        msg: 'success',
        more: '',
        data: {},
    }

    /** ↓↓ 基础请求信息解析 ↓↓ */

    // 获取请求的路径和参数
    const { pathname, searchParams } = new URL(request.url)

    // 解析 POST 请求的数据
    let reqData = {}
    if (request.method === 'POST') {
        try {
            reqData = await request.json()
        }
        catch {
            reqData = {}
        }
    }

    // 获取 Cookie
    const reqCookie = request.headers.get('Cookie')

    // 获取 Token（仅支持 Authorization 头与 Auth_Token Cookie）
    gob.reqToken = request.headers.get('Authorization') || gob.parseCookie(reqCookie, 'Auth_Token')

    /** ↑↑ 基础表求信息解析 ↑↑ */

    // 获取路由信息
    const route = router.resolve(pathname)
    // return jsonResponse({ ...route  })
    const { type, params } = route

    const getParams = gob.getParams(reqData, searchParams, route)

    // DEBUG 下输出请求信息
    if (gob.config.debug) {
        oRlt.route = route
        oRlt.reqData = reqData
    }

    // 获取分类
    const category = getParams('category', 'default')
    // return jsonResponse({ category })

    // 添加一个新的记录
    if (type === 'add') {
        if (!gob.isAuth(gob.reqToken))
            return writeResponse(null, 9, 'token 无效')
        const { err, msg, data } = await addItem(reqData)
        return writeResponse(data, err, msg)
    }

    // 查询记录并输出
    if (type === 'list') {
        return rssResponse(await feedView(category))
    }

    // 管理记录
    if (type === 'admin') {
        return jsonResponse(await adminView({
            oRlt,
            params,
            category,
            getParams,
            reqCookie,
        }))
    }

    return jsonResponse(oRlt)
}

const gob = {
    config: {
        debug: false,
        full_token: '',
        max_count: 137,
        pick_rule: {
            day_num: 4,
            item_num: 4,
        },
    },
    tmp: {
        keys_num: 0,
    },
    router: {},
    kvStore: null,
    reqToken: '',

    // 初始化
    init(kvStore, config, router) {
        gob.config = config
        gob.router = router
        gob.kvStore = kvStore
    },

    // 从 reqData, searchParams 或 route.params 中获取参数
    getParams(reqData, searchParams, route) {
        return (key, def = '') => {
            return reqData[key] || searchParams.get(key) || route.params?.[key] || def
        }
    },

    // 鉴权封装
    isAuth(reqToken) {
        return reqToken === gob.config.full_token
    },

    // 解析 cookie
    parseCookie(cookieStr, key) {
        if (!cookieStr)
            return ''
        const cookieArr = cookieStr.split(';')
        for (const cookie of cookieArr) {
            const [cookieKey, cookieVal] = cookie.split('=')
            if (cookieKey.trim() === 'Auth_Token') {
                return `Bearer ${cookieVal}`.trim()
            }
            if (cookieKey.trim() === key) {
                return cookieVal.trim()
            }
        }
        return ''
    },

    // 拼接 cookie
    setCookie(key, value, expires = 1) {
        return `${key}=${value}; path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${expires * 24 * 60 * 60};`
    },
}

export {
    gob,
}

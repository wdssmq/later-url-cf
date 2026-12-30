import { gob } from '../gob'
import { manageList } from '../model/read'
import { delCategory, delUrl } from '../model/write'

// 管理端输出
async function adminView({ oRlt, params, category, getParams, reqCookie }) {
    if (!gob.isAuth(gob.reqToken)) {
        oRlt.code = 401
        oRlt.msg = 'Unauthorized'
        oRlt.more = `Authorization error ${gob.reqToken}`
        if (gob.config.debug) {
            oRlt.reqCookie = reqCookie
        }
        oRlt.resCookie = gob.setCookie('Auth_Token', 'empty', 11)
        return oRlt
    }

    const allKeyInfo = await manageList()
    oRlt.data = allKeyInfo
    if (params.act !== 'null') {
        // 判断 params.category 是否存在
        const isExist = allKeyInfo.some(key => key.name === params.category)
        if (!isExist) {
            oRlt.code = 400
            oRlt.msg = 'Bad Request'
            oRlt.more = `category ${category} not exists`
            return oRlt
        }
        // 删除指定 url
        if (params.act === 'del-url') {
            const url = getParams('url', '')
            oRlt.data = await delUrl(category, url, allKeyInfo.find(item => item.name === category))
            oRlt.more = `delete url ${url}`
            return oRlt
        }

        if (params.act === 'del-cate') {
            await delCategory(category)
            oRlt.more = `delete category ${category}`
        }
        else {
            oRlt.code = 400
            oRlt.msg = 'Bad Request'
            oRlt.more = `category ${category} not exists or action ${params.act} error`
        }
    }
    return oRlt
}

export {
    adminView,
}

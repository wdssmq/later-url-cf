import { gob } from '../gob'
import { isUserKey, manageList } from '../model/read'
import { delCategory, delUrl } from '../model/write'

// 管理端输出
async function adminView(args) {
    const { oRlt, params, getParams, reqCookie } = args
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

    const target = params.category
    const allKeyInfo = await manageList()
    oRlt.data = allKeyInfo
    if (params.act !== 'null') {
        const keyInfo = allKeyInfo.find(item => item.name === target)
        if (!isUserKey(target) || !keyInfo) {
            oRlt.code = 400
            oRlt.msg = 'Bad Request'
            oRlt.more = `category ${target} not exists`
            return oRlt
        }
        // 删除指定 url
        if (params.act === 'del-url') {
            const url = getParams('url', '')
            await delUrl(target, url, keyInfo)
            oRlt.more = `delete url ${url}`
        }
        // 删除指定分类
        else if (params.act === 'del-cate') {
            await delCategory(target)
            oRlt.more = `delete category ${target}`
        }
        else {
            oRlt.code = 400
            oRlt.msg = 'Bad Request'
            oRlt.more = `action ${params.act} error`
            return oRlt
        }
        oRlt.data = await manageList()
    }
    return oRlt
}

export {
    adminView,
}

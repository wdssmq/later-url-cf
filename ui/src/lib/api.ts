export interface AdminState {
    sites: { prefix: string, cfgKey: string, dedupKey: string, fields: string[] }[]
    authors: { site: string, uid: string, name: string }[]
    keys: { name: string, metadata?: { author?: string }, count: number }[]
    stats: Record<string, { authors: number, urls: number, dedup: number }>
    config: {
        max_count: number
        pick_rule: { day_num: number, item_num: number }
        debug: boolean
    }
}

interface ApiResult<T> {
    data: T
    err: { code: number, msg: string, timestamp: number }
}

// 管理 API 请求封装，依赖同源 HttpOnly Cookie 鉴权
async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<ApiResult<T>> {
    try {
        const res = await fetch(`/api/admin/${path}`, {
            credentials: 'same-origin',
            ...options,
            headers: { 'Content-Type': 'application/json', ...options.headers },
        })
        return await res.json()
    }
    catch {
        return {
            data: null as T,
            err: {
                code: 1,
                msg: '请求失败，请确认管理 API 与页面同源可用',
                timestamp: Math.floor(Date.now() / 1000),
            },
        }
    }
}

function login(token: string) {
    return apiFetch<{ ok: boolean }>('login', {
        method: 'POST',
        body: JSON.stringify({ token }),
    })
}

function logout() {
    return apiFetch<{ ok: boolean }>('login', { method: 'DELETE' })
}

function getState() {
    return apiFetch<AdminState>('state')
}

// 跨站同名时以 站点 · 名称 (uid) 区分 author
function authorLabel(site: string, name: string, uid: string) {
    return `${site} · ${name || uid} (${uid})`
}

export { apiFetch, authorLabel, getState, login, logout }

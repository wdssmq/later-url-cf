import type { AdminState } from '../lib/api'
import { createSignal, For, Show } from 'solid-js'
import { getState, login, logout } from '../lib/api'

export default function AdminApp() {
    const [token, setToken] = createSignal('')
    const [state, setState] = createSignal<AdminState | null>(null)
    const [error, setError] = createSignal('')
    const [loading, setLoading] = createSignal(false)

    async function refresh() {
        const res = await getState()
        setError('')
        if (res.err.code === 9)
            setState(null)
        else if (res.err.code)
            setError(res.err.msg)
        else
            setState(res.data)
    }
    async function handleSubmit(event: SubmitEvent) {
        event.preventDefault()
        setLoading(true)
        try {
            const res = await login(token().trim())
            if (res.err.code) {
                setError(res.err.msg)
                return
            }
            setToken('')
            await refresh()
        }
        finally {
            setLoading(false)
        }
    }
    async function handleLogout() {
        await logout()
        setState(null)
    }

    void refresh()
    const loginForm = (
        <form class="card bg-base-100 shadow-sm" onSubmit={handleSubmit}>
            <div class="card-body gap-4">
                <h2 class="card-title">登录</h2>
                <input class="input input-bordered w-full" type="password" placeholder="Bearer Token" value={token()} onInput={e => setToken(e.currentTarget.value)} />
                <button class="btn btn-primary" disabled={loading()}>登录</button>
            </div>
        </form>
    )

    return (
        <div class="mx-auto max-w-6xl space-y-4">
            <header class="flex items-center justify-between">
                <h1 class="text-2xl font-bold">later-url 管理</h1>
                <Show when={state()}>
                    <button class="btn btn-sm btn-outline" onClick={handleLogout}>退出登录</button>
                </Show>
            </header>
            <Show when={error()}>
                <div class="alert alert-error">{error()}</div>
            </Show>
            <Show when={state()} fallback={loginForm}>
                {current => (
                    <>
                        <section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <For each={current().sites}>
                                {site => (
                                    <div class="stat rounded-box bg-base-100 shadow-sm">
                                        <div class="stat-title">{site.prefix}</div>
                                        <div class="stat-value text-2xl">{current().stats[site.prefix]?.urls ?? 0}</div>
                                        <div class="stat-desc">{`${current().stats[site.prefix]?.authors ?? 0} author · ${current().stats[site.prefix]?.dedup ?? 0} 去重`}</div>
                                    </div>
                                )}
                            </For>
                        </section>
                        <section class="card bg-base-100 shadow-sm">
                            <div class="card-body">
                                <h2 class="card-title">author 名单</h2>
                                <div class="flex flex-wrap gap-2">
                                    <For each={current().authors}>
                                        {author => <span class="badge badge-outline">{`${author.name} (${author.site}_${author.uid})`}</span>}
                                    </For>
                                </div>
                            </div>
                        </section>
                    </>
                )}
            </Show>
        </div>
    )
}

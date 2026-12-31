import type { AdminState } from '../lib/api'
import { createEffect, createSignal, For, Show } from 'solid-js'
import { apiFetch, authorLabel } from '../lib/api'

interface UrlItem {
    url: string
    title: string
    desc?: string
    bvid?: string
    pubTime?: string
    pickTime?: string
}

interface Props {
    keys: AdminState['keys']
    onChange: () => Promise<void>
}

function parseKey(name = '') {
    const m = name.match(/^([a-z][a-z0-9]*)_(.+)$/)
    return m
        ? { site: m[1], uid: m[2] }
        : null
}

function labelOfKey(key: AdminState['keys'][number]) {
    const parsed = parseKey(key.name)
    return parsed
        ? `${authorLabel(parsed.site, key.metadata?.author || '', parsed.uid)} (${key.count})`
        : `${key.name} (${key.count})`
}

export default function UrlPanel(props: Props) {
    const [selected, setSelected] = createSignal('')
    const [items, setItems] = createSignal<UrlItem[]>([])
    const [message, setMessage] = createSignal('')

    function currentKey() {
        return props.keys.find(key => key.name === selected()) || props.keys[0]
    }

    async function loadItems(keyName: string) {
        const parsed = parseKey(keyName)
        if (!parsed) {
            setItems([])
            return
        }
        const res = await apiFetch<{ items: UrlItem[] }>(`users/${parsed.site}/${parsed.uid}`)
        if (res.err.code) {
            setMessage(res.err.msg)
            return
        }
        setMessage('')
        setItems(res.data.items)
    }

    async function handleDelUrl(item: UrlItem) {
        const key = currentKey()
        const parsed = parseKey(key?.name)
        if (!parsed)
            return
        const res = await apiFetch(`urls/${parsed.site}/${parsed.uid}`, {
            method: 'DELETE',
            body: JSON.stringify({ url: item.url }),
        })
        if (res.err.code) {
            setMessage(res.err.msg)
            return
        }
        await loadItems(key.name)
        await props.onChange()
    }

    async function handleClear() {
        const key = currentKey()
        const parsed = parseKey(key?.name)
        if (!parsed)
            return
        const res = await apiFetch(`users/${parsed.site}/${parsed.uid}`, { method: 'DELETE' })
        if (res.err.code) {
            setMessage(res.err.msg)
            return
        }
        setSelected('')
        setItems([])
        await props.onChange()
    }

    createEffect(() => {
        const name = selected() || props.keys[0]?.name || ''
        if (name)
            void loadItems(name)
        else
            setItems([])
    })

    return (
        <section class="card bg-base-100 shadow-sm">
            <div class="card-body gap-4">
                <h2 class="card-title">已收集链接</h2>
                <Show when={message()}>
                    <div class="alert alert-error">{message()}</div>
                </Show>
                <div class="flex flex-wrap items-end gap-2">
                    <label class="form-control min-w-60 flex-1">
                        <span class="label-text">author / 分类</span>
                        <select name="category" class="select select-bordered select-sm" value={selected() || currentKey()?.name || ''} onChange={e => setSelected(e.currentTarget.value)}>
                            <For each={props.keys}>
                                {key => <option value={key.name}>{labelOfKey(key)}</option>}
                            </For>
                        </select>
                    </label>
                    <div class="flex items-center gap-2">
                        <Show when={currentKey()}>
                            {key => <span>{key().name}</span>}
                        </Show>
                        <button class="btn btn-error btn-sm" onClick={handleClear}>清空该 author</button>
                    </div>
                </div>
                <div class="overflow-x-auto">
                    <table class="table table-sm">
                        <thead>
                            <tr>
                                <th>标题</th>
                                <th>发布时间</th>
                                <th>采集时间</th>
                                <th>操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            <For each={items()}>
                                {item => (
                                    <tr>
                                        <td>
                                            <a class="link link-hover" href={item.url} target="_blank" rel="noreferrer">{item.title}</a>
                                        </td>
                                        <td>{item.pubTime || ''}</td>
                                        <td>{item.pickTime || ''}</td>
                                        <td>
                                            <button class="btn btn-error btn-xs" onClick={() => handleDelUrl(item)}>删除</button>
                                        </td>
                                    </tr>
                                )}
                            </For>
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    )
}

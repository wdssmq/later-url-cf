import type { AdminState } from '../lib/api'
import { createSignal, For, Show } from 'solid-js'
import { apiFetch, authorLabel } from '../lib/api'

interface Props {
    keys: AdminState['keys']
}

function labelOfKey(key: AdminState['keys'][number]) {
    const m = key.name.match(/^([a-z][a-z0-9]*)_(.+)$/)
    return m
        ? `${authorLabel(m[1], key.metadata?.author || '', m[2])} (${key.count})`
        : `${key.name} (${key.count})`
}

export default function ToolPanel(props: Props) {
    const [category, setCategory] = createSignal('')
    const [message, setMessage] = createSignal('')
    const [xml, setXml] = createSignal('')

    function rssHref() {
        const value = category()
        return value
            ? `/list/${value}`
            : '/list'
    }

    async function handlePreview() {
        const m = category().match(/^([a-z][a-z0-9]*)_(.+)$/)
        const path = m
            ? `debug/rss/${m[1]}/${m[2]}`
            : 'debug/rss'
        const res = await apiFetch<{ category: string, xml: string }>(path)
        setMessage(res.err.code
            ? res.err.msg
            : `分类：${res.data.category || '随机'}`)
        setXml(res.data?.xml || '')
    }

    return (
        <section class="card bg-base-100 shadow-sm">
            <div class="card-body gap-4">
                <h2 class="card-title">RSS 预览</h2>
                <div class="flex flex-wrap items-end gap-2">
                    <label class="form-control min-w-60 flex-1">
                        <span class="label-text">author / 分类</span>
                        <select name="category" class="select select-bordered select-sm" value={category()} onChange={e => setCategory(e.currentTarget.value)}>
                            <option value="">随机分类</option>
                            <For each={props.keys}>
                                {key => <option value={key.name}>{labelOfKey(key)}</option>}
                            </For>
                        </select>
                    </label>
                    <button class="btn btn-primary btn-sm" onClick={handlePreview}>预览</button>
                    <a class="btn btn-sm" href={rssHref()} target="_blank" rel="noreferrer">直链</a>
                </div>
                <Show when={message()}>
                    <div class="text-sm text-base-content/70">{message()}</div>
                </Show>
                <textarea name="rss_xml" class="textarea textarea-bordered h-80 w-full font-mono text-xs" readonly value={xml()} />
            </div>
        </section>
    )
}

import type { AdminState } from '../lib/api'
import { createSignal, For, Show } from 'solid-js'
import { apiFetch, authorLabel } from '../lib/api'

interface Props {
    sites: AdminState['sites']
    authors: AdminState['authors']
    onChange: () => Promise<void>
}

export default function AuthorPanel(props: Props) {
    const [site, setSite] = createSignal(props.sites[0]?.prefix || 'bilibili')
    const [editing, setEditing] = createSignal<{ site: string, uid: string } | null>(null)
    const [uid, setUid] = createSignal('')
    const [name, setName] = createSignal('')
    const [message, setMessage] = createSignal('')
    const [saving, setSaving] = createSignal(false)

    function resetForm() {
        setEditing(null)
        setSite(props.sites[0]?.prefix || 'bilibili')
        setUid('')
        setName('')
    }

    function startEdit(author: AdminState['authors'][number]) {
        setEditing({ site: author.site, uid: author.uid })
        setSite(author.site)
        setUid(author.uid)
        setName(author.name)
        setMessage('')
    }

    async function handleSave(event: SubmitEvent) {
        event.preventDefault()
        setSaving(true)
        const current = editing()
        const next = [
            ...props.authors.filter(a => !(a.site === current?.site && a.uid === current?.uid)),
            {
                site: site(),
                uid: uid().trim(),
                name: name().trim(),
            },
        ]
        const res = await apiFetch<{ count: number }>('authors', {
            method: 'POST',
            body: JSON.stringify({
                site: site(),
                authors: next.map(a => ({ uid: a.uid, name: a.name })),
            }),
        })
        setSaving(false)
        if (res.err.code) {
            setMessage(res.err.msg)
            return
        }
        setMessage('')
        resetForm()
        await props.onChange()
    }

    async function handleRemove(author: AdminState['authors'][number]) {
        const res = await apiFetch(`authors/${author.site}/${author.uid}`, { method: 'DELETE' })
        if (res.err.code) {
            setMessage(res.err.msg)
            return
        }
        const current = editing()
        if (current?.site === author.site && current.uid === author.uid)
            resetForm()
        await props.onChange()
    }

    return (
        <section class="card bg-base-100 shadow-sm">
            <div class="card-body gap-4">
                <h2 class="card-title">author 名单管理</h2>
                <Show when={message()}>
                    <div class="alert alert-error">{message()}</div>
                </Show>
                <form class="flex flex-wrap items-end gap-2" onSubmit={handleSave}>
                    <label class="form-control w-32">
                        <span class="label-text">站点</span>
                        <select name="site" class="select select-bordered select-sm" value={site()} onChange={e => setSite(e.currentTarget.value)}>
                            <For each={props.sites}>
                                {item => <option value={item.prefix}>{item.prefix}</option>}
                            </For>
                        </select>
                    </label>
                    <label class="form-control w-40">
                        <span class="label-text">uid</span>
                        <input name="uid" class="input input-bordered input-sm" value={uid()} onInput={e => setUid(e.currentTarget.value)} />
                    </label>
                    <label class="form-control min-w-40">
                        <span class="label-text">名称</span>
                        <input name="name" class="input input-bordered input-sm" value={name()} onInput={e => setName(e.currentTarget.value)} />
                    </label>
                    <button class="btn btn-primary btn-sm ml-auto" disabled={saving()}>
                        {editing()
                            ? '保存'
                            : '添加'}
                    </button>
                    <Show when={editing()}>
                        <button class="btn btn-ghost btn-sm" onClick={resetForm}>取消</button>
                    </Show>
                </form>
                <div class="overflow-x-auto">
                    <table class="table table-sm">
                        <thead>
                            <tr>
                                <th>author</th>
                                <th>操作</th>
                            </tr>
                        </thead>
                        <tbody>
                            <For each={props.authors}>
                                {author => (
                                    <tr>
                                        <td>{authorLabel(author.site, author.name, author.uid)}</td>
                                        <td class="space-x-2">
                                            <button class="btn btn-ghost btn-xs" onClick={() => startEdit(author)}>编辑</button>
                                            <button class="btn btn-error btn-xs" onClick={() => handleRemove(author)}>删除</button>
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

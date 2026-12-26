import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { pushBack } from '../../app/backStack.js'
import { showToast } from '../base/toastState.js'
import {
  decodeShare,
  importShare,
  useCharacters,
} from '../../services/roleplay/store.js'
import {
  fetchRemoteCards,
  flattenCards,
  filterRemoteCards,
  remoteTagCounts,
  remoteColorOf,
  remoteAuthorCounts,
  readCardsCache,
  type RemoteCard,
} from '../../services/roleplay/remoteCards.js'
import styles from './RemoteCardsSheet.module.css'

/** 角色卡市场：与官网 cards.html 同一套数据与筛选逻辑，点开卡片可一键添加到本地角色库 */
export const RemoteCardsSheet = ({ onClose }: { onClose: () => void }) => {
  const cached = useMemo(() => readCardsCache(), [])
  const [cards, setCards] = useState<RemoteCard[]>(() => (cached.data ? flattenCards(cached.data) : []))
  const [loading, setLoading] = useState(!cached.data)
  const [error, setError] = useState('')
  const [state, setState] = useState<{
    orient: 'all' | 'f' | 'm'
    tag: string
    q: string
    sort: 'hot' | 'new'
    author: string
  }>({
    orient: 'all',
    tag: '',
    q: '',
    sort: 'hot',
    author: '',
  })
  const [openTags, setOpenTags] = useState(false)
  const [tab, setTab] = useState<'cards' | 'creators' | 'tags'>('cards')
  const [cur, setCur] = useState<RemoteCard | null>(null)
  const [added, setAdded] = useState<Set<string>>(new Set())
  const ownCount = useCharacters((s) => s.list.length)

  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  // 详情页和列表页各注册一层返回：返回键先进出详情 → 再关闭市场
  useEffect(() => {
    if (!cur) {
      return undefined
    }
    return pushBack(() => setCur(null))
  }, [cur])
  useEffect(() => pushBack(() => onCloseRef.current()), [])

  useEffect(() => {
    let alive = true
    fetchRemoteCards()
      .then((data) => {
        if (!alive) {
          return
        }
        setCards(flattenCards(data))
        setLoading(false)
      })
      .catch((e) => {
        if (!alive) {
          return
        }
        setLoading(false)
        setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      alive = false
    }
  }, [])

  const filtered = useMemo(() => filterRemoteCards(cards, state), [cards, state])
  const tags = useMemo(
    () => remoteTagCounts(cards.filter((c) => state.orient === 'all' || c.orient === state.orient)),
    [cards, state.orient]
  )
  const shownTags = openTags ? tags : tags.slice(0, 8)
  const authors = useMemo(
    () => remoteAuthorCounts(cards.filter((c) => state.orient === 'all' || c.orient === state.orient)),
    [cards, state.orient]
  )

  const addCard = (c: RemoteCard) => {
    const pack = decodeShare(c.code)
    if (!pack) {
      showToast('导入码解析失败')
      return
    }
    importShare(pack)
    setAdded((prev) => new Set(prev).add(c.name))
    showToast(`已添加角色：${c.name}`)
  }

  const copyCode = async (c: RemoteCard) => {
    try {
      await navigator.clipboard.writeText(c.code)
      showToast('已复制导入代码')
    } catch {
      showToast('复制失败')
    }
  }

  if (cur) {
    return createPortal(
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
          <div className={styles.head}>
            <button type="button" className={styles.back} onClick={() => setCur(null)}>‹</button>
            <span className={styles.title}>{cur.name}</span>
            <button type="button" className={styles.close} onClick={onClose}>×</button>
          </div>
          <div className={styles.body}>
            <div className={styles.detailHead}>
              <span className={styles.avatar} style={{ background: remoteColorOf(cur.name) }}>{cur.name.slice(0, 1)}</span>
              <div className={styles.detailTitle}>
                <div className={styles.name}>{cur.name}</div>
                <div className={styles.detailSub}>{cur.title ? `${cur.title} · ` : ''}{cur.tagline}</div>
              </div>
            </div>
            <div className={styles.pills}>
              <span className={styles.pill}>{cur.orient === 'f' ? '女性向' : '男性向'}</span>
              {(cur.tags || []).map((tg) => <span key={tg} className={styles.miniTag}>{tg}</span>)}
            </div>
            <div className={styles.block}><div className={styles.label}>人设设定</div><div className={styles.content}>{cur.persona}</div></div>
            <div className={styles.block}><div className={styles.label}>开场白</div><div className={styles.content}>{cur.greeting}</div></div>
            <div className={styles.block}><div className={styles.label}>说话风格</div><div className={styles.content}>{cur.style}</div></div>
            <div className={styles.block}><div className={styles.label}>永久记忆</div><div className={styles.content}>{cur.memory}</div></div>
            <div className={styles.block}>
              <div className={styles.label}>作者与版权</div>
              <div className={styles.content}>
                <div>作者：{cur.author || '佚名'}</div>
                {cur.source ? (
                  <div>
                    来源：
                    <a
                      className={styles.sourceLink}
                      href={cur.source}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {cur.source}
                    </a>
                  </div>
                ) : null}
                <div>许可：{cur.license || 'MIT'}</div>
              </div>
            </div>
          </div>
          <div className={styles.actions}>
            <button type="button" className={styles.btnGhost} onClick={() => copyCode(cur)}>复制导入代码</button>
            <button
              type="button"
              className={styles.btnPrimary}
              disabled={added.has(cur.name)}
              onClick={() => addCard(cur)}
            >
              {added.has(cur.name) ? '已添加' : '添加到我的角色'}
            </button>
          </div>
        </div>
      </div>,
      document.body
    )
  }

  const q = state.q.trim().toLowerCase()
  const creatorList = authors.filter((a) => !q || a.name.toLowerCase().includes(q))
  const tagList = tags.filter((tg) => !q || tg.toLowerCase().includes(q))
  return createPortal(
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
        <div className={styles.head}>
          <span className={styles.title}>角色卡市场</span>
          <button type="button" className={styles.close} onClick={onClose}>×</button>
        </div>
        <div className={styles.searchBar}>
          <input
            className={styles.searchInput}
            type="search"
            value={state.q}
            placeholder={
              tab === 'cards' ? '搜索角色名、设定…' : tab === 'creators' ? '搜索创作者…' : '搜索标签…'
            }
            onChange={(e) => setState((s) => ({ ...s, q: e.target.value }))}
          />
        </div>
        <div className={styles.segs}>
          {([['cards', '角色卡'], ['creators', '创作者'], ['tags', '标签']] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={tab === k ? `${styles.seg} ${styles.segOn}` : styles.seg}
              onClick={() => {
                setTab(k)
                setState((s) => ({ ...s, q: k === 'cards' ? s.q : '', tag: k === 'cards' ? s.tag : '' }))
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'cards' ? (
          <>
            <div className={styles.segs}>
              {([['all', '全部'], ['f', '女性向'], ['m', '男性向']] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className={state.orient === k ? `${styles.seg} ${styles.segOn}` : styles.seg}
                  onClick={() => setState((s) => ({ ...s, orient: k, tag: '' }))}
                >
                  {label}
                </button>
              ))}
            </div>
            {tags.length > 0 && state.author === '' ? (
              <div className={styles.tags}>
                {shownTags.map((tg) => (
                  <button
                    key={tg}
                    type="button"
                    className={state.tag === tg ? `${styles.tag} ${styles.tagOn}` : styles.tag}
                    onClick={() => setState((s) => ({ ...s, tag: s.tag === tg ? '' : tg }))}
                  >
                    {tg}
                  </button>
                ))}
                {tags.length > 8 ? (
                  <button type="button" className={styles.tag} onClick={() => setOpenTags((v) => !v)}>
                    {openTags ? '收起' : '全部分类'}
                  </button>
                ) : null}
              </div>
            ) : null}
            <div className={styles.creatorRow}>
              <button
                type="button"
                className={state.author ? `${styles.creatorBtn} ${styles.creatorBtnOn}` : styles.creatorBtn}
                onClick={() => setTab('creators')}
              >
                {state.author ? `创作者：${state.author}` : '创作者'}
              </button>
              {state.author ? (
                <button
                  type="button"
                  className={styles.creatorClear}
                  onClick={() => setState((s) => ({ ...s, author: '' }))}
                >
                  取消筛选
                </button>
              ) : null}
            </div>
            <div className={styles.submitHint}>
              投稿角色卡：联系 3645017634@qq.com（注明作者署名与来源链接）
            </div>
            <div className={styles.resultInfo}>
              {state.q || state.tag || state.author || state.orient !== 'all'
                ? `找到 ${filtered.length} 个角色`
                : `共 ${filtered.length} 个角色 · 已拥有 ${ownCount} 个`}
            </div>
            <div className={styles.list}>
              {loading ? <div className={styles.empty}>正在加载角色卡…</div> : null}
              {!loading && error ? (
                <div className={styles.empty}>
                  角色卡加载失败：{error}
                  <br />
                  <button type="button" className={styles.tag} onClick={() => window.location.reload()}>重新加载</button>
                </div>
              ) : null}
              {!loading && !error && filtered.length === 0 ? (
                <div className={styles.empty}>没有找到匹配的角色</div>
              ) : null}
              {!loading && !error && filtered.map((c) => (
                <button key={c._i} type="button" className={styles.card} onClick={() => setCur(c)}>
                  <span className={styles.avatar} style={{ background: remoteColorOf(c.name) }}>{c.name.slice(0, 1)}</span>
                  <span className={styles.cardMain}>
                    <span className={styles.cardTop}>
                      <span className={styles.name}>{c.name}</span>
                      <span className={styles.pill}>{c.orient === 'f' ? '女性向' : '男性向'}</span>
                      {added.has(c.name) ? <span className={styles.addedBadge}>已添加</span> : null}
                    </span>
                    <span className={styles.cardTag}>{c.tagline}</span>
                    <span className={styles.cardTags}>
                      {(c.tags || []).slice(0, 4).map((tg) => <span key={tg} className={styles.miniTag}>{tg}</span>)}
                    </span>
                    <span className={styles.cardAuthor}>{c.author || '佚名'}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : null}

        {tab === 'creators' ? (
          <div className={styles.list}>
            {creatorList.length === 0 ? <div className={styles.empty}>没有找到匹配的创作者</div> : null}
            {creatorList.map((a) => (
              <button
                key={a.name}
                type="button"
                className={styles.creatorItem}
                onClick={() => {
                  setState((s) => ({ ...s, author: s.author === a.name ? '' : a.name, orient: 'all', tag: '' }))
                  setTab('cards')
                }}
              >
                <span className={styles.creatorAvatar}>{(a.name || '佚').slice(0, 1)}</span>
                <span className={styles.creatorName}>{a.name}</span>
                <span className={styles.creatorCount}>{a.count} 个角色</span>
              </button>
            ))}
          </div>
        ) : null}

        {tab === 'tags' ? (
          <div className={styles.list}>
            {tagList.length === 0 ? <div className={styles.empty}>没有找到匹配的标签</div> : null}
            {tagList.map((tg) => (
              <button
                key={tg}
                type="button"
                className={styles.creatorItem}
                onClick={() => {
                  setState((s) => ({ ...s, tag: tg, author: '', orient: 'all' }))
                  setTab('cards')
                }}
              >
                <span className={styles.creatorName}>#{tg}</span>
                <span className={styles.creatorCount}>{cards.filter((c) => (c.tags || []).includes(tg)).length} 个角色</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  )
}

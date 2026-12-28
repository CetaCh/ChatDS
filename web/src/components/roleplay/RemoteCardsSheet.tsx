import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { pushBack } from '../../app/backStack.js'
import { showToast } from '../base/toastState.js'
import {
  decodeShare,
  importShare,
  useCharacters,
} from '../../services/roleplay/store.js'
import { useChatStore } from '../../services/chat/store.js'
import { buildInterestProfile, recommendCards } from '../../services/roleplay/recommendCards.js'
import {
  fetchRemoteCardsVersion,
  cachedCardsVersion,
  downloadRemoteCards,
  flattenCards,
  filterRemoteCards,
  remoteTagCounts,
  remoteColorOf,
  remoteAuthorCounts,
  readCardsCache,
  type RemoteCard,
} from '../../services/roleplay/remoteCards.js'
import styles from './RemoteCardsSheet.module.css'

/** 卡片高度估算：带作者行的卡更高，给 content-visibility 一个接近实际的占位高度 */
const cellClass = (c: RemoteCard) =>
  typeof c.author === 'string' && c.author.length > 0
    ? `${styles.card} ${styles.cvCellTall}`
    : `${styles.card} ${styles.cvCell}`

/** 角色卡市场：与官网 cards.html 同一套数据与筛选逻辑，点开卡片可一键添加到本地角色库 */
export const RemoteCardsSheet = ({ onClose }: { onClose: () => void }) => {
  const cached = useMemo(() => readCardsCache(), [])
  const [cards, setCards] = useState<RemoteCard[]>(() => (cached.data ? flattenCards(cached.data) : []))
  const [loading, setLoading] = useState(!cached.data)
  /** 顶部小进度条：检查版本 / 更新中 */
  const [progress, setProgress] = useState<'idle' | 'checking' | 'updating'>('idle')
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
  const [tab, setTab] = useState<'recommend' | 'cards' | 'creators' | 'tags'>('cards')
  const [creatorHome, setCreatorHome] = useState<string | null>(null)
  const [submitOpen, setSubmitOpen] = useState(false)
  const [cur, setCur] = useState<RemoteCard | null>(null)
  const listScrollRef = useRef<number>(0)
  const listElRef = useRef<HTMLDivElement | null>(null)
  const [added, setAdded] = useState<Set<string>>(new Set())
  const ownCount = useCharacters((s) => s.list.length)

  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  // 从详情/作者主页返回列表时恢复之前的滚动位置（切 tab 不需要恢复）
  const inListView = !cur && !creatorHome
  const prevInListView = useRef(inListView)
  useEffect(() => {
    const was = prevInListView.current
    prevInListView.current = inListView
    if (!inListView || was) return
    const el = listElRef.current
    if (el && listScrollRef.current > 0) {
      requestAnimationFrame(() => {
        el.scrollTop = listScrollRef.current
      })
    }
  }, [inListView])
  // 详情页和列表页各注册一层返回：返回键先进出详情 → 再关闭市场
  useEffect(() => {
    if (!cur) {
      return undefined
    }
    return pushBack(() => setCur(null))
  }, [cur])
  useEffect(() => {
    if (!creatorHome) {
      return undefined
    }
    return pushBack(() => setCreatorHome(null))
  }, [creatorHome])
  useEffect(() => pushBack(() => onCloseRef.current()), [])

  useEffect(() => {
    let alive = true
    const run = async () => {
      setProgress('checking')
      try {
        // 1) 先查远程版本号
        const ver = await fetchRemoteCardsVersion()
        if (!alive) {
          return
        }
        const localVer = cachedCardsVersion()
        const hasCache = cached.data !== null
        if (cached.data && localVer === ver) {
          // 版本没变：直接用缓存，不下载
          setCards(flattenCards(cached.data))
          setLoading(false)
          setProgress('idle')
          return
        }
        // 2) 有新版本（或没有缓存）：下载 cards.json
        setProgress('updating')
        const res = await downloadRemoteCards(ver)
        if (!alive) {
          return
        }
        setCards(flattenCards(res.data))
        setLoading(false)
        setProgress('idle')
        if (hasCache) {
          const delta = res.countDelta
          showToast(
            delta > 0
              ? `角色卡已更新，新增 ${delta} 张`
              : delta < 0
                ? `角色卡已更新，减少 ${-delta} 张`
                : '角色卡已更新'
          )
        }
      } catch (e) {
        if (!alive) {
          return
        }
        setLoading(false)
        setProgress('idle')
        if (!cached.data) {
          setError(e instanceof Error ? e.message : String(e))
        }
      }
    }
    void run()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = useMemo(() => filterRemoteCards(cards, state), [cards, state])
  const tags = useMemo(
    () => remoteTagCounts(cards.filter((c) => state.orient === 'all' || c.orient === state.orient)),
    [cards, state.orient]
  )
  const authors = useMemo(
    () => remoteAuthorCounts(cards.filter((c) => state.orient === 'all' || c.orient === state.orient)),
    [cards, state.orient]
  )

  const ownChars = useCharacters((s) => s.list)
  const sessions = useChatStore((s) => s.sessions)
  const profile = useMemo(() => {
    const ownedTexts = ownChars.map((c) => `${c.name} ${c.tagline} ${c.persona}`)
    const sessionTexts = sessions.map((s) => s.title || '').filter(Boolean)
    return buildInterestProfile({ ownedTexts, sessionTexts })
  }, [ownChars, sessions])
  const recommended = useMemo(() => recommendCards(cards, profile), [cards, profile])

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

  // 创作者主页：显示该作者的信息与他的全部角色（详情页优先）
  if (creatorHome && !cur) {
    const list = cards.filter((c) => (c.author || '佚名') === creatorHome)
    return createPortal(
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
          <div className={styles.head}>
            <button type="button" className={styles.back} onClick={() => setCreatorHome(null)}>‹</button>
            <span className={styles.title}>{creatorHome}</span>
            <button type="button" className={styles.close} onClick={onClose}>×</button>
          </div>
          <div key={`winner-${creatorHome}`} className={styles.viewBody}>
          <div className={styles.resultInfo}>创作者主页 · 共 {list.length} 个角色</div>
          <div className={styles.list} ref={listElRef} onScroll={(e) => { listScrollRef.current = (e.target as HTMLDivElement).scrollTop }}>
            {list.length === 0 ? <div className={styles.empty}>这位创作者还没有角色</div> : null}
            {list.map((c) => (
              <button key={c._i} type="button" className={cellClass(c)} onClick={() => setCur(c)}>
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
                </span>
              </button>
            ))}
          </div>
          </div>
        </div>
      </div>,
      document.body
    )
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
          <div key={`card-${cur._i ?? cur.name}`} className={styles.viewBody}>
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
                <div>许可：{cur.license || '未标注'}</div>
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
        <div key={`list-${tab}`} className={styles.viewBody}>
        {progress !== 'idle' ? (
          <div className={styles.progressBar} role="status" aria-live="polite">
            <div className={styles.progressTrack}>
              <div className={progress === 'checking' ? styles.progressCheck : styles.progressUpdate} />
            </div>
            <span className={styles.progressText}>
              {progress === 'checking' ? '正在检查更新…' : '正在更新…'}
            </span>
          </div>
        ) : null}
        <div className={styles.searchBar}>
          <input
            className={styles.searchInput}
            type="search"
            value={state.q}
            placeholder={
              tab === 'cards'
                ? '搜索角色名、设定…'
                : tab === 'creators'
                  ? '搜索创作者…'
                  : tab === 'tags'
                    ? '搜索标签…'
                    : '在推荐里搜索…'
            }
            onChange={(e) => setState((s) => ({ ...s, q: e.target.value }))}
          />
        </div>
        <div className={styles.segs}>
          {([['recommend', '推荐'], ['cards', '角色卡'], ['creators', '创作者'], ['tags', '标签']] as const).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={tab === k ? `${styles.seg} ${styles.segOn}` : styles.seg}
              onClick={() => {
                listScrollRef.current = 0
                setTab(k)
                setState((s) => ({ ...s, q: k === 'cards' ? s.q : '', tag: k === 'cards' ? s.tag : '' }))
                requestAnimationFrame(() => {
                  if (listElRef.current) listElRef.current.scrollTop = 0
                })
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 'recommend' ? (
          <div className={styles.list} ref={listElRef} onScroll={(e) => { listScrollRef.current = (e.target as HTMLDivElement).scrollTop }}>
            {profile.sources.length > 0 ? (
              <div className={styles.recommendHint}>
                基于{profile.sources.join('、')}推荐
              </div>
            ) : null}
            {recommended.length === 0 ? (
              <div className={styles.empty}>
                还没有足够的偏好信息，先去和角色聊几句，或添加几个角色卡吧
              </div>
            ) : null}
            {recommended.map((c) => (
              <button key={c._i} type="button" className={cellClass(c)} onClick={() => setCur(c)}>
                <span className={styles.avatar} style={{ background: remoteColorOf(c.name) }}>{c.name.slice(0, 1)}</span>
                <span className={styles.cardMain}>
                  <span className={styles.cardTop}>
                    <span className={styles.name}>{c.name}</span>
                    <span className={styles.pill}>{c.orient === 'f' ? '女性向' : '男性向'}</span>
                  </span>
                  <span className={styles.cardTag}>{c.tagline}</span>
                  <span className={styles.cardTags}>
                    {(c.tags || []).slice(0, 4).map((tg) => <span key={tg} className={styles.miniTag}>{tg}</span>)}
                  </span>
                  <span className={styles.cardAuthor}>
                    {c.author || '佚名'}
                    {c.license && c.license !== 'MIT' ? ` · ${c.license}` : ''}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {tab === 'cards' ? (
          <>
            <div className={styles.filterRow}>
              {([['all', '全部'], ['f', '女性向'], ['m', '男性向']] as const).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className={state.orient === k ? `${styles.tag} ${styles.tagOn}` : styles.tag}
                  onClick={() => setState((s) => ({ ...s, orient: k }))}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                className={state.author ? `${styles.tag} ${styles.tagOn}` : styles.tag}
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
              <button type="button" className={styles.submitBtn} onClick={() => setSubmitOpen(true)}>
                投稿
              </button>
            </div>
            <div className={styles.resultInfo}>
              {state.q || state.tag || state.author || state.orient !== 'all'
                ? `找到 ${filtered.length} 个角色`
                : `共 ${filtered.length} 个角色 · 已拥有 ${ownCount} 个`}
            </div>
            <div className={styles.list} ref={listElRef} onScroll={(e) => { listScrollRef.current = (e.target as HTMLDivElement).scrollTop }}>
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
                <button key={c._i} type="button" className={cellClass(c)} onClick={() => setCur(c)}>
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
                    <span className={styles.cardAuthor}>
                    {c.author || '佚名'}
                    {c.license && c.license !== 'MIT' ? ` · ${c.license}` : ''}
                  </span>
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : null}

        {tab === 'creators' ? (
          <div className={styles.list} ref={listElRef} onScroll={(e) => { listScrollRef.current = (e.target as HTMLDivElement).scrollTop }}>
            {creatorList.length === 0 ? <div className={styles.empty}>没有找到匹配的创作者</div> : null}
            {creatorList.map((a) => (
              <button
                key={a.name}
                type="button"
                className={styles.creatorItem}
                onClick={() => {
                  setCreatorHome(a.name)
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
          <div className={styles.list} ref={listElRef} onScroll={(e) => { listScrollRef.current = (e.target as HTMLDivElement).scrollTop }}>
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
      {submitOpen ? (
        <div className={styles.submitOverlay} onClick={() => setSubmitOpen(false)}>
          <div className={styles.submitDialog} onClick={(e) => e.stopPropagation()}>
            <div className={styles.submitTitle}>投稿角色卡</div>
            <div className={styles.submitText}>
              欢迎投稿角色卡。请发送邮件至
              <a className={styles.submitMail} href="mailto:3645017634@qq.com">3645017634@qq.com</a>
              ，并注明：
            </div>
            <div className={styles.submitList}>
              <div>· 角色卡名称</div>
              <div>· 作者署名</div>
              <div>· 来源链接（如有）</div>
            </div>
            <button type="button" className={styles.submitClose} onClick={() => setSubmitOpen(false)}>
              知道了
            </button>
          </div>
        </div>
      ) : null}
      </div>
    </div>,
    document.body
  )
}

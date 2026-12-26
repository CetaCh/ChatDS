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
  fetchRemoteCards,
  flattenCards,
  filterRemoteCards,
  remoteTagCounts,
  remoteColorOf,
  remoteAuthorCounts,
  readCardsCache,
  type RemoteCard,
} from '../../services/roleplay/remoteCards.js'
import {
  fetchOccCards,
  fetchOccCardData,
  occCardToCharacter,
  occCardImageUrl,
  type OccCard,
  type OccCardData,
} from '../../services/roleplay/occCards.js'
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
  const [tab, setTab] = useState<'recommend' | 'cards' | 'creators' | 'tags'>('cards')
  const [source, setSource] = useState<'own' | 'occ'>('own')
  const [occCards, setOccCards] = useState<OccCard[]>([])
  const [occLoading, setOccLoading] = useState(false)
  const [occError, setOccError] = useState('')
  const [occCur, setOccCur] = useState<OccCard | null>(null)
  const [occDetail, setOccDetail] = useState<OccCardData | null>(null)
  const [submitOpen, setSubmitOpen] = useState(false)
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
      .then((res) => {
        if (!alive) {
          return
        }
        setCards(flattenCards(res.data))
        setLoading(false)
        if (res.updated) {
          const delta = res.countDelta
          showToast(
            delta > 0
              ? `角色卡已更新，新增 ${delta} 张`
              : delta < 0
                ? `角色卡已更新，减少 ${-delta} 张`
                : '角色卡已更新'
          )
        }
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

  // OCC 源：切换到该来源时按需加载
  useEffect(() => {
    if (source !== 'occ' || occCards.length > 0) {
      return undefined
    }
    let alive = true
    setOccLoading(true)
    fetchOccCards()
      .then((list) => {
        if (!alive) {
          return
        }
        setOccCards(list)
        setOccLoading(false)
      })
      .catch((e) => {
        if (!alive) {
          return
        }
        setOccLoading(false)
        setOccError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      alive = false
    }
  }, [source, occCards.length])

  const occFiltered = useMemo(() => {
    const q = state.q.trim().toLowerCase()
    return occCards.filter((c) => {
      if (!q) {
        return true
      }
      const hay = [c.name, c.author || '', c.summary, c.world || '', (c.tags || []).join(' ')]
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [occCards, state.q])

  const openOccCard = async (c: OccCard) => {
    setOccCur(c)
    setOccDetail(null)
    const data = await fetchOccCardData(c)
    setOccDetail(data)
  }

  const addOccCard = async (c: OccCard) => {
    const data = occDetail ?? (await fetchOccCardData(c))
    if (!data) {
      showToast('解析角色卡数据失败')
      return
    }
    const char = occCardToCharacter(data, c.name)
    importShare({ v: 1, type: 'char', chars: [{ ...char, id: 'occ-' + c.id }] })
    setAdded((prev) => new Set(prev).add('occ:' + c.id))
    showToast(`已添加角色：${char.name}`)
  }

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

  if (occCur) {
    const d = occDetail
    return createPortal(
      <div className={styles.overlay} onClick={onClose}>
        <div className={styles.sheet} onClick={(e) => e.stopPropagation()}>
          <div className={styles.head}>
            <button type="button" className={styles.back} onClick={() => setOccCur(null)}>‹</button>
            <span className={styles.title}>{occCur.name}</span>
            <button type="button" className={styles.close} onClick={onClose}>×</button>
          </div>
          <div className={styles.body}>
            <div className={styles.detailHead}>
              <span className={styles.avatar} style={{ background: remoteColorOf(occCur.name) }}>{occCur.name.slice(0, 1)}</span>
              <div className={styles.detailTitle}>
                <div className={styles.name}>{occCur.name}</div>
                <div className={styles.detailSub}>{occCur.summary}</div>
              </div>
            </div>
            <div className={styles.pills}>
              {occCur.world ? <span className={styles.pill}>{occCur.world}</span> : null}
              {(occCur.tags || []).map((tg) => <span key={tg} className={styles.miniTag}>{tg}</span>)}
            </div>
            {d ? (
              <>
                <div className={styles.block}>
                  <div className={styles.label}>人设设定</div>
                  <div className={styles.content}>{d.description || '（无）'}</div>
                </div>
                {d.personality ? (
                  <div className={styles.block}>
                    <div className={styles.label}>性格</div>
                    <div className={styles.content}>{d.personality}</div>
                  </div>
                ) : null}
                {d.scenario ? (
                  <div className={styles.block}>
                    <div className={styles.label}>场景</div>
                    <div className={styles.content}>{d.scenario}</div>
                  </div>
                ) : null}
                {d.first_mes ? (
                  <div className={styles.block}>
                    <div className={styles.label}>开场白</div>
                    <div className={styles.content}>{d.first_mes}</div>
                  </div>
                ) : null}
              </>
            ) : (
              <div className={styles.empty}>正在解析角色卡数据…</div>
            )}
            <div className={styles.block}>
              <div className={styles.label}>作者与版权</div>
              <div className={styles.content}>
                <div>作者：{occCur.author || '佚名'}</div>
                <div>许可：{occCur.license || 'CC BY-SA 4.0'}</div>
              </div>
            </div>
          </div>
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.btnPrimary}
              disabled={added.has('occ:' + occCur.id)}
              onClick={() => void addOccCard(occCur)}
            >
              {added.has('occ:' + occCur.id) ? '已添加' : '添加到我的角色'}
            </button>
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
                setTab(k)
                setState((s) => ({ ...s, q: k === 'cards' ? s.q : '', tag: k === 'cards' ? s.tag : '' }))
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.sourceRow}>
          <button
            type="button"
            className={source === 'own' ? `${styles.tag} ${styles.tagOn}` : styles.tag}
            onClick={() => setSource('own')}
          >
            本站角色卡
          </button>
          <button
            type="button"
            className={source === 'occ' ? `${styles.tag} ${styles.tagOn}` : styles.tag}
            onClick={() => setSource('occ')}
          >
            Open Character Cards
          </button>
        </div>

        {tab === 'recommend' ? (
          <div className={styles.list}>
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
              <button key={c._i} type="button" className={styles.card} onClick={() => setCur(c)}>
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
                  <span className={styles.cardAuthor}>{c.author || '佚名'}</span>
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {tab === 'cards' && source === 'occ' ? (
          <div className={styles.list}>
            {occLoading ? <div className={styles.empty}>正在加载角色卡…</div> : null}
            {occError ? (
              <div className={styles.empty}>
                加载失败：{occError}
                <br />
                <button type="button" className={styles.tag} onClick={() => window.location.reload()}>重新加载</button>
              </div>
            ) : null}
            {!occLoading && !occError && occFiltered.length === 0 ? (
              <div className={styles.empty}>没有找到匹配的角色</div>
            ) : null}
            {occFiltered.map((c) => (
              <button key={c.id} type="button" className={styles.card} onClick={() => void openOccCard(c)}>
                <span className={styles.avatar} style={{ background: remoteColorOf(c.name) }}>{c.name.slice(0, 1)}</span>
                <span className={styles.cardMain}>
                  <span className={styles.cardTop}>
                    <span className={styles.name}>{c.name}</span>
                    {c.world ? <span className={styles.pill}>{c.world}</span> : null}
                    {added.has('occ:' + c.id) ? <span className={styles.addedBadge}>已添加</span> : null}
                  </span>
                  <span className={styles.cardTag}>{c.summary}</span>
                  <span className={styles.cardTags}>
                    {(c.tags || []).slice(0, 4).map((tg) => <span key={tg} className={styles.miniTag}>{tg}</span>)}
                  </span>
                  <span className={styles.cardAuthor}>{c.author || '佚名'} · {c.license || 'CC BY-SA 4.0'}</span>
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {tab === 'cards' && source === 'own' ? (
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
    </div>,
    document.body
  )
}

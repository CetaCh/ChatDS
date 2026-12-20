import { useEffect, useMemo, useRef, useState } from 'react'
import clsx from 'clsx'
import { useTranslate } from '../../i18n/index.js'
import { pushBack } from '../../app/backStack.js'
import { Button } from '../base/Button.js'
import { showToast } from '../base/toastState.js'
import styles from './HelpPage.module.css'

/** 文档数据与版本号地址：经 gh-proxy 走 GitHub Pages（国内直连 GitHub 常超时）。先查 docver.txt，版本没变就用本地缓存 */
const GH_DOC_BASE = 'https://gh-proxy.com/https://raw.githubusercontent.com/CetaCh/ChatDS/main/'
const DOC_JSON = GH_DOC_BASE + 'doc.json'
const DOC_VER = GH_DOC_BASE + 'docver.txt'
const DOC_CACHE_KEY = 'chat-demo:doc:json'
const DOC_VER_KEY = 'chat-demo:doc:ver'

type QaItem = { q: string; a: string; section?: string; id: string }
type DocBlock =
  | { type: 'p' | 'h2'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'code'; text: string }
  | { type: 'imgs'; imgs: string[] }
  | { type: 'qa'; items: QaItem[] }
  | { type: 'tutorials'; items: { title: string; img?: string; steps: [string, string][] }[] }
type DocSection = { id: string; title: string; blocks: DocBlock[] }
type DocData = { title: string; version: string; sections: DocSection[] }

/** 搜索关键词同义词扩展（与网页文档一致） */
const SYNONYMS: Record<string, string[]> = {
  显示: ['外观', '主题', '界面', '深色', '浅色', '字体'],
  外观: ['显示', '主题', '深色', '浅色', '字体'],
  深色: ['外观', '主题', '显示'],
  浅色: ['外观', '主题', '显示'],
  字体: ['外观', '字号'],
  主题: ['外观', '显示', '深色', '浅色'],
  导入: ['导入对话', '备份', 'zip', '导入角色卡'],
  导出: ['备份', '保存', 'zip'],
  备份: ['导出', '导入', 'zip'],
  角色: ['角色卡', '人设', '头像', '分享'],
  语音: ['按住说话', '录音', '麦克风', '朗读'],
  朗读: ['语音', '音色', '喇叭'],
  模型: ['服务商', 'API', '切换模型', '获取模型'],
  密钥: ['key', 'api', '服务商'],
  上传: ['附件', '图片', '文件'],
  图片: ['上传', '附件'],
  设置: ['配置', '选项'],
  删除: ['清理', '清空'],
  上下文: ['上下文上限', 'token', '圆环', '压缩'],
  turbo: ['指令', '能力', '特效', '控件'],
  控件: ['滑块', '下拉', '评分', '输入框', '开关'],
}

const expandTerms = (q: string): string[] => {
  const lc = q.trim().toLowerCase()
  if (!lc) return []
  const out = new Set<string>([lc])
  for (const key of Object.keys(SYNONYMS)) {
    if (lc.includes(key.toLowerCase())) {
      SYNONYMS[key].forEach((t) => out.add(t.toLowerCase()))
    }
  }
  lc.split(/[\s,，。.!?？、;；:：]+/).forEach((t) => {
    if (t) out.add(t)
  })
  return Array.from(out)
}

const scoreItem = (item: QaItem, terms: string[]): number => {
  const text = `${item.q} ${item.a}`.toLowerCase()
  const title = item.q.toLowerCase()
  let s = 0
  for (const t of terms) {
    if (text.includes(t)) s += 1
    if (title.includes(t)) s += 2
  }
  return s
}

/** 高亮命中关键词 */
const Highlight = ({ text, terms }: { text: string; terms: string[] }) => {
  const raw = typeof text === 'string' ? text : text == null ? '' : String(text)
  if (!terms.length) return <>{raw}</>
  const ts = terms.filter(Boolean).sort((a, b) => b.length - a.length)
  if (!ts.length) return <>{raw}</>
  const re = new RegExp(`(${ts.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  const parts = raw.split(re)
  return (
    <>
      {parts.map((p, i) => {
        const low = p.toLowerCase()
        return ts.includes(low) ? (
          <mark key={i} className={styles.mark}>{p}</mark>
        ) : (
          <span key={i}>{p}</span>
        )
      })}
    </>
  )
}

/** 帮助与反馈：原生界面风格的应用内帮助页（数据来自 doc.json） */
export const HelpPage = ({ onBack }: { onBack: () => void }) => {
  const t = useTranslate()
  const [doc, setDoc] = useState<DocData | null>(null)
  const [loadErr, setLoadErr] = useState(false)
  const [sectionId, setSectionId] = useState('help')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [openIds, setOpenIds] = useState<Set<string>>(new Set())
  const [tocOpen, setTocOpen] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)
  const PER = 30

  // 返回键：先关目录抽屉，再返回设置
  useEffect(() => {
    return pushBack(() => {
      if (tocOpen) {
        setTocOpen(false)
        return true as unknown as void
      }
      onBack()
    })
  }, [tocOpen, onBack])

  // 加载文档数据：先请求 docver.txt 对比版本号；没变就用本地缓存，变了再下载 doc.json 并更新缓存
  useEffect(() => {
    let alive = true
    const readCache = (): { ver: string | null; data: DocData | null } => {
      try {
        return {
          ver: localStorage.getItem(DOC_VER_KEY),
          data: JSON.parse(localStorage.getItem(DOC_CACHE_KEY) || 'null') as DocData | null,
        }
      } catch {
        return { ver: null, data: null }
      }
    }
    const useCacheFirst = (): boolean => {
      const c = readCache()
      if (c.data) {
        setDoc(c.data)
        return true
      }
      return false
    }
    const fetchText = (url: string) =>
      fetch(url, { cache: 'no-store' }).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.text()
      })
    const fetchDoc = () =>
      fetch(DOC_JSON, { cache: 'no-store' }).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json() as Promise<DocData>
      })

    ;(async () => {
      // 先展示本地缓存（如果有），避免白屏
      const hadCache = useCacheFirst()
      try {
        const ver = (await fetchText(DOC_VER)).trim()
        const cachedVer = readCache().ver
        if (hadCache && cachedVer && cachedVer === ver) {
          // 版本没变：直接用缓存，不下载 doc.json
          return
        }
        // 版本变了或没有缓存：下载完整 doc.json 并更新缓存
        const data = await fetchDoc()
        if (!alive) return
        setDoc(data)
        try {
          localStorage.setItem(DOC_CACHE_KEY, JSON.stringify(data))
          localStorage.setItem(DOC_VER_KEY, ver)
        } catch {
          /* 存储满时忽略，下次再试 */
        }
      } catch {
        // 网络失败：有缓存就用缓存，没有才报错
        if (alive && !hadCache) setLoadErr(true)
      }
    })()

    return () => {
      alive = false
    }
  }, [])

  const terms = useMemo(() => expandTerms(query), [query])

  const section = doc?.sections.find((s) => s.id === sectionId) ?? doc?.sections[0]

  /** 搜索：跨全部分区搜索 Q&A 与说明文字 */
  const searchResults = useMemo(() => {
    if (!doc || !query.trim()) return null
    const out: { item?: QaItem; sectionTitle: string; text?: string }[] = []
    for (const sec of doc.sections) {
      for (const b of sec.blocks) {
        if (b.type === 'qa') {
          for (const it of b.items) {
            if (scoreItem(it, terms) > 0) out.push({ item: it, sectionTitle: sec.title })
          }
        } else if (b.type === 'p' || b.type === 'h2' || b.type === 'ul' || b.type === 'code') {
          const text = b.type === 'ul' ? b.items.join(' ') : b.text
          const tl = text.toLowerCase()
          if (terms.some((t) => tl.includes(t))) out.push({ sectionTitle: sec.title, text })
        } else if (b.type === 'tutorials') {
          for (const t of b.items) {
            const text = `${t.title} ${t.steps.map((s) => s[0] + ' ' + s[1]).join(' ')}`
            if (terms.some((tm) => text.toLowerCase().includes(tm))) out.push({ sectionTitle: sec.title, text })
          }
        }
      }
    }
    return out
  }, [doc, query, terms])

  const closeDoc = () => {
    onBack()
  }

  if (loadErr) {
    return (
      <div className={styles.page}>
        <div className={styles.empty}>{t('helpLoadFailed')}</div>
        <Button variant="outlined" size="m" onClick={closeDoc}>{t('setBack')}</Button>
      </div>
    )
  }

  if (!doc) {
    return (
      <div className={styles.page}>
        <div className={styles.empty}>{t('helpLoading')}</div>
      </div>
    )
  }

  const renderSection = (sec: DocSection) => {
    if (sec.id === 'help') {
      const qaBlock = sec.blocks.find((b): b is Extract<DocBlock, { type: 'qa' }> => b.type === 'qa')
      const all = qaBlock?.items ?? []
      const shown = searchResults ? searchResults.slice(0, 60) : all
      const total = searchResults ? searchResults.length : all.length
      const pages = Math.max(1, Math.ceil((searchResults ? 60 : all.length) / PER))
      const safePage = Math.min(page, pages)
      const slice = searchResults ? shown.slice((safePage - 1) * PER, safePage * PER) : all.slice((safePage - 1) * PER, safePage * PER)
      return (
        <>
          {query.trim() ? (
            <div className={styles.resultHead}>
              {t('helpSearchCount', { count: String(total) })}
              {total > 60 ? '（' + t('helpSearchLimit') + '）' : ''}
            </div>
          ) : null}
          {slice.map((entry) => {
            const it = 'item' in entry && entry.item ? entry.item : null
            const id = it?.id ?? `${entry.sectionTitle}-${entry.text?.slice(0, 12)}`
            const open = openIds.has(id)
            return (
              <div key={id} className={styles.qaItem}>
                <button
                  type="button"
                  className={styles.qaQ}
                  onClick={() =>
                    setOpenIds((prev) => {
                      const next = new Set(prev)
                      if (next.has(id)) next.delete(id)
                      else next.add(id)
                      return next
                    })
                  }
                >
                  <span className={styles.qMark}>问</span>
                  <span className={styles.qText}>
                    {it ? <Highlight text={it.q} terms={terms} /> : <Highlight text={(entry.text ?? '').slice(0, 60)} terms={terms} />}
                  </span>
                  <span className={styles.qSection}>{it?.section || entry.sectionTitle}</span>
                </button>
                {open ? (
                  <div className={styles.qaA}>
                    {it ? <Highlight text={it.a} terms={terms} /> : <Highlight text={entry.text ?? ''} terms={terms} />}
                  </div>
                ) : null}
              </div>
            )
          })}
          {pages > 1 ? (
            <div className={styles.pager}>
              <Button variant="outlined" size="s" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
                {t('helpPrevPage')}
              </Button>
              <span className={styles.pg}>
                {safePage} / {pages}
              </span>
              <Button variant="outlined" size="s" disabled={safePage >= pages} onClick={() => setPage(safePage + 1)}>
                {t('helpNextPage')}
              </Button>
            </div>
          ) : null}
        </>
      )
    }

    return (
      <>
        {sec.blocks.map((b, i) => {
          if (b.type === 'p') return <p key={i} className={styles.p}>{b.text}</p>
          if (b.type === 'h2') return <div key={i} className={styles.h2}>{b.text}</div>
          if (b.type === 'ul')
            return (
              <ul key={i} className={styles.ul}>
                {b.items.map((x, k) => (
                  <li key={k}>{x}</li>
                ))}
              </ul>
            )
          if (b.type === 'code') return <pre key={i} className={styles.pre}><code>{b.text}</code></pre>
          if (b.type === 'imgs')
            return (
              <div key={i} className={styles.imgs}>
                {b.imgs.slice(0, 12).map((src) => (
                  <img key={src} src={src} alt="" loading="lazy" className={styles.img} />
                ))}
              </div>
            )
          if (b.type === 'tutorials')
            return (
              <div key={i}>
                {b.items.map((tut) => (
                  <div key={tut.title} className={styles.tutorial}>
                    <div className={styles.h2}>{tut.title}</div>
                    {tut.img ? <img src={tut.img} alt="" loading="lazy" className={styles.img} /> : null}
                    <ol className={styles.ul}>
                      {tut.steps.map((s, k) => (
                        <li key={k}><b>{s[0]}</b>：{s[1]}</li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
            )
          return null
        })}
      </>
    )
  }

  const share = async () => {
    const url = `https://cetach.github.io/ChatDS/doc.html#${section?.id ?? ''}`
    const nav = navigator as unknown as { share?: (o: { title: string; url: string }) => Promise<void> }
    if (nav.share) {
      try {
        await nav.share({ title: `ChatDS 文档 · ${section?.title ?? ''}`, url })
        return
      } catch {
        /* fall through */
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      showToast(t('helpLinkCopied'))
    } catch {
      showToast(url)
    }
  }

  /** 搜索模式：渲染按相关度排序的命中结果（最多 60 条 + 分页） */
  const renderSearch = () => {
    const all = searchResults ?? []
    const shown = all.slice(0, 60)
    const pages = Math.max(1, Math.ceil(shown.length / PER))
    const safePage = Math.min(page, pages)
    const slice = shown.slice((safePage - 1) * PER, safePage * PER)
    return (
      <>
        <div className={styles.resultHead}>
          {t('helpSearchCount', { count: String(all.length) })}
          {all.length > 60 ? '（' + t('helpSearchLimit') + '）' : ''}
        </div>
        {slice.map((entry) => {
          const it = entry.item
          const id = it?.id ?? `${entry.sectionTitle}-${(entry.text ?? '').slice(0, 12)}`
          const open = openIds.has(id)
          return (
            <div key={id} className={styles.qaItem}>
              <button
                type="button"
                className={styles.qaQ}
                onClick={() =>
                  setOpenIds((prev) => {
                    const next = new Set(prev)
                    if (next.has(id)) next.delete(id)
                    else next.add(id)
                    return next
                  })
                }
              >
                <span className={styles.qMark}>问</span>
                <span className={styles.qText}>
                  {it ? <Highlight text={it.q} terms={terms} /> : <Highlight text={(entry.text ?? '').slice(0, 60)} terms={terms} />}
                </span>
                <span className={styles.qSection}>{it?.section || entry.sectionTitle}</span>
              </button>
              {open ? (
                <div className={styles.qaA}>
                  {it ? <Highlight text={it.a} terms={terms} /> : <Highlight text={entry.text ?? ''} terms={terms} />}
                </div>
              ) : null}
            </div>
          )
        })}
        {pages > 1 ? (
          <div className={styles.pager}>
            <Button variant="outlined" size="s" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>
              {t('helpPrevPage')}
            </Button>
            <span className={styles.pg}>
              {safePage} / {pages}
            </span>
            <Button variant="outlined" size="s" disabled={safePage >= pages} onClick={() => setPage(safePage + 1)}>
              {t('helpNextPage')}
            </Button>
          </div>
        ) : null}
      </>
    )
  }


  return (
    <div className={styles.page} ref={contentRef}>
      {/* 顶部：返回 + 标题 + 目录抽屉按钮 + 分享 */}
      <div className={styles.head}>
        <button type="button" className={styles.headBtn} onClick={closeDoc} aria-label={t('setBack')}>
          ‹ {t('setBack')}
        </button>
        <div className={styles.headTitle}>{t('helpTitle')}</div>
        <button type="button" className={styles.headBtn} onClick={() => setTocOpen(true)}>
          {t('helpToc')}
        </button>
        <button type="button" className={styles.headBtn} onClick={share} aria-label={t('helpShare')}>
          {t('helpShare')}
        </button>
      </div>

      {/* 搜索框 */}
      <div className={styles.searchRow}>
        <input
          className={styles.search}
          type="search"
          value={query}
          placeholder={t('helpSearchPlaceholder')}
          onChange={(e) => {
            setQuery(e.target.value)
            setPage(1)
          }}
        />
        {query ? (
          <button
            type="button"
            className={styles.clearBtn}
            onClick={() => {
              setQuery('')
              setPage(1)
            }}
          >
            清除
          </button>
        ) : null}
      </div>

      {/* 分区选择（横向滚动的胶囊） */}
      {!query ? (
        <div className={styles.tabs}>
          {doc.sections.map((s) => (
            <button
              key={s.id}
              type="button"
              className={clsx(styles.tab, s.id === section?.id && styles.tabOn)}
              onClick={() => {
                setSectionId(s.id)
                setPage(1)
              }}
            >
              {s.title}
            </button>
          ))}
        </div>
      ) : null}

      {/* 正文 */}
      <div className={styles.body}>
        {query.trim() ? renderSearch() : section ? renderSection(section) : null}
      </div>

      {/* 目录抽屉 */}
      {tocOpen ? (
        <div className={styles.tocMask} onClick={() => setTocOpen(false)}>
          <div className={styles.tocDrawer} onClick={(e) => e.stopPropagation()}>
            <div className={styles.tocTitle}>{t('helpToc')}</div>
            {doc.sections.map((s) => (
              <button
                key={s.id}
                type="button"
                className={clsx(styles.tocItem, s.id === section?.id && styles.tocItemOn)}
                onClick={() => {
                  setSectionId(s.id)
                  setPage(1)
                  setTocOpen(false)
                  setQuery('')
                }}
              >
                {s.title}
              </button>
            ))}
            {section?.id === 'help' ? (
              <div className={styles.tocSubs}>
                {Array.from(
                  new Set(
                    (section.blocks.find((b): b is Extract<DocBlock, { type: 'qa' }> => b.type === 'qa')?.items ?? []).map(
                      (x) => x.section
                    )
                  )
                )
                  .filter(Boolean)
                  .map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      className={styles.tocSub}
                      onClick={() => {
                        setQuery(sub!)
                        setPage(1)
                        setTocOpen(false)
                      }}
                    >
                      {sub}
                    </button>
                  ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

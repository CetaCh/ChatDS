import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import clsx from 'clsx'
import { useOnboarding, finishOnboarding } from '../../services/onboarding.js'
import { setApiKey, useSettings } from '../../services/settings.js'
import { DEEPSEEK_PLATFORM_URL } from '../../services/deepseekLogin.js'
import { DeepSeekLogin } from '../settings/DeepSeekLogin.js'
import { Button } from '../base/Button.js'
import {
  IconChevronRightOutline14,
  IconUploadOutline14,
  IconSettingsOutline16,
  IconCheckedOutline14,
} from '../base/icons.js'
import styles from './Onboarding.module.css'
import logoUrl from '../../assets/logo.png'
import { getWebEntry } from '../../services/webPlatform.js'

type Step = 'welcome' | 'method' | 'apikey' | 'done' | 'addhome'
const isWebkitEntry = (): boolean => {
  try {
    return typeof __WEB_ONLY__ === 'boolean' && __WEB_ONLY__ && getWebEntry() === 'webkitapp'
  } catch {
    return false
  }
}
const STEPS: Step[] = isWebkitEntry()
  ? ['welcome', 'method', 'apikey', 'addhome', 'done']
  : ['welcome', 'method', 'apikey', 'done']

/** 仿 demo 设计风格的开箱引导：仅首次启动出现；可完成设置或跳过 */
export const Onboarding = () => {
  const show = useOnboarding((s) => s.show)
  const [step, setStep] = useState<Step>('welcome')
  const [shown, setShown] = useState(false)
  const [closing, setClosing] = useState(false)
  const [keyInput, setKeyInput] = useState('')
  const [loginOpen, setLoginOpen] = useState(false)

  useEffect(() => {
    if (!show) return
    const raf = requestAnimationFrame(() => setShown(true))
    return () => cancelAnimationFrame(raf)
  }, [show])

  const close = () => {
    if (closing) return
    setClosing(true)
    setTimeout(finishOnboarding, 280)
  }

  if (!show) return null

  const index = Math.max(0, STEPS.indexOf(step))

  return createPortal(
    <div
      className={clsx(styles.overlay, shown && styles.overlayIn, closing && styles.overlayOut)}
      role="dialog"
      aria-modal="true"
      aria-label="首次设置"
    >
      <div className={clsx(styles.sheet, shown && styles.sheetIn, closing && styles.sheetOut)}>
        <div className={styles.stepBar} aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s} className={clsx(styles.stepDot, i <= index && styles.stepDotOn)} />
          ))}
        </div>

        {step === 'welcome' ? (
          <div className={styles.body}>
            <div className={styles.logoWrap}>
              <img className={styles.logo} src={logoUrl} width={96} height={96} alt="" />
            </div>
            <h1 className={styles.title}>欢迎使用 ChatDS</h1>
            <p className={styles.sub}>一个极简、私密的 AI 对话工具，所有对话与密钥只保存在本机。</p>
            <div className={styles.actions}>
              <Button variant="primary" size="l" block onClick={() => setStep('method')}>
                开始设置
              </Button>
              <Button variant="outlined" size="l" block onClick={close}>
                以后再说
              </Button>
            </div>
          </div>
        ) : step === 'method' ? (
          <div className={styles.body}>
            <h1 className={styles.title}>选择接入方式</h1>
            <p className={styles.sub}>你可以现在配置，也可以稍后在设置里完成。</p>
            <div className={styles.options}>
              <button
                type="button"
                className={styles.option}
                onClick={() => setLoginOpen(true)}
              >
                <span className={styles.optionIcon}>
                  <IconSettingsOutline16 />
                </span>
                <span className={styles.optionBody}>
                  <b>用 DeepSeek 平台登录</b>
                  <small>打开开放平台创建 Key 后回来粘贴</small>
                </span>
                <span className={styles.chev}>
                  <IconChevronRightOutline14 />
                </span>
              </button>
              <button type="button" className={styles.option} onClick={() => setStep('apikey')}>
                <span className={styles.optionIcon}>
                  <IconSettingsOutline16 />
                </span>
                <span className={styles.optionBody}>
                  <b>输入 API Key</b>
                  <small>使用 DeepSeek 或任意 OpenAI 兼容服务</small>
                </span>
                <span className={styles.chev}>
                  <IconChevronRightOutline14 />
                </span>
              </button>
              <button type="button" className={styles.option} onClick={() => setStep('done')}>
                <span className={styles.optionIcon}>
                  <IconUploadOutline14 />
                </span>
                <span className={styles.optionBody}>
                  <b>稍后导入数据</b>
                  <small>在 设置 → 数据管理 里导入导出包</small>
                </span>
                <span className={styles.chev}>
                  <IconChevronRightOutline14 />
                </span>
              </button>
            </div>
            <div className={styles.actions}>
              <Button variant="outlined" size="l" block onClick={() => setStep('welcome')}>
                返回
              </Button>
            </div>
          </div>
        ) : step === 'apikey' ? (
          <div className={styles.body}>
            <h1 className={styles.title}>输入 API Key</h1>
            <p className={styles.sub}>
              在 DeepSeek 开放平台{' '}
              <a
                href={DEEPSEEK_PLATFORM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.link}
              >
                创建 API Key
              </a>{' '}
              后粘贴到这里。
            </p>
            <input
              className={styles.input}
              type="password"
              placeholder="sk-..."
              autoFocus
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && keyInput.trim()) {
                  setApiKey(keyInput.trim())
                  setStep(isWebkitEntry() ? 'addhome' : 'done')
                }
              }}
            />
            <div className={styles.actions}>
              <Button
                variant="primary"
                size="l"
                block
                disabled={!keyInput.trim()}
                onClick={() => {
                  setApiKey(keyInput.trim())
                  setStep(isWebkitEntry() ? 'addhome' : 'done')
                }}
              >
                保存并继续
              </Button>
              <Button variant="outlined" size="l" block onClick={() => setStep('method')}>
                返回
              </Button>
            </div>
          </div>
        ) : step === 'addhome' ? (
          <div className={styles.body}>
            <div className={styles.doneIcon}>
              <IconUploadOutline14 />
            </div>
            <h1 className={styles.title}>添加到主屏幕</h1>
            <p className={styles.sub}>添加到主屏幕后，ChatDS 将以全屏方式打开，支持左侧边缘侧滑返回，体验更接近 App。</p>
            <div className={styles.homeSteps}>
              <div className={styles.homeStep}><span className={styles.stepBadge}>1</span><span>点击 Safari 底部的「分享」按钮</span></div>
              <div className={styles.homeStep}><span className={styles.stepBadge}>2</span><span>在菜单中找到「添加到主屏幕」</span></div>
              <div className={styles.homeStep}><span className={styles.stepBadge}>3</span><span>点击右上角「添加」，从主屏幕图标打开即可</span></div>
            </div>
            <div className={styles.actions}>
              <Button variant="primary" size="l" block onClick={() => setStep('done')}>
                知道了
              </Button>
            </div>
          </div>
        ) : (
          <div className={styles.body}>
            <div className={styles.doneIcon}>
              <IconCheckedOutline14 />
            </div>
            <h1 className={styles.title}>设置完成</h1>
            <p className={styles.sub}>随时可以在设置里修改这些选项。</p>
            <div className={styles.actions}>
              <Button variant="primary" size="l" block onClick={close}>
                开始使用
              </Button>
            </div>
          </div>
        )}
      </div>
      <DeepSeekLogin open={loginOpen} onClose={() => setLoginOpen(false)} onDone={() => setStep('done')} />
    </div>,
    document.body
  )
}

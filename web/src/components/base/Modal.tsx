import clsx from 'clsx'
import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslate } from '../../i18n/index.js'
import { pushBack } from '../../app/backStack.js'
import { IconCloseOutline16 } from './icons.js'
import { IconButton } from './IconButton.js'
import styles from './Modal.module.css'

/** 当前打开的弹窗，后打开的在末尾；叠放时 Esc 只关闭最上层 */
const openModals: object[] = []

/** 给 footer 里的按钮用：触发带退场动画的关闭（而不是直接卸载） */
const ModalCloseContext = createContext<() => void>(() => {})

/** 在 Modal 的 children/footer 内调用，拿到带关闭动画的关闭函数 */
export const useModalClose = () => useContext(ModalCloseContext)

/** 遮罩 + 居中卡片，Esc / 点遮罩关闭 */
export const Modal = ({
  title,
  children,
  footer,
  closable = false,
  className,
  mainClassName,
  onClose,
}: {
  title: ReactNode
  children?: ReactNode
  footer?: ReactNode | ((close: () => void) => ReactNode)
  /** 标题栏右侧显示关闭按钮 */
  closable?: boolean
  className?: string
  /** 内容区的 class */
  mainClassName?: string
  onClose: () => void
}) => {
  const t = useTranslate()
  const titleId = useId()
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  // 关闭动画：先标记 closing，播完 220ms 再真正触发 onClose
  const [closing, setClosing] = useState(false)
  const requestClose = () => {
    if (closing) return
    setClosing(true)
    setTimeout(() => onCloseRef.current(), 260)
  }
  useEffect(() => {
    const token = {}
    openModals.push(token)
    const pop = pushBack(() => requestClose())
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && openModals.at(-1) === token) {
        requestClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      pop()
      openModals.splice(openModals.indexOf(token), 1)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  return createPortal(
    <ModalCloseContext.Provider value={requestClose}>
    <div
      className={clsx(styles.overlay, closing && styles.overlayOut)}
      onMouseDown={(event) => event.target === event.currentTarget && requestClose()}
    >
      <div
        className={clsx(styles.content, closing && styles.contentOut, className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-glass="modal"
      >
        <div className={styles.header}>
          <div id={titleId} className={styles.title}>
            {title}
          </div>
          {closable ? (
            <IconButton
              className={styles.close}
              tone="primary"
              icon={<IconCloseOutline16 />}
              aria-label={t('close')}
              onClick={requestClose}
            />
          ) : null}
        </div>
        {children ? <div className={clsx(styles.main, mainClassName)}>{children}</div> : null}
        {footer ? <div className={styles.footer}>{typeof footer === 'function' ? footer(requestClose) : footer}</div> : null}
      </div>
    </div>
    </ModalCloseContext.Provider>,
    document.body
  )
}

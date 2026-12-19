/* 返回键处理（JS 侧）：优先级
 *   1. 设置全屏页 / 模态弹窗（含确认弹窗、文件预览、角色编辑）→ 关闭最上层
 *   2. 弹层菜单 / 模型浮层
 *   3. 移动端侧边栏抽屉 → 收起
 *   4. 否则交回原生（再按一次退出）
 * 返回 'overlay' | 'sidebar' | 'exit'
 */
(function () {
  'use strict';

  function isVisible(el) {
    if (!el) return false;
    var st = window.getComputedStyle ? getComputedStyle(el) : null;
    if (!st) return true;
    if (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0') return false;
    var r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    return !r || (r.width > 0 && r.height > 0);
  }

  /** 最上层可关闭层：按 DOM 顺序取最后插入的 dialog；优先 aria-modal=true */
  function topDialog() {
    var all = Array.prototype.slice.call(document.querySelectorAll('[role="dialog"]')).filter(isVisible);
    if (!all.length) return null;
    var modal = all.filter(function (n) { return n.getAttribute('aria-modal') === 'true'; });
    // 只在最上层那一层里找按钮，避免点到背后页面
    return (modal.length ? modal : all).slice(-1)[0];
  }

  /** 给最上层 dialog 找它的关闭方式；只在这一个 dialog 内部找，绝不点外面的按钮 */
  function closeDialog(el) {
    if (!el) return false;
    // 1) 显式关闭/返回按钮（按 aria-label 或 data-close 识别）
    var closeBtns = el.querySelectorAll('[data-close], button[aria-label*="关闭"], button[aria-label*="close"], button[aria-label*="返回"], button[aria-label*="back"]');
    for (var i = closeBtns.length - 1; i >= 0; i--) {
      var b = closeBtns[i];
      if (!b.disabled && isVisible(b)) { b.click(); return true; }
    }
    // 2) 设置全屏页（带底部 .exitBtn 或头部返回按钮）→ 点它自己的头部返回按钮
    var headBtn = el.querySelector('[class*="head"] > button, [class*="head"] button');
    if (headBtn && isVisible(headBtn)) { headBtn.click(); return true; }
    // 3) 只有带取消语义的按钮才点（避免误点确认）
    var cancel = el.querySelector('button[data-a="cancel"], button[aria-label*="取消"], button[aria-label*="cancel"]');
    if (cancel && isVisible(cancel)) { cancel.click(); return true; }
    // 4) 文本为「取消」的按钮
    var btns = el.querySelectorAll('button');
    for (var j = btns.length - 1; j >= 0; j--) {
      var t = (btns[j].textContent || '').trim();
      if ((t === '取消' || t === 'Cancel' || t === 'Cancel'.toLowerCase()) && isVisible(btns[j])) { btns[j].click(); return true; }
    }
    // 4) 遮罩点击（仅当遮罩是当前 dialog 的父元素，且不是 body）
    var overlay = el.parentElement;
    if (overlay && overlay !== document.body) {
      overlay.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      overlay.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return true;
    }
    return false;
  }

  /** 弹层菜单 / 模型浮层 / 评论区 popover */
  function closePopovers() {
    var menu = document.querySelector('.menu.popup, [class*="popover"], [class*="Popover"]');
    if (menu && isVisible(menu)) {
      menu.remove();
      return true;
    }
    return false;
  }

  /** 移动端侧边栏抽屉 */
  function closeDrawer() {
    var mask = document.querySelector('[class*="drawerMask"]');
    if (mask && isVisible(mask)) {
      mask.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return true;
    }
    return false;
  }

  window.__dsfcBack = function () {
    var dialog = topDialog();
    if (dialog && closeDialog(dialog)) return 'overlay';
    if (closePopovers()) return 'overlay';
    if (closeDrawer()) return 'sidebar';
    return 'exit';
  };
})();

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const sheetCurve = 'cubic-bezier(.32,.72,0,1)';
const activeMotions = new WeakMap();

export function travel(element, from, to, duration, easing = sheetCurve) {
  activeMotions.get(element)?.cancel();
  if (reducedMotion.matches || !element.animate) return Promise.resolve();
  const animation = element.animate([from, to], {duration, easing});
  activeMotions.set(element, animation);
  return animation.finished.catch(() => {});
}

export function enterPanel(panel) {
  travel(panel, {transform:'translateY(100%)'}, {transform:'translateY(0)'}, 440);
}

export function leavePanel(container, panel = container, horizontal = false) {
  if (container.inert || reducedMotion.matches || !panel.animate) {
    container.remove();
    return;
  }
  const from = getComputedStyle(panel).transform;
  container.inert = true;
  container.setAttribute('aria-hidden', 'true');
  panel.style.transform = horizontal ? 'translateX(32px)' : 'translateY(101%)';
  if (container !== panel) {
    container.style.backgroundColor = 'transparent';
  }
  travel(panel, {transform:from,opacity:1}, {transform:panel.style.transform,opacity:horizontal?0:1}, 250)
    .then(() => container.remove());
}

export function slideContent(content, direction) {
  const offset = 32 * direction;
  travel(content, {transform:`translateX(${offset}px)`,opacity:.68},
    {transform:'none',opacity:1}, 290);
}

export function bindSheetDrag(handle, panel, dismiss) {
  const backdrop = panel.parentElement;
  const initialColor = getComputedStyle(backdrop).backgroundColor;
  let drag;
  handle.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    const transform = getComputedStyle(panel).transform;
    const offset = transform === 'none' ? 0 : new DOMMatrixReadOnly(transform).m42;
    activeMotions.get(panel)?.cancel();
    panel.style.transform = `translateY(${offset}px)`;
    drag = {id:event.pointerId, start:event.clientY-offset, last:event.clientY, time:event.timeStamp, velocity:0, height:panel.offsetHeight, offset};
    handle.setPointerCapture(event.pointerId);
  });
  handle.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const distance = event.clientY - drag.start;
    drag.offset = distance < 0 ? distance * .2 : distance;
    const elapsed = event.timeStamp - drag.time;
    if (elapsed > 0) drag.velocity = (event.clientY - drag.last) / elapsed;
    drag.last = event.clientY;
    drag.time = event.timeStamp;
    panel.style.transform = `translateY(${drag.offset}px)`;
    const fade = Math.min(1, Math.max(0, drag.offset / drag.height));
    backdrop.style.transitionDuration = '0s';
    backdrop.style.backgroundColor = `color-mix(in srgb, ${initialColor} ${100 - fade * 100}%, transparent)`;
  });
  function release(event) {
    if (drag?.id !== event.pointerId) return;
    const {offset,velocity,time,height} = drag;
    drag = null;
    backdrop.style.removeProperty('transition-duration');
    const dismissBySpeed = offset > 24 && velocity > .55 && event.timeStamp - time < 90;
    if (event.type === 'pointerup' && (offset > Math.min(140,height * .32) || dismissBySpeed)) {
      dismiss();
    }
    if (!panel.closest('[inert]') && panel.isConnected) {
      backdrop.style.removeProperty('background-color');
      const from = panel.style.transform;
      panel.style.removeProperty('transform');
      travel(panel,{transform:from},{transform:'none'},280);
    }
  }
  for (const type of ['pointerup','pointercancel','lostpointercapture']) handle.addEventListener(type,release);
}

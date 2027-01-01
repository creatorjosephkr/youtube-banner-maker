const INTERACTIVE_SELECTOR =
  'button, input, select, textarea, a, label, [role="button"], [data-no-drag="true"]';

let initialized = false;

export function initDraggableModals(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  let activeCard: HTMLElement | null = null;
  let startMouseX = 0;
  let startMouseY = 0;
  let baseX = 0;
  let baseY = 0;
  let startRect: DOMRect | null = null;

  const onMouseMove = (e: MouseEvent) => {
    if (!activeCard || !startRect) return;

    let deltaX = e.clientX - startMouseX;
    let deltaY = e.clientY - startMouseY;

    // Keep modal header reachable within the viewport
    const minVisibleX = Math.min(140, startRect.width * 0.5);
    const minDeltaX = minVisibleX - startRect.right;
    const maxDeltaX = window.innerWidth - minVisibleX - startRect.left;
    const minDeltaY = 8 - startRect.top;
    const maxDeltaY = window.innerHeight - 48 - startRect.top;

    deltaX = Math.max(minDeltaX, Math.min(maxDeltaX, deltaX));
    deltaY = Math.max(minDeltaY, Math.min(maxDeltaY, deltaY));

    const nextX = Math.round(baseX + deltaX);
    const nextY = Math.round(baseY + deltaY);

    activeCard.dataset.dragX = String(nextX);
    activeCard.dataset.dragY = String(nextY);
    activeCard.style.transform = `translate3d(${nextX}px, ${nextY}px, 0)`;
  };

  const stopDrag = () => {
    if (!activeCard) return;
    activeCard.classList.remove('is-dragging');
    document.body.classList.remove('modal-dragging');
    activeCard = null;
    startRect = null;
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', stopDrag);
    window.removeEventListener('blur', stopDrag);
  };

  const onMouseDown = (e: MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const header = target.closest('.modal-header') as HTMLElement | null;
    if (!header) return;
    if (target.closest(INTERACTIVE_SELECTOR)) return;

    const dragTarget = (header.closest('[data-modal-drag-group="true"]') ||
      header.closest('.modal-card')) as HTMLElement | null;
    if (!dragTarget || dragTarget.dataset.noDrag === 'true') return;

    e.preventDefault();

    activeCard = dragTarget;
    startMouseX = e.clientX;
    startMouseY = e.clientY;
    baseX = Number(dragTarget.dataset.dragX || '0') || 0;
    baseY = Number(dragTarget.dataset.dragY || '0') || 0;
    startRect = dragTarget.getBoundingClientRect();

    dragTarget.classList.add('is-dragging');
    document.body.classList.add('modal-dragging');

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', stopDrag);
    window.addEventListener('blur', stopDrag);
  };

  const onDoubleClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const header = target.closest('.modal-header') as HTMLElement | null;
    if (!header || target.closest(INTERACTIVE_SELECTOR)) return;
    const dragTarget = (header.closest('[data-modal-drag-group="true"]') ||
      header.closest('.modal-card')) as HTMLElement | null;
    if (!dragTarget || dragTarget.dataset.noDrag === 'true') return;

    dragTarget.dataset.dragX = '0';
    dragTarget.dataset.dragY = '0';
    dragTarget.style.transform = '';
  };

  window.addEventListener('mousedown', onMouseDown, true);
  window.addEventListener('dblclick', onDoubleClick, true);
}

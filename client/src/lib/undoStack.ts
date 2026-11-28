/**
 * مكدس تراجع وإعادة محدود الحجم: يحفظ آخر N حالة فقط
 * حتى لا تستهلك الذاكرة على الهاتف.
 */

export type UndoStack<T> = {
  past: T[];
  present: T;
  future: T[];
};

export const UNDO_STACK_LIMIT = 10;

export function createUndoStack<T>(initial: T): UndoStack<T> {
  return { past: [], present: initial, future: [] };
}

/** يدفع حالة جديدة ويمسح مستقبل الإعادة ويقصّ الماضي للحد المسموح. */
export function pushUndo<T>(stack: UndoStack<T>, next: T, limit = UNDO_STACK_LIMIT): UndoStack<T> {
  return {
    past: [...stack.past, stack.present].slice(-limit),
    present: next,
    future: [],
  };
}

export function canUndo<T>(stack: UndoStack<T>): boolean {
  return stack.past.length > 0;
}

export function canRedo<T>(stack: UndoStack<T>): boolean {
  return stack.future.length > 0;
}

/** تراجع خطوة؛ بلا تغيير إن لم يوجد ماضٍ. */
export function undo<T>(stack: UndoStack<T>): UndoStack<T> {
  if (!canUndo(stack)) return stack;
  const previous = stack.past[stack.past.length - 1];
  return {
    past: stack.past.slice(0, -1),
    present: previous,
    future: [stack.present, ...stack.future],
  };
}

/** إعادة خطوة؛ بلا تغيير إن لم يوجد مستقبل. */
export function redo<T>(stack: UndoStack<T>): UndoStack<T> {
  if (!canRedo(stack)) return stack;
  const [next, ...rest] = stack.future;
  return {
    past: [...stack.past, stack.present],
    present: next,
    future: rest,
  };
}

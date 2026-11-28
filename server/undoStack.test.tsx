import { describe, expect, it } from 'vitest';
import { UNDO_STACK_LIMIT, canRedo, canUndo, createUndoStack, pushUndo, redo, undo } from '../client/src/lib/undoStack';

describe('مكدس التراجع والإعادة', () => {
  it('يبدأ بلا ماضٍ ولا مستقبل', () => {
    const stack = createUndoStack(1);
    expect(stack.present).toBe(1);
    expect(canUndo(stack)).toBe(false);
    expect(canRedo(stack)).toBe(false);
  });

  it('يدفع الحالات ويتراجع ويعيد', () => {
    let stack = createUndoStack(1);
    stack = pushUndo(stack, 2);
    stack = pushUndo(stack, 3);
    expect(stack.present).toBe(3);
    stack = undo(stack);
    expect(stack.present).toBe(2);
    stack = undo(stack);
    expect(stack.present).toBe(1);
    expect(canUndo(stack)).toBe(false);
    stack = redo(stack);
    expect(stack.present).toBe(2);
    stack = redo(stack);
    expect(stack.present).toBe(3);
    expect(canRedo(stack)).toBe(false);
  });

  it('الدفع الجديد يمسح مستقبل الإعادة', () => {
    let stack = createUndoStack(1);
    stack = pushUndo(stack, 2);
    stack = undo(stack);
    stack = pushUndo(stack, 9);
    expect(canRedo(stack)).toBe(false);
    expect(stack.present).toBe(9);
  });

  it('يقصّ الماضي عند الحد', () => {
    let stack = createUndoStack(0);
    for (let i = 1; i <= UNDO_STACK_LIMIT + 5; i++) stack = pushUndo(stack, i);
    expect(stack.past.length).toBe(UNDO_STACK_LIMIT);
    // أقدم حالة محفوظة هي 5
    for (let i = 0; i < UNDO_STACK_LIMIT; i++) stack = undo(stack);
    expect(stack.present).toBe(5);
  });

  it('التراجع والإعادة بلا سجل لا يغيّران شيئاً', () => {
    const stack = createUndoStack('ثابت');
    expect(undo(stack)).toBe(stack);
    expect(redo(stack)).toBe(stack);
  });

  it('لا يعدّل المكدس الأصلي', () => {
    const original = pushUndo(createUndoStack({ x: 1 }), { x: 2 });
    const snapshot = JSON.parse(JSON.stringify(original));
    undo(original);
    redo(original);
    expect(original).toEqual(snapshot);
  });
});

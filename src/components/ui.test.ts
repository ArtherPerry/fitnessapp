import { describe, expect, it } from 'vitest';
import { EMPTY_TOAST_QUEUE, queueCloseSheet, queueDismissToast, queueOpenSheet, queueShowToast } from './ui';

const toast = (msg: string) => ({ msg });

describe('toast queue (M1.8 #3: never cover a sheet)', () => {
  it('shows a toast immediately when no sheet is open', () => {
    const q = queueShowToast(EMPTY_TOAST_QUEUE, toast('Set saved'));
    expect(q.current).toEqual(toast('Set saved'));
    expect(q.queued).toBeNull();
  });

  it('queues a toast instead of showing it while a sheet is open', () => {
    const open = queueOpenSheet(EMPTY_TOAST_QUEUE);
    const q = queueShowToast(open, toast('Swapped'));
    expect(q.current).toBeNull();
    expect(q.queued).toEqual(toast('Swapped'));
  });

  it('shows the queued toast once the (last) open sheet closes', () => {
    let q = queueOpenSheet(EMPTY_TOAST_QUEUE);
    q = queueShowToast(q, toast('Swapped'));
    q = queueCloseSheet(q);
    expect(q.current).toEqual(toast('Swapped'));
    expect(q.queued).toBeNull();
  });

  it('keeps a toast hidden until every nested sheet has closed', () => {
    let q = queueOpenSheet(EMPTY_TOAST_QUEUE); // menu sheet
    q = queueOpenSheet(q); // a sheet opened from within it
    q = queueShowToast(q, toast('Swapped'));
    q = queueCloseSheet(q); // inner sheet closes — still one open
    expect(q.current).toBeNull();
    expect(q.queued).toEqual(toast('Swapped'));
    q = queueCloseSheet(q);
    expect(q.current).toEqual(toast('Swapped'));
  });

  it('hides an already-showing toast when a sheet opens, and restores it once closed', () => {
    let q = queueShowToast(EMPTY_TOAST_QUEUE, toast('Set saved'));
    q = queueOpenSheet(q);
    expect(q.current).toBeNull();
    q = queueCloseSheet(q);
    expect(q.current).toEqual(toast('Set saved'));
  });

  it('dismiss clears both the current and the queued toast', () => {
    let q = queueOpenSheet(EMPTY_TOAST_QUEUE);
    q = queueShowToast(q, toast('Swapped'));
    q = queueDismissToast(q);
    expect(q.current).toBeNull();
    expect(q.queued).toBeNull();
    q = queueCloseSheet(q);
    expect(q.current).toBeNull();
  });
});

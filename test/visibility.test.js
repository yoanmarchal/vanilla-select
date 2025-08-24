import { describe, it, expect, vi } from 'vitest'
import { queueVisibilityUpdate, cancelPendingVisibility } from '../src/visibility.js'

describe('visibility helpers', () => {
  it('immediate update toggles classes synchronously', () => {
    const li = document.createElement('li')
    li.classList.add('foo')
    expect(li.classList.contains('vs-hidden')).toBe(false)
    queueVisibilityUpdate({}, [{ el: li, visible: false }], true)
    expect(li.classList.contains('vs-hidden')).toBe(true)
    queueVisibilityUpdate({}, [{ el: li, visible: true }], true)
    expect(li.classList.contains('vs-hidden')).toBe(false)
  })

  it('queued update schedules RAF and can be canceled', () => {
    // Use a fake timer to simulate RAF timing
    vi.useFakeTimers()
    const instance = {}
    const li = document.createElement('li')
    queueVisibilityUpdate(instance, [{ el: li, visible: false }], false)
    // cancel before RAF runs
    cancelPendingVisibility(instance)
    // advance timers to flush any scheduled frames
    vi.runAllTimers()
    // since we canceled, class should not be added
    expect(li.classList.contains('vs-hidden')).toBe(false)
    vi.useRealTimers()
  })
})

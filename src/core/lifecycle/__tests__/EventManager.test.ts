import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { EventManager } from '../EventManager'

describe('EventManager', () => {
	let eventManager: EventManager

	beforeEach(() => {
		eventManager = EventManager.getInstance()
	})

	afterEach(() => {
		// Reset singleton instance
		;(EventManager as any).instance = null
	})

	describe('getInstance', () => {
		it('should return singleton instance', () => {
			const instance1 = EventManager.getInstance()
			const instance2 = EventManager.getInstance()
			expect(instance1).toBe(instance2)
		})
	})

	describe('event subscription and emission', () => {
		it('should emit and receive lifecycle events', () => {
			const handler = vi.fn()
			const eventData = { taskId: 'test-task', status: 'completed' }

			eventManager.on('task:completed', handler)
			eventManager.emitLifecycleEvent('task:completed', eventData, 'task_lifecycle')

			expect(handler).toHaveBeenCalledWith(eventData)
		})

		it('should support multiple handlers for the same event', () => {
			const handler1 = vi.fn()
			const handler2 = vi.fn()
			const eventData = { taskId: 'test-task' }

			eventManager.on('task:started', handler1)
			eventManager.on('task:started', handler2)
			eventManager.emitLifecycleEvent('task:started', eventData, 'task_lifecycle')

			expect(handler1).toHaveBeenCalledWith(eventData)
			expect(handler2).toHaveBeenCalledWith(eventData)
		})

		it('should not call handlers after they are removed', () => {
			const handler = vi.fn()
			const eventData = { taskId: 'test-task' }

			eventManager.on('task:completed', handler)
			eventManager.off('task:completed', handler)
			eventManager.emitLifecycleEvent('task:completed', eventData, 'task_lifecycle')

			expect(handler).not.toHaveBeenCalled()
		})

		it('should handle events with no handlers gracefully', () => {
			const eventData = { taskId: 'test-task' }

			// Should not throw
			expect(() => {
				eventManager.emitLifecycleEvent('nonexistent:event', eventData, 'task_lifecycle')
			}).not.toThrow()
		})
	})

	describe('event filtering', () => {
		it('should filter events by category', () => {
			const taskHandler = vi.fn()
			const modeHandler = vi.fn()

			eventManager.on('task:completed', taskHandler)
			eventManager.on('mode:changed', modeHandler)

			// Set filter to only allow task events
			eventManager.setEventFilter(['task_lifecycle'])

			eventManager.emitLifecycleEvent('task:completed', {}, 'task_lifecycle')
			eventManager.emitLifecycleEvent('mode:changed', {}, 'mode_lifecycle')

			expect(taskHandler).toHaveBeenCalled()
			expect(modeHandler).not.toHaveBeenCalled()
		})

		it('should allow all events when no filter is set', () => {
			const taskHandler = vi.fn()
			const modeHandler = vi.fn()

			eventManager.on('task:completed', taskHandler)
			eventManager.on('mode:changed', modeHandler)

			eventManager.emitLifecycleEvent('task:completed', {}, 'task_lifecycle')
			eventManager.emitLifecycleEvent('mode:changed', {}, 'mode_lifecycle')

			expect(taskHandler).toHaveBeenCalled()
			expect(modeHandler).toHaveBeenCalled()
		})

		it('should clear event filter', () => {
			const handler = vi.fn()

			eventManager.on('mode:changed', handler)
			eventManager.setEventFilter(['task_lifecycle']) // Block mode events
			eventManager.clearEventFilter() // Allow all events again

			eventManager.emitLifecycleEvent('mode:changed', {}, 'mode_lifecycle')

			expect(handler).toHaveBeenCalled()
		})
	})

	describe('event history', () => {
		it('should track event history', () => {
			const eventData1 = { taskId: 'task-1' }
			const eventData2 = { taskId: 'task-2' }

			eventManager.emitLifecycleEvent('task:started', eventData1, 'task_lifecycle')
			eventManager.emitLifecycleEvent('task:completed', eventData2, 'task_lifecycle')

			const history = eventManager.getEventHistory()

			expect(history).toHaveLength(2)
			expect(history[0].event).toBe('task:started')
			expect(history[0].data).toEqual(eventData1)
			expect(history[1].event).toBe('task:completed')
			expect(history[1].data).toEqual(eventData2)
		})

		it('should limit event history size', () => {
			// Emit more events than the history limit
			for (let i = 0; i < 1500; i++) {
				eventManager.emitLifecycleEvent('test:event', { index: i }, 'test')
			}

			const history = eventManager.getEventHistory()

			// Should not exceed the maximum history size (1000)
			expect(history.length).toBeLessThanOrEqual(1000)
			// Should keep the most recent events
			expect(history[history.length - 1].data.index).toBe(1499)
		})

		it('should filter event history by category', () => {
			eventManager.emitLifecycleEvent('task:started', { taskId: 'task-1' }, 'task_lifecycle')
			eventManager.emitLifecycleEvent('mode:changed', { mode: 'code' }, 'mode_lifecycle')
			eventManager.emitLifecycleEvent('task:completed', { taskId: 'task-1' }, 'task_lifecycle')

			const taskHistory = eventManager.getEventHistory(['task_lifecycle'])

			expect(taskHistory).toHaveLength(2)
			expect(taskHistory.every(entry => entry.category === 'task_lifecycle')).toBe(true)
		})

		it('should filter event history by time range', () => {
			const now = new Date()
			const oneHourAgo = new Date(now.getTime() - 3600000)
			const twoHoursAgo = new Date(now.getTime() - 7200000)

			// Mock timestamps
			vi.useFakeTimers()
			vi.setSystemTime(twoHoursAgo)
			eventManager.emitLifecycleEvent('old:event', {}, 'test')

			vi.setSystemTime(now)
			eventManager.emitLifecycleEvent('new:event', {}, 'test')

			const recentHistory = eventManager.getEventHistory(undefined, oneHourAgo)

			expect(recentHistory).toHaveLength(1)
			expect(recentHistory[0].event).toBe('new:event')

			vi.useRealTimers()
		})

		it('should clear event history', () => {
			eventManager.emitLifecycleEvent('test:event', {}, 'test')
			expect(eventManager.getEventHistory()).toHaveLength(1)

			eventManager.clearEventHistory()
			expect(eventManager.getEventHistory()).toHaveLength(0)
		})
	})

	describe('event statistics', () => {
		it('should provide event statistics', () => {
			eventManager.emitLifecycleEvent('task:started', {}, 'task_lifecycle')
			eventManager.emitLifecycleEvent('task:started', {}, 'task_lifecycle')
			eventManager.emitLifecycleEvent('task:completed', {}, 'task_lifecycle')
			eventManager.emitLifecycleEvent('mode:changed', {}, 'mode_lifecycle')

			const stats = eventManager.getEventStatistics()

			expect(stats.totalEvents).toBe(4)
			expect(stats.eventsByType['task:started']).toBe(2)
			expect(stats.eventsByType['task:completed']).toBe(1)
			expect(stats.eventsByType['mode:changed']).toBe(1)
			expect(stats.eventsByCategory['task_lifecycle']).toBe(3)
			expect(stats.eventsByCategory['mode_lifecycle']).toBe(1)
		})

		it('should calculate event rates', () => {
			vi.useFakeTimers()
			const startTime = new Date()
			vi.setSystemTime(startTime)

			eventManager.emitLifecycleEvent('test:event', {}, 'test')

			// Advance time by 1 minute
			vi.advanceTimersByTime(60000)
			eventManager.emitLifecycleEvent('test:event', {}, 'test')

			const stats = eventManager.getEventStatistics()

			expect(stats.eventsPerMinute).toBeGreaterThan(0)

			vi.useRealTimers()
		})
	})

	describe('error handling', () => {
		it('should handle handler errors gracefully', () => {
			const errorHandler = vi.fn(() => {
				throw new Error('Handler error')
			})
			const normalHandler = vi.fn()

			eventManager.on('test:event', errorHandler)
			eventManager.on('test:event', normalHandler)

			// Should not throw and should still call other handlers
			expect(() => {
				eventManager.emitLifecycleEvent('test:event', {}, 'test')
			}).not.toThrow()

			expect(errorHandler).toHaveBeenCalled()
			expect(normalHandler).toHaveBeenCalled()
		})

		it('should handle removing non-existent handlers', () => {
			const handler = vi.fn()

			// Should not throw
			expect(() => {
				eventManager.off('nonexistent:event', handler)
			}).not.toThrow()
		})
	})

	describe('performance', () => {
		it('should handle many event handlers efficiently', () => {
			const handlers = Array.from({ length: 1000 }, () => vi.fn())

			// Add many handlers
			handlers.forEach(handler => {
				eventManager.on('performance:test', handler)
			})

			const startTime = performance.now()
			eventManager.emitLifecycleEvent('performance:test', {}, 'test')
			const endTime = performance.now()

			// Should complete in reasonable time (less than 100ms)
			expect(endTime - startTime).toBeLessThan(100)

			// All handlers should have been called
			handlers.forEach(handler => {
				expect(handler).toHaveBeenCalled()
			})
		})

		it('should handle rapid event emission', () => {
			const handler = vi.fn()
			eventManager.on('rapid:test', handler)

			const startTime = performance.now()
			
			// Emit many events rapidly
			for (let i = 0; i < 10000; i++) {
				eventManager.emitLifecycleEvent('rapid:test', { index: i }, 'test')
			}

			const endTime = performance.now()

			// Should complete in reasonable time
			expect(endTime - startTime).toBeLessThan(1000)
			expect(handler).toHaveBeenCalledTimes(10000)
		})
	})

	describe('memory management', () => {
		it('should not leak memory with many handler additions and removals', () => {
			const initialHandlerCount = Object.keys(eventManager['eventHandlers'] || {}).length

			// Add and remove many handlers
			for (let i = 0; i < 1000; i++) {
				const handler = vi.fn()
				eventManager.on(`test:event:${i}`, handler)
				eventManager.off(`test:event:${i}`, handler)
			}

			const finalHandlerCount = Object.keys(eventManager['eventHandlers'] || {}).length

			// Should not have significantly more handlers
			expect(finalHandlerCount - initialHandlerCount).toBeLessThan(10)
		})
	})
})
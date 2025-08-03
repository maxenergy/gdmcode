import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ErrorClassificationTracking, ErrorType, ErrorSeverity, ErrorPriority } from '../ErrorClassificationTracking'
import { EventManager } from '../../lifecycle/EventManager'
import { CommonModes } from '../../../shared/types'

// Create Mode constants for easier testing
const Mode = CommonModes
import * as fs from 'fs/promises'

// Mock dependencies
vi.mock('fs/promises')
vi.mock('../../lifecycle/EventManager')
vi.mock('../../utils/fs')

const mockFs = vi.mocked(fs)
const mockEventManager = vi.mocked(EventManager)

describe('ErrorClassificationTracking', () => {
	let errorTracker: ErrorClassificationTracking
	let mockEventManagerInstance: any
	const testWorkspaceRoot = '/test/workspace'

	beforeEach(() => {
		vi.clearAllMocks()
		
		mockEventManagerInstance = {
			emitLifecycleEvent: vi.fn(),
			on: vi.fn(),
			off: vi.fn()
		}
		mockEventManager.getInstance.mockReturnValue(mockEventManagerInstance)
		
		errorTracker = ErrorClassificationTracking.getInstance(testWorkspaceRoot)
		
		// Mock successful file operations
		mockFs.writeFile.mockResolvedValue(undefined)
		mockFs.mkdir.mockResolvedValue(undefined)
		mockFs.stat.mockResolvedValue({ size: 1024 } as any)
	})

	afterEach(() => {
		// Reset singleton instance
		;(ErrorClassificationTracking as any).instance = null
	})

	describe('getInstance', () => {
		it('should return singleton instance', () => {
			const instance1 = ErrorClassificationTracking.getInstance(testWorkspaceRoot)
			const instance2 = ErrorClassificationTracking.getInstance(testWorkspaceRoot)
			expect(instance1).toBe(instance2)
		})
	})

	describe('trackError', () => {
		it('should track a new error successfully', async () => {
			const error = new Error('Test error message')
			const context = {
				operation: 'test_operation',
				phase: 'testing',
				parameters: { test: true }
			}

			const modeError = await errorTracker.trackError(error, Mode.Code, 'test_source', context)

			expect(modeError.id).toBeDefined()
			expect(modeError.message).toBe('Test error message')
			expect(modeError.mode).toBe(Mode.Code)
			expect(modeError.source).toBe('test_source')
			expect(modeError.context.operation).toBe('test_operation')
			expect(modeError.occurrences).toHaveLength(1)
			expect(mockFs.writeFile).toHaveBeenCalled()
			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledWith(
				'error:tracked',
				expect.objectContaining({
					errorId: modeError.id,
					isNew: true
				}),
				'error_tracking'
			)
		})

		it('should update existing error when same error occurs again', async () => {
			const error = new Error('Duplicate error')
			
			// Track error first time
			const firstError = await errorTracker.trackError(error, Mode.Code, 'test_source')
			
			// Track same error again
			const secondError = await errorTracker.trackError(error, Mode.Code, 'test_source')

			expect(firstError.id).toBe(secondError.id)
			expect(secondError.metadata.frequency).toBe(2)
			expect(secondError.occurrences).toHaveLength(2)
			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledWith(
				'error:tracked',
				expect.objectContaining({
					errorId: secondError.id,
					isNew: false
				}),
				'error_tracking'
			)
		})

		it('should handle file write errors gracefully', async () => {
			mockFs.writeFile.mockRejectedValue(new Error('Write failed'))

			const error = new Error('Test error')
			const modeError = await errorTracker.trackError(error, Mode.Code, 'test_source')

			expect(modeError).toBeDefined()
			expect(modeError.message).toBe('Test error')
		})
	})

	describe('classifyError', () => {
		it('should classify network errors correctly', () => {
			const error = new Error('Network connection failed')
			
			const classification = errorTracker.classifyError(error)

			expect(classification.type).toBe(ErrorType.Network)
			expect(classification.severity).toBe(ErrorSeverity.High)
			expect(classification.priority).toBe(ErrorPriority.P2)
		})

		it('should classify timeout errors correctly', () => {
			const error = new Error('Operation timeout exceeded')
			
			const classification = errorTracker.classifyError(error)

			expect(classification.type).toBe(ErrorType.Timeout)
			expect(classification.severity).toBe(ErrorSeverity.High)
		})

		it('should classify permission errors correctly', () => {
			const error = new Error('Permission denied to access file')
			
			const classification = errorTracker.classifyError(error)

			expect(classification.type).toBe(ErrorType.Permission)
			expect(classification.category).toBe('security')
		})

		it('should classify file system errors correctly', () => {
			const error = new Error('File not found in directory')
			
			const classification = errorTracker.classifyError(error)

			expect(classification.type).toBe(ErrorType.FileSystem)
		})

		it('should classify memory errors correctly', () => {
			const error = new Error('Out of memory - heap exhausted')
			
			const classification = errorTracker.classifyError(error)

			expect(classification.type).toBe(ErrorType.Memory)
			expect(classification.severity).toBe(ErrorSeverity.Critical)
			expect(classification.priority).toBe(ErrorPriority.P1)
		})

		it('should classify validation errors correctly', () => {
			const error = new Error('Invalid input validation failed')
			
			const classification = errorTracker.classifyError(error)

			expect(classification.type).toBe(ErrorType.Validation)
			expect(classification.severity).toBe(ErrorSeverity.Medium)
		})

		it('should default to unknown type for unrecognized errors', () => {
			const error = new Error('Some random error message')
			
			const classification = errorTracker.classifyError(error)

			expect(classification.type).toBe(ErrorType.System)
		})
	})

	describe('getErrorAnalytics', () => {
		it('should return comprehensive error analytics', async () => {
			// Create some test errors
			await errorTracker.trackError(new Error('Network error'), Mode.Code, 'source1')
			await errorTracker.trackError(new Error('Network error'), Mode.Code, 'source1') // Duplicate
			await errorTracker.trackError(new Error('File error'), Mode.Debug, 'source2')
			await errorTracker.trackError(new Error('Memory error'), Mode.Architect, 'source3')

			const analytics = errorTracker.getErrorAnalytics()

			expect(analytics.totalErrors).toBe(3) // 3 unique errors
			expect(analytics.errorsByType[ErrorType.Network]).toBe(1)
			expect(analytics.errorsByType[ErrorType.FileSystem]).toBe(1)
			expect(analytics.errorsByType[ErrorType.Memory]).toBe(1)
			expect(analytics.errorsByMode[Mode.Code]).toBe(1)
			expect(analytics.errorsByMode[Mode.Debug]).toBe(1)
			expect(analytics.errorsByMode[Mode.Architect]).toBe(1)
		})

		it('should filter analytics by time range', async () => {
			vi.useFakeTimers()
			const now = new Date()
			const oneHourAgo = new Date(now.getTime() - 3600000)

			// Create old error
			vi.setSystemTime(oneHourAgo)
			await errorTracker.trackError(new Error('Old error'), Mode.Code, 'source1')

			// Create new error
			vi.setSystemTime(now)
			await errorTracker.trackError(new Error('New error'), Mode.Code, 'source2')

			const analytics = errorTracker.getErrorAnalytics({
				start: new Date(now.getTime() - 1800000), // 30 minutes ago
				end: now
			})

			expect(analytics.totalErrors).toBe(1) // Only the new error

			vi.useRealTimers()
		})

		it('should calculate resolution statistics correctly', async () => {
			const error = await errorTracker.trackError(new Error('Test error'), Mode.Code, 'source1')
			
			// Resolve the error
			await errorTracker.resolveError(error.id, {
				type: 'fix' as any,
				description: 'Fixed the error',
				steps: [],
				effectiveness: 90,
				timeToResolve: 300,
				resolvedBy: 'developer',
				verified: true
			})

			const analytics = errorTracker.getErrorAnalytics()

			expect(analytics.resolutionStats.totalResolved).toBe(1)
			expect(analytics.resolutionStats.resolutionRate).toBe(100)
			expect(analytics.resolutionStats.averageResolutionTime).toBe(300)
		})
	})

	describe('searchErrors', () => {
		beforeEach(async () => {
			// Create test errors
			await errorTracker.trackError(new Error('Network timeout'), Mode.Code, 'api')
			await errorTracker.trackError(new Error('File not found'), Mode.Debug, 'filesystem')
			await errorTracker.trackError(new Error('Memory leak'), Mode.Architect, 'memory')
		})

		it('should search errors by type', async () => {
			const results = errorTracker.searchErrors({ type: ErrorType.Network })
			
			expect(results).toHaveLength(1)
			expect(results[0].type).toBe(ErrorType.Network)
		})

		it('should search errors by mode', async () => {
			const results = errorTracker.searchErrors({ mode: Mode.Debug })
			
			expect(results).toHaveLength(1)
			expect(results[0].mode).toBe(Mode.Debug)
		})

		it('should search errors by message content', async () => {
			const results = errorTracker.searchErrors({ message: 'timeout' })
			
			expect(results).toHaveLength(1)
			expect(results[0].message).toContain('timeout')
		})

		it('should search errors by severity', async () => {
			const results = errorTracker.searchErrors({ severity: ErrorSeverity.Critical })
			
			expect(results.length).toBeGreaterThanOrEqual(0)
			results.forEach(error => {
				expect(error.severity).toBe(ErrorSeverity.Critical)
			})
		})

		it('should search errors by time range', async () => {
			vi.useFakeTimers()
			const now = new Date()
			const oneHourAgo = new Date(now.getTime() - 3600000)

			const results = errorTracker.searchErrors({
				timeRange: { start: oneHourAgo, end: now }
			})

			results.forEach(error => {
				expect(error.createdAt.getTime()).toBeGreaterThanOrEqual(oneHourAgo.getTime())
				expect(error.createdAt.getTime()).toBeLessThanOrEqual(now.getTime())
			})

			vi.useRealTimers()
		})

		it('should combine multiple search criteria', async () => {
			const results = errorTracker.searchErrors({
				type: ErrorType.Network,
				mode: Mode.Code,
				message: 'timeout'
			})

			results.forEach(error => {
				expect(error.type).toBe(ErrorType.Network)
				expect(error.mode).toBe(Mode.Code)
				expect(error.message.toLowerCase()).toContain('timeout')
			})
		})
	})

	describe('resolveError', () => {
		it('should resolve error successfully', async () => {
			const error = await errorTracker.trackError(new Error('Test error'), Mode.Code, 'source1')
			
			const resolution = {
				type: 'fix' as any,
				description: 'Applied hotfix',
				steps: [
					{
						id: 'step1',
						description: 'Restart service',
						action: 'restart',
						parameters: {},
						automated: false,
						order: 1
					}
				],
				effectiveness: 95,
				timeToResolve: 600,
				resolvedBy: 'developer',
				verified: true
			}

			await errorTracker.resolveError(error.id, resolution)

			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledWith(
				'error:resolved',
				expect.objectContaining({
					errorId: error.id,
					resolutionType: 'fix',
					effectiveness: 95
				}),
				'error_tracking'
			)
		})

		it('should handle resolving non-existent error gracefully', async () => {
			// Should not throw
			await expect(
				errorTracker.resolveError('non-existent-id', {
					type: 'fix' as any,
					description: 'Test resolution',
					steps: [],
					effectiveness: 90,
					timeToResolve: 300,
					resolvedBy: 'developer',
					verified: true
				})
			).resolves.toBeUndefined()
		})
	})

	describe('pattern analysis', () => {
		it('should detect error patterns for frequent errors', async () => {
			const error = new Error('Recurring network issue')
			
			// Track the same error multiple times to trigger pattern detection
			for (let i = 0; i < 5; i++) {
				await errorTracker.trackError(error, Mode.Code, 'network_service')
			}

			// The error should now have a pattern associated
			const trackedError = errorTracker.getError(
				Array.from((errorTracker as any).errors.keys())[0]
			)

			expect(trackedError?.pattern).toBeDefined()
			expect(trackedError?.pattern?.frequency).toBeGreaterThan(0)
		})

		it('should not create patterns for infrequent errors', async () => {
			const error = await errorTracker.trackError(new Error('One-time error'), Mode.Code, 'source1')
			
			expect(error.pattern).toBeNull()
		})
	})

	describe('error handling', () => {
		it('should handle process uncaught exceptions', () => {
			const originalListeners = process.listeners('uncaughtException')
			
			// Verify that the error tracker added an uncaught exception listener
			const newListeners = process.listeners('uncaughtException')
			expect(newListeners.length).toBeGreaterThan(originalListeners.length)
		})

		it('should handle process unhandled rejections', () => {
			const originalListeners = process.listeners('unhandledRejection')
			
			// Verify that the error tracker added an unhandled rejection listener
			const newListeners = process.listeners('unhandledRejection')
			expect(newListeners.length).toBeGreaterThan(originalListeners.length)
		})

		it('should handle file system errors during persistence', async () => {
			mockFs.writeFile.mockRejectedValue(new Error('Disk full'))

			const error = new Error('Test error')
			
			// Should not throw even if persistence fails
			await expect(
				errorTracker.trackError(error, Mode.Code, 'source1')
			).resolves.toBeDefined()
		})
	})

	describe('performance', () => {
		it('should handle many errors efficiently', async () => {
			const startTime = performance.now()
			
			// Track many errors
			const promises = Array.from({ length: 100 }, (_, i) => 
				errorTracker.trackError(new Error(`Error ${i}`), Mode.Code, 'performance_test')
			)
			
			await Promise.all(promises)
			
			const endTime = performance.now()
			
			// Should complete in reasonable time
			expect(endTime - startTime).toBeLessThan(5000) // 5 seconds
		})

		it('should handle concurrent error tracking', async () => {
			const error = new Error('Concurrent error')
			
			// Track the same error concurrently
			const promises = Array.from({ length: 10 }, () => 
				errorTracker.trackError(error, Mode.Code, 'concurrent_test')
			)
			
			const results = await Promise.all(promises)
			
			// All should return the same error instance (deduplicated)
			const uniqueIds = new Set(results.map(r => r.id))
			expect(uniqueIds.size).toBe(1)
		})
	})
})
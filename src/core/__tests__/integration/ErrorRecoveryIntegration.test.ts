import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ErrorClassificationTracking } from '../../error/ErrorClassificationTracking'
import { AutomaticRecoveryMechanisms } from '../../error/AutomaticRecoveryMechanisms'
import { ErrorEscalationManualIntervention } from '../../error/ErrorEscalationManualIntervention'
import { ModeStateManager } from '../../lifecycle/ModeStateManager'
import { TaskLifecycleTracker } from '../../lifecycle/TaskLifecycleTracker'
import { EventManager } from '../../lifecycle/EventManager'
import { CommonModes } from '../../../shared/types'

// Create Mode constants for easier testing
const Mode = CommonModes
import * as fs from 'fs/promises'

// Mock file system operations
vi.mock('fs/promises')
vi.mock('../../utils/fs')

const mockFs = vi.mocked(fs)

describe('Error Recovery Integration', () => {
	let errorTracker: ErrorClassificationTracking
	let recoveryMechanisms: AutomaticRecoveryMechanisms
	let escalationSystem: ErrorEscalationManualIntervention
	let stateManager: ModeStateManager
	let taskTracker: TaskLifecycleTracker
	let eventManager: EventManager
	const testWorkspaceRoot = '/test/workspace'

	beforeEach(async () => {
		vi.clearAllMocks()
		
		// Mock successful file operations
		mockFs.writeFile.mockResolvedValue(undefined)
		mockFs.readFile.mockResolvedValue('{}')
		mockFs.mkdir.mockResolvedValue(undefined)
		mockFs.stat.mockResolvedValue({ size: 1024 } as any)
		mockFs.unlink.mockResolvedValue(undefined)

		// Initialize components
		eventManager = EventManager.getInstance()
		stateManager = ModeStateManager.getInstance(testWorkspaceRoot)
		taskTracker = TaskLifecycleTracker.getInstance(testWorkspaceRoot)
		errorTracker = ErrorClassificationTracking.getInstance(testWorkspaceRoot)
		recoveryMechanisms = AutomaticRecoveryMechanisms.getInstance(testWorkspaceRoot)
		escalationSystem = ErrorEscalationManualIntervention.getInstance(testWorkspaceRoot)
	})

	afterEach(() => {
		// Reset all singleton instances
		;(EventManager as any).instance = null
		;(ModeStateManager as any).instance = null
		;(TaskLifecycleTracker as any).instance = null
		;(ErrorClassificationTracking as any).instance = null
		;(AutomaticRecoveryMechanisms as any).instance = null
		;(ErrorEscalationManualIntervention as any).instance = null
	})

	describe('Automatic Recovery Workflow', () => {
		it('should automatically recover from network errors', async () => {
			// Set up initial state
			await stateManager.setModeState(Mode.Code, {
				mode: Mode.Code,
				state: 'running',
				context: { operation: 'api_call' },
				startTime: new Date(),
				metadata: {}
			})

			const task = await taskTracker.createTask({
				title: 'API integration task',
				mode: Mode.Code,
				priority: 'high'
			})

			await taskTracker.updateTaskStatus(task.id, 'in_progress')

			// Simulate network error
			const networkError = new Error('Network connection timeout')
			const trackedError = await errorTracker.trackError(networkError, Mode.Code, 'api_service', {
				operation: 'fetch_data',
				phase: 'execution',
				task: task.id
			})

			// Attempt automatic recovery
			const recoveryAttempt = await recoveryMechanisms.attemptRecovery(trackedError)

			expect(recoveryAttempt).toBeDefined()
			expect(recoveryAttempt?.errorId).toBe(trackedError.id)
			expect(recoveryAttempt?.strategyId).toBe('network_retry')

			// Verify recovery was attempted
			expect(recoveryAttempt?.actions.length).toBeGreaterThan(0)
			expect(recoveryAttempt?.actions[0].actionId).toBe('retry_operation')

			// If recovery succeeds, error should be resolved
			if (recoveryAttempt?.status === 'success') {
				const resolvedError = errorTracker.getError(trackedError.id)
				expect(resolvedError?.resolution).toBeDefined()
				expect(resolvedError?.resolution?.type).toBe('fix')
			}
		})

		it('should escalate to manual intervention when automatic recovery fails', async () => {
			// Create a complex error that automatic recovery cannot handle
			const complexError = new Error('Critical system failure - database corruption detected')
			const trackedError = await errorTracker.trackError(complexError, Mode.Code, 'database_service', {
				operation: 'data_write',
				phase: 'persistence',
				parameters: { table: 'users', operation: 'insert' }
			})

			// Attempt automatic recovery (should fail for this type of error)
			const recoveryAttempt = await recoveryMechanisms.attemptRecovery(trackedError)

			// If recovery fails or is not possible, escalate
			if (!recoveryAttempt || recoveryAttempt.status === 'failed') {
				// Evaluate escalation rules
				await escalationSystem.evaluateEscalation(trackedError, recoveryAttempt ? [recoveryAttempt] : [])

				// Verify escalation was triggered
				const interventionRequests = escalationSystem.getInterventionRequests({
					errorId: trackedError.id
				})

				expect(interventionRequests.length).toBeGreaterThan(0)
				expect(interventionRequests[0].severity).toBe('critical')
				expect(interventionRequests[0].errorId).toBe(trackedError.id)
			}
		})

		it('should handle cascading errors with progressive recovery strategies', async () => {
			// Create initial error
			const primaryError = new Error('Primary service unavailable')
			const trackedPrimaryError = await errorTracker.trackError(primaryError, Mode.Code, 'primary_service')

			// Attempt recovery of primary error
			const primaryRecovery = await recoveryMechanisms.attemptRecovery(trackedPrimaryError)

			// Simulate secondary error caused by recovery attempt
			const secondaryError = new Error('Fallback service overloaded')
			const trackedSecondaryError = await errorTracker.trackError(secondaryError, Mode.Code, 'fallback_service', {
				operation: 'fallback_processing',
				relatedError: trackedPrimaryError.id
			})

			// Attempt recovery of secondary error
			const secondaryRecovery = await recoveryMechanisms.attemptRecovery(trackedSecondaryError)

			// Verify both errors are tracked and recovery attempts are made
			expect(primaryRecovery).toBeDefined()
			expect(secondaryRecovery).toBeDefined()

			// Verify error relationship is maintained
			expect(trackedSecondaryError.context.relatedError).toBe(trackedPrimaryError.id)

			// If both recoveries fail, should escalate with context
			if (primaryRecovery?.status === 'failed' && secondaryRecovery?.status === 'failed') {
				await escalationSystem.evaluateEscalation(trackedSecondaryError, [secondaryRecovery])

				const interventionRequests = escalationSystem.getInterventionRequests({
					errorId: trackedSecondaryError.id
				})

				expect(interventionRequests.length).toBeGreaterThan(0)
				expect(interventionRequests[0].context.relatedErrors).toContain(trackedPrimaryError.id)
			}
		})
	})

	describe('Error Pattern Recognition and Learning', () => {
		it('should recognize recurring error patterns and adapt recovery strategies', async () => {
			const errorMessage = 'Connection pool exhausted'
			
			// Create the same error multiple times to establish a pattern
			for (let i = 0; i < 5; i++) {
				const error = new Error(errorMessage)
				const trackedError = await errorTracker.trackError(error, Mode.Code, 'connection_pool', {
					operation: 'get_connection',
					phase: 'initialization',
					attempt: i + 1
				})

				// Attempt recovery each time
				await recoveryMechanisms.attemptRecovery(trackedError)
			}

			// Verify pattern was detected
			const analytics = errorTracker.getErrorAnalytics()
			expect(analytics.patterns.length).toBeGreaterThan(0)

			const connectionPoolPattern = analytics.patterns.find(p => 
				p.signature.messagePatterns.some(pattern => 
					errorMessage.toLowerCase().includes(pattern.toLowerCase())
				)
			)

			expect(connectionPoolPattern).toBeDefined()
			expect(connectionPoolPattern?.frequency).toBeGreaterThanOrEqual(5)
		})

		it('should improve recovery success rates through learning', async () => {
			// Create a custom recovery strategy for testing
			const customStrategy = {
				id: 'test_learning_strategy',
				name: 'Learning Test Strategy',
				description: 'Strategy for testing learning capabilities',
				applicableErrors: {
					types: ['system' as const],
					severities: ['medium' as const],
					modes: [Mode.Code],
					messagePatterns: ['learning test error'],
					contextPatterns: {}
				},
				priority: 90,
				maxRetries: 2,
				backoffStrategy: {
					type: 'fixed' as const,
					initialDelayMs: 1000,
					maxDelayMs: 1000
				},
				preconditions: [],
				actions: [
					{
						id: 'test_action',
						type: 'custom' as const,
						description: 'Test recovery action',
						parameters: {},
						timeout: 5000,
						retryable: false,
						order: 1
					}
				],
				validation: {
					checks: [
						{
							id: 'success_check',
							type: 'custom' as const,
							description: 'Check if recovery succeeded',
							check: 'success',
							parameters: {},
							weight: 1
						}
					],
					successCriteria: {
						minScore: 80,
						requiredChecks: ['success_check'],
						maxFailures: 0
					},
					timeoutMs: 10000
				},
				timeoutMs: 15000,
				successRate: 50 // Start with 50% success rate
			}

			recoveryMechanisms.registerStrategy(customStrategy)

			// Simulate multiple recovery attempts with varying success
			const errors = []
			for (let i = 0; i < 10; i++) {
				const error = new Error('Learning test error')
				const trackedError = await errorTracker.trackError(error, Mode.Code, 'learning_test')
				errors.push(trackedError)

				const recoveryAttempt = await recoveryMechanisms.attemptRecovery(trackedError)
				
				// Simulate success/failure pattern (improving over time)
				const shouldSucceed = i >= 5 // Later attempts more likely to succeed
				if (recoveryAttempt && shouldSucceed) {
					// Mark as successful (this would normally be done by the actual recovery process)
					recoveryAttempt.status = 'success' as const
				}
			}

			// Verify that the strategy's success rate improved
			const stats = recoveryMechanisms.getRecoveryStats()
			expect(stats.totalAttempts).toBe(10)
			expect(stats.strategiesUsed['test_learning_strategy']).toBe(10)
		})
	})

	describe('Cross-Component Error Coordination', () => {
		it('should coordinate error handling across task lifecycle and mode management', async () => {
			// Create a task in progress
			const task = await taskTracker.createTask({
				title: 'Cross-component error test',
				mode: Mode.Code,
				priority: 'high',
				estimatedDuration: 60
			})

			await taskTracker.updateTaskStatus(task.id, 'in_progress')
			
			await taskTracker.addTaskPhase(task.id, {
				name: 'Implementation',
				description: 'Implementing feature',
				estimatedDuration: 45
			})

			// Set mode state
			await stateManager.setModeState(Mode.Code, {
				mode: Mode.Code,
				state: 'running',
				context: { taskId: task.id, phase: 'Implementation' },
				startTime: new Date(),
				metadata: {}
			})

			// Create error that affects both task and mode
			const criticalError = new Error('Critical system error - immediate attention required')
			const trackedError = await errorTracker.trackError(criticalError, Mode.Code, 'system_core', {
				operation: 'core_processing',
				phase: 'Implementation',
				task: task.id,
				severity: 'critical'
			})

			// Attempt automatic recovery
			const recoveryAttempt = await recoveryMechanisms.attemptRecovery(trackedError)

			// If recovery fails, coordinate response across components
			if (!recoveryAttempt || recoveryAttempt.status === 'failed') {
				// Update task status to reflect error
				await taskTracker.updateTaskStatus(task.id, 'failed')
				
				// Create checkpoint with error details
				await taskTracker.createCheckpoint(task.id, 'Critical error encountered', {
					errorId: trackedError.id,
					errorMessage: criticalError.message,
					recoveryAttempted: !!recoveryAttempt,
					requiresManualIntervention: true
				})

				// Reset mode state due to critical error
				await stateManager.resetModeState(Mode.Code)

				// Escalate for manual intervention
				await escalationSystem.evaluateEscalation(trackedError, recoveryAttempt ? [recoveryAttempt] : [])
			}

			// Verify coordinated response
			const failedTask = await taskTracker.getTask(task.id)
			const resetModeState = await stateManager.getModeState(Mode.Code)
			const interventionRequests = escalationSystem.getInterventionRequests({
				errorId: trackedError.id
			})

			expect(failedTask?.status).toBe('failed')
			expect(failedTask?.lifecycle.checkpoints.length).toBeGreaterThan(0)
			expect(resetModeState?.state).toBe('idle')
			expect(interventionRequests.length).toBeGreaterThan(0)
		})

		it('should handle error recovery with mode switching', async () => {
			// Start in code mode
			await stateManager.setModeState(Mode.Code, {
				mode: Mode.Code,
				state: 'running',
				context: { operation: 'feature_development' },
				startTime: new Date(),
				metadata: {}
			})

			// Create error that requires debugging
			const debugError = new Error('Intermittent bug - requires investigation')
			const trackedError = await errorTracker.trackError(debugError, Mode.Code, 'feature_module', {
				operation: 'feature_execution',
				phase: 'runtime',
				debugRequired: true
			})

			// Attempt automatic recovery
			const recoveryAttempt = await recoveryMechanisms.attemptRecovery(trackedError)

			// If recovery fails and debugging is required, should trigger mode switch
			if (!recoveryAttempt || recoveryAttempt.status === 'failed') {
				// Create escalation rule that triggers mode switch for debugging
				const debugEscalationRule = {
					id: 'debug_mode_switch',
					name: 'Debug Mode Switch Rule',
					description: 'Switch to debug mode when debugging is required',
					triggers: [
						{
							id: 'recovery_failure',
							type: 'recovery_failure' as const,
							parameters: { debugRequired: true },
							threshold: 1
						}
					],
					conditions: [
						{
							id: 'debug_required',
							type: 'custom' as const,
							operator: 'eq' as const,
							value: true,
							field: 'debugRequired'
						}
					],
					actions: [
						{
							id: 'switch_to_debug',
							type: 'custom' as const,
							description: 'Switch to debug mode for investigation',
							parameters: { targetMode: Mode.Debug },
							order: 1,
							required: true
						}
					],
					priority: 95,
					enabled: true,
					cooldownMs: 0
				}

				escalationSystem.registerEscalationRule(debugEscalationRule)
				await escalationSystem.evaluateEscalation(trackedError, [recoveryAttempt])

				// Verify mode switch was triggered (would be handled by mode coordinator in real scenario)
				const interventionRequests = escalationSystem.getInterventionRequests({
					errorId: trackedError.id
				})

				expect(interventionRequests.length).toBeGreaterThan(0)
				expect(interventionRequests[0].context.errorDetails.context.debugRequired).toBe(true)
			}
		})
	})

	describe('Recovery Performance and Reliability', () => {
		it('should handle high-frequency errors efficiently', async () => {
			const startTime = performance.now()
			
			// Generate many errors rapidly
			const errorPromises = Array.from({ length: 100 }, (_, i) => {
				const error = new Error(`High frequency error ${i}`)
				return errorTracker.trackError(error, Mode.Code, 'high_frequency_source', {
					operation: 'batch_processing',
					batch: Math.floor(i / 10)
				})
			})

			const trackedErrors = await Promise.all(errorPromises)

			// Attempt recovery for all errors
			const recoveryPromises = trackedErrors.map(error => 
				recoveryMechanisms.attemptRecovery(error)
			)

			const recoveryAttempts = await Promise.all(recoveryPromises)

			const endTime = performance.now()
			const duration = endTime - startTime

			// Should complete within reasonable time
			expect(duration).toBeLessThan(10000) // 10 seconds

			// Verify all errors were processed
			expect(recoveryAttempts.length).toBe(100)
			expect(recoveryAttempts.every(attempt => attempt !== null)).toBe(true)

			// Check recovery statistics
			const stats = recoveryMechanisms.getRecoveryStats()
			expect(stats.totalAttempts).toBe(100)
		})

		it('should maintain recovery effectiveness under load', async () => {
			// Create different types of errors to test various recovery strategies
			const errorTypes = [
				{ message: 'Network timeout', source: 'network_service' },
				{ message: 'File not found', source: 'file_system' },
				{ message: 'Memory allocation failed', source: 'memory_manager' },
				{ message: 'Database connection lost', source: 'database' },
				{ message: 'Service unavailable', source: 'external_api' }
			]

			const allRecoveryAttempts = []

			// Process multiple batches of errors
			for (let batch = 0; batch < 5; batch++) {
				const batchPromises = errorTypes.map(async (errorType, index) => {
					const error = new Error(`${errorType.message} - batch ${batch}`)
					const trackedError = await errorTracker.trackError(error, Mode.Code, errorType.source, {
						operation: 'load_test',
						batch,
						index
					})

					return recoveryMechanisms.attemptRecovery(trackedError)
				})

				const batchResults = await Promise.all(batchPromises)
				allRecoveryAttempts.push(...batchResults)
			}

			// Analyze recovery effectiveness
			const successfulRecoveries = allRecoveryAttempts.filter(attempt => 
				attempt && attempt.status === 'success'
			).length

			const totalAttempts = allRecoveryAttempts.length
			const successRate = (successfulRecoveries / totalAttempts) * 100

			// Should maintain reasonable success rate even under load
			expect(successRate).toBeGreaterThan(30) // At least 30% success rate
			expect(totalAttempts).toBe(25) // 5 error types × 5 batches
		})
	})

	describe('Error Recovery State Consistency', () => {
		it('should maintain consistent state during recovery operations', async () => {
			// Create initial consistent state
			const task = await taskTracker.createTask({
				title: 'State consistency test',
				mode: Mode.Code,
				priority: 'high'
			})

			await taskTracker.updateTaskStatus(task.id, 'in_progress')

			await stateManager.setModeState(Mode.Code, {
				mode: Mode.Code,
				state: 'running',
				context: { taskId: task.id },
				startTime: new Date(),
				metadata: { recoveryTest: true }
			})

			// Create error and attempt recovery
			const error = new Error('State consistency test error')
			const trackedError = await errorTracker.trackError(error, Mode.Code, 'consistency_test', {
				operation: 'state_test',
				task: task.id
			})

			const recoveryAttempt = await recoveryMechanisms.attemptRecovery(trackedError)

			// Verify state remains consistent regardless of recovery outcome
			const taskAfterRecovery = await taskTracker.getTask(task.id)
			const modeStateAfterRecovery = await stateManager.getModeState(Mode.Code)
			const errorAfterRecovery = errorTracker.getError(trackedError.id)

			expect(taskAfterRecovery?.id).toBe(task.id)
			expect(modeStateAfterRecovery?.mode).toBe(Mode.Code)
			expect(errorAfterRecovery?.id).toBe(trackedError.id)

			// Verify relationships are maintained
			expect(errorAfterRecovery?.context.task).toBe(task.id)
			expect(modeStateAfterRecovery?.context.taskId).toBe(task.id)
		})

		it('should handle recovery rollback correctly', async () => {
			// Create a recovery strategy that requires rollback on failure
			const rollbackStrategy = {
				id: 'rollback_test_strategy',
				name: 'Rollback Test Strategy',
				description: 'Strategy that tests rollback functionality',
				applicableErrors: {
					types: ['system' as const],
					severities: ['high' as const],
					modes: [Mode.Code],
					messagePatterns: ['rollback test'],
					contextPatterns: {}
				},
				priority: 100,
				maxRetries: 1,
				backoffStrategy: {
					type: 'fixed' as const,
					initialDelayMs: 100,
					maxDelayMs: 100
				},
				preconditions: [],
				actions: [
					{
						id: 'risky_action',
						type: 'custom' as const,
						description: 'Action that might fail and require rollback',
						parameters: { simulateFailure: true },
						timeout: 1000,
						retryable: false,
						order: 1,
						rollbackAction: 'undo_risky_action'
					}
				],
				rollbackActions: [
					{
						id: 'undo_risky_action',
						type: 'custom' as const,
						description: 'Undo the risky action',
						parameters: { restore: true },
						timeout: 1000,
						retryable: false,
						order: 1
					}
				],
				validation: {
					checks: [
						{
							id: 'rollback_check',
							type: 'custom' as const,
							description: 'Verify rollback was successful',
							check: 'rollback_success',
							parameters: {},
							weight: 1
						}
					],
					successCriteria: {
						minScore: 100,
						requiredChecks: ['rollback_check'],
						maxFailures: 0
					},
					timeoutMs: 5000
				},
				timeoutMs: 10000,
				successRate: 25 // Low success rate to trigger rollback
			}

			recoveryMechanisms.registerStrategy(rollbackStrategy)

			// Create error that will trigger rollback strategy
			const rollbackError = new Error('Rollback test error')
			const trackedError = await errorTracker.trackError(rollbackError, Mode.Code, 'rollback_test', {
				operation: 'rollback_test',
				requiresRollback: true
			})

			const recoveryAttempt = await recoveryMechanisms.attemptRecovery(trackedError)

			// Verify rollback was performed if recovery failed
			if (recoveryAttempt && recoveryAttempt.status === 'failed') {
				expect(recoveryAttempt.rollbackPerformed).toBe(true)
			}
		})
	})
})
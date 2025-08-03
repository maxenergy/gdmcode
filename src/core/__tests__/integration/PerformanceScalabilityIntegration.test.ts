import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ModeStateManager } from '../../lifecycle/ModeStateManager'
import { TaskLifecycleTracker } from '../../lifecycle/TaskLifecycleTracker'
import { EventManager } from '../../lifecycle/EventManager'
import { ModeCoordinator } from '../../coordination/ModeCoordinator'
import { ErrorClassificationTracking } from '../../error/ErrorClassificationTracking'
import { AutomaticRecoveryMechanisms } from '../../error/AutomaticRecoveryMechanisms'
import { WorkflowContextManager } from '../../lifecycle/WorkflowContextManager'
import { CommonModes } from '../../../shared/types'

// Create Mode constants for easier testing
const Mode = CommonModes
import * as fs from 'fs/promises'

// Mock file system operations
vi.mock('fs/promises')
vi.mock('../../utils/fs')

const mockFs = vi.mocked(fs)

describe('Performance and Scalability Integration', () => {
	let stateManager: ModeStateManager
	let taskTracker: TaskLifecycleTracker
	let eventManager: EventManager
	let modeCoordinator: ModeCoordinator
	let errorTracker: ErrorClassificationTracking
	let recoveryMechanisms: AutomaticRecoveryMechanisms
	let contextManager: WorkflowContextManager
	const testWorkspaceRoot = '/test/workspace'

	beforeEach(async () => {
		vi.clearAllMocks()
		
		// Mock successful file operations
		mockFs.writeFile.mockResolvedValue(undefined)
		mockFs.readFile.mockResolvedValue('{}')
		mockFs.mkdir.mockResolvedValue(undefined)
		mockFs.stat.mockResolvedValue({ size: 1024 } as any)
		mockFs.unlink.mockResolvedValue(undefined)

		// Initialize all components
		eventManager = EventManager.getInstance()
		stateManager = ModeStateManager.getInstance(testWorkspaceRoot)
		taskTracker = TaskLifecycleTracker.getInstance(testWorkspaceRoot)
		contextManager = WorkflowContextManager.getInstance(testWorkspaceRoot)
		modeCoordinator = ModeCoordinator.getInstance(testWorkspaceRoot)
		errorTracker = ErrorClassificationTracking.getInstance(testWorkspaceRoot)
		recoveryMechanisms = AutomaticRecoveryMechanisms.getInstance(testWorkspaceRoot)
	})

	afterEach(() => {
		// Reset all singleton instances
		;(EventManager as any).instance = null
		;(ModeStateManager as any).instance = null
		;(TaskLifecycleTracker as any).instance = null
		;(WorkflowContextManager as any).instance = null
		;(ModeCoordinator as any).instance = null
		;(ErrorClassificationTracking as any).instance = null
		;(AutomaticRecoveryMechanisms as any).instance = null
	})

	describe('High-Volume Task Processing', () => {
		it('should handle 1000+ concurrent task operations efficiently', async () => {
			const startTime = performance.now()
			const taskCount = 1000

			// Create tasks in batches to avoid overwhelming the system
			const batchSize = 100
			const batches = Math.ceil(taskCount / batchSize)
			const allTasks = []

			for (let batch = 0; batch < batches; batch++) {
				const batchTasks = Array.from({ length: Math.min(batchSize, taskCount - batch * batchSize) }, (_, i) =>
					taskTracker.createTask({
						title: `Performance test task ${batch * batchSize + i}`,
						description: `Batch ${batch}, Task ${i}`,
						mode: i % 2 === 0 ? Mode.Code : Mode.Debug,
						priority: i % 3 === 0 ? 'high' : 'medium',
						estimatedDuration: 30 + (i % 60)
					})
				)

				const batchResults = await Promise.all(batchTasks)
				allTasks.push(...batchResults)

				// Small delay between batches to prevent overwhelming
				await new Promise(resolve => setTimeout(resolve, 10))
			}

			// Update all tasks to in_progress
			const updatePromises = allTasks.map(task =>
				taskTracker.updateTaskStatus(task.id, 'in_progress')
			)
			await Promise.all(updatePromises)

			// Add phases to tasks
			const phasePromises = allTasks.map((task, i) =>
				taskTracker.addTaskPhase(task.id, {
					name: `Phase ${i % 3}`,
					description: `Processing phase for task ${i}`,
					estimatedDuration: 15
				})
			)
			await Promise.all(phasePromises)

			// Complete all tasks
			const completePromises = allTasks.map(task =>
				taskTracker.updateTaskStatus(task.id, 'completed')
			)
			await Promise.all(completePromises)

			const endTime = performance.now()
			const duration = endTime - startTime

			// Performance expectations
			expect(duration).toBeLessThan(30000) // Should complete within 30 seconds
			expect(allTasks.length).toBe(taskCount)

			// Verify all tasks were processed correctly
			const completedTasks = await Promise.all(
				allTasks.slice(0, 10).map(task => taskTracker.getTask(task.id)) // Sample check
			)

			completedTasks.forEach(task => {
				expect(task?.status).toBe('completed')
				expect(task?.lifecycle.phases.length).toBe(1)
			})

			// Check task metrics
			const metrics = await taskTracker.getTaskMetrics()
			expect(metrics.completedTasks).toBe(taskCount)
			expect(metrics.averageDuration).toBeGreaterThan(0)

			console.log(`Processed ${taskCount} tasks in ${duration.toFixed(2)}ms`)
		})

		it('should maintain performance with complex task hierarchies', async () => {
			const startTime = performance.now()
			
			// Create a complex hierarchy: 10 parent tasks, each with 10 subtasks
			const parentTasks = await Promise.all(
				Array.from({ length: 10 }, (_, i) =>
					taskTracker.createTask({
						title: `Parent task ${i}`,
						description: `Parent task for hierarchy test`,
						mode: Mode.Orchestrator,
						priority: 'high',
						estimatedDuration: 300
					})
				)
			)

			// Create subtasks for each parent
			const subtaskPromises = parentTasks.flatMap((parentTask, parentIndex) =>
				Array.from({ length: 10 }, (_, i) =>
					taskTracker.createTask({
						title: `Subtask ${parentIndex}-${i}`,
						description: `Subtask ${i} of parent ${parentIndex}`,
						mode: i % 2 === 0 ? Mode.Code : Mode.Debug,
						priority: 'medium',
						estimatedDuration: 30,
						dependencies: [parentTask.id]
					})
				)
			)

			const subtasks = await Promise.all(subtaskPromises)

			// Process all tasks through their lifecycle
			const allTasks = [...parentTasks, ...subtasks]
			
			// Start parent tasks
			await Promise.all(
				parentTasks.map(task => taskTracker.updateTaskStatus(task.id, 'in_progress'))
			)

			// Complete parent tasks
			await Promise.all(
				parentTasks.map(task => taskTracker.updateTaskStatus(task.id, 'completed'))
			)

			// Start and complete subtasks
			await Promise.all(
				subtasks.map(task => taskTracker.updateTaskStatus(task.id, 'in_progress'))
			)

			await Promise.all(
				subtasks.map(task => taskTracker.updateTaskStatus(task.id, 'completed'))
			)

			const endTime = performance.now()
			const duration = endTime - startTime

			// Performance expectations for hierarchical processing
			expect(duration).toBeLessThan(15000) // Should complete within 15 seconds
			expect(allTasks.length).toBe(110) // 10 parents + 100 subtasks

			// Verify dependency relationships were maintained
			const sampleSubtask = await taskTracker.getTask(subtasks[0].id)
			expect(sampleSubtask?.dependencies).toContain(parentTasks[0].id)

			console.log(`Processed hierarchical tasks in ${duration.toFixed(2)}ms`)
		})
	})

	describe('Concurrent Mode Operations', () => {
		it('should handle rapid mode switching under load', async () => {
			const startTime = performance.now()
			const switchCount = 200

			// Set up initial orchestrator state
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: { loadTest: true },
				startTime: new Date(),
				metadata: {}
			})

			// Create rapid mode switch requests
			const modes = [Mode.Code, Mode.Debug, Mode.Architect, Mode.Ask]
			const switchPromises = Array.from({ length: switchCount }, (_, i) => {
				const targetMode = modes[i % modes.length]
				return modeCoordinator.requestModeSwitch({
					fromMode: Mode.Orchestrator,
					toMode: targetMode,
					reason: `Load test switch ${i}`,
					priority: i % 3 === 0 ? 'high' : 'medium',
					context: { switchIndex: i }
				})
			})

			const switchResults = await Promise.all(switchPromises)

			const endTime = performance.now()
			const duration = endTime - startTime

			// Performance expectations
			expect(duration).toBeLessThan(10000) // Should complete within 10 seconds

			// Verify switch handling
			const successfulSwitches = switchResults.filter(result => result.success)
			expect(successfulSwitches.length).toBeGreaterThan(0)

			// Check coordination metrics
			const metrics = modeCoordinator.getCoordinationMetrics()
			expect(metrics.totalSwitchRequests).toBe(switchCount)

			console.log(`Processed ${switchCount} mode switches in ${duration.toFixed(2)}ms`)
		})

		it('should maintain message throughput under high load', async () => {
			const startTime = performance.now()
			const messageCount = 500

			// Send high volume of messages between modes
			const messagePromises = Array.from({ length: messageCount }, (_, i) => {
				const fromMode = i % 2 === 0 ? Mode.Orchestrator : Mode.Code
				const toMode = i % 2 === 0 ? Mode.Code : Mode.Debug

				return modeCoordinator.sendMessage({
					from: fromMode,
					to: toMode,
					type: 'task_request',
					payload: {
						messageIndex: i,
						data: `Load test message ${i}`,
						timestamp: Date.now()
					},
					correlationId: `load-test-${i}`
				})
			})

			await Promise.all(messagePromises)

			const endTime = performance.now()
			const duration = endTime - startTime

			// Performance expectations
			expect(duration).toBeLessThan(5000) // Should complete within 5 seconds

			// Verify message handling
			const metrics = modeCoordinator.getCoordinationMetrics()
			expect(metrics.totalMessages).toBe(messageCount)

			console.log(`Processed ${messageCount} messages in ${duration.toFixed(2)}ms`)
		})
	})

	describe('Error Processing Scalability', () => {
		it('should handle high-frequency error tracking efficiently', async () => {
			const startTime = performance.now()
			const errorCount = 500

			// Generate many errors rapidly
			const errorPromises = Array.from({ length: errorCount }, (_, i) => {
				const error = new Error(`Load test error ${i}`)
				const mode = i % 2 === 0 ? Mode.Code : Mode.Debug
				const source = `load_test_source_${i % 10}`

				return errorTracker.trackError(error, mode, source, {
					operation: 'load_test',
					batch: Math.floor(i / 50),
					index: i,
					timestamp: Date.now()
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

			// Performance expectations
			expect(duration).toBeLessThan(20000) // Should complete within 20 seconds
			expect(trackedErrors.length).toBe(errorCount)
			expect(recoveryAttempts.length).toBe(errorCount)

			// Verify error processing
			const stats = recoveryMechanisms.getRecoveryStats()
			expect(stats.totalAttempts).toBe(errorCount)

			console.log(`Processed ${errorCount} errors in ${duration.toFixed(2)}ms`)
		})

		it('should maintain error analytics performance with large datasets', async () => {
			const startTime = performance.now()

			// Create diverse error patterns
			const errorPatterns = [
				'Network timeout',
				'Database connection failed',
				'File not found',
				'Memory allocation error',
				'Service unavailable',
				'Authentication failed',
				'Permission denied',
				'Invalid configuration',
				'Resource exhausted',
				'Operation cancelled'
			]

			// Generate errors with patterns (50 of each pattern)
			const allErrorPromises = errorPatterns.flatMap(pattern =>
				Array.from({ length: 50 }, (_, i) => {
					const error = new Error(`${pattern} - instance ${i}`)
					return errorTracker.trackError(error, Mode.Code, 'pattern_test', {
						operation: 'pattern_analysis',
						pattern,
						instance: i
					})
				})
			)

			await Promise.all(allErrorPromises)

			// Analyze patterns
			const analytics = errorTracker.getErrorAnalytics()

			const endTime = performance.now()
			const duration = endTime - startTime

			// Performance expectations
			expect(duration).toBeLessThan(10000) // Should complete within 10 seconds
			expect(analytics.patterns.length).toBeGreaterThan(0)

			// Verify pattern detection
			const networkPattern = analytics.patterns.find(p =>
				p.signature.messagePatterns.some(mp => mp.toLowerCase().includes('network'))
			)
			expect(networkPattern?.frequency).toBeGreaterThanOrEqual(50)

			console.log(`Analyzed error patterns in ${duration.toFixed(2)}ms`)
		})
	})

	describe('Memory and Resource Management', () => {
		it('should maintain stable memory usage during extended operations', async () => {
			const initialMemory = process.memoryUsage()
			
			// Perform extended operations
			for (let cycle = 0; cycle < 10; cycle++) {
				// Create and complete tasks
				const tasks = await Promise.all(
					Array.from({ length: 50 }, (_, i) =>
						taskTracker.createTask({
							title: `Memory test task ${cycle}-${i}`,
							mode: Mode.Code,
							priority: 'medium'
						})
					)
				)

				// Process tasks through lifecycle
				await Promise.all(tasks.map(task => 
					taskTracker.updateTaskStatus(task.id, 'in_progress')
				))

				await Promise.all(tasks.map(task =>
					taskTracker.updateTaskStatus(task.id, 'completed')
				))

				// Create and resolve errors
				const errors = await Promise.all(
					Array.from({ length: 20 }, (_, i) => {
						const error = new Error(`Memory test error ${cycle}-${i}`)
						return errorTracker.trackError(error, Mode.Code, 'memory_test')
					})
				)

				await Promise.all(errors.map(error =>
					recoveryMechanisms.attemptRecovery(error)
				))

				// Force garbage collection if available
				if (global.gc) {
					global.gc()
				}

				// Check memory usage periodically
				if (cycle % 3 === 0) {
					const currentMemory = process.memoryUsage()
					const heapGrowth = currentMemory.heapUsed - initialMemory.heapUsed
					
					// Memory growth should be reasonable (less than 100MB)
					expect(heapGrowth).toBeLessThan(100 * 1024 * 1024)
				}
			}

			const finalMemory = process.memoryUsage()
			const totalHeapGrowth = finalMemory.heapUsed - initialMemory.heapUsed

			// Total memory growth should be reasonable
			expect(totalHeapGrowth).toBeLessThan(200 * 1024 * 1024) // Less than 200MB growth

			console.log(`Memory growth: ${(totalHeapGrowth / 1024 / 1024).toFixed(2)}MB`)
		})

		it('should handle resource cleanup efficiently', async () => {
			const startTime = performance.now()

			// Create resources that need cleanup
			const workflows = await Promise.all(
				Array.from({ length: 100 }, (_, i) =>
					contextManager.createWorkflowContext(`cleanup-test-${i}`, {
						name: `Cleanup Test Workflow ${i}`,
						description: 'Testing resource cleanup'
					})
				)
			)

			// Create tasks and errors associated with workflows
			const tasks = await Promise.all(
				workflows.map((workflowId, i) =>
					taskTracker.createTask({
						title: `Cleanup test task ${i}`,
						mode: Mode.Code,
						priority: 'medium',
						metadata: { workflowId }
					})
				)
			)

			const errors = await Promise.all(
				workflows.map((workflowId, i) => {
					const error = new Error(`Cleanup test error ${i}`)
					return errorTracker.trackError(error, Mode.Code, 'cleanup_test', {
						workflowId,
						cleanup: true
					})
				})
			)

			// Simulate cleanup operations
			await Promise.all(tasks.map(task =>
				taskTracker.updateTaskStatus(task.id, 'completed')
			))

			await Promise.all(errors.map(error =>
				errorTracker.resolveError(error.id, {
					type: 'fix',
					description: 'Cleanup test resolution',
					steps: [],
					effectiveness: 100,
					timeToResolve: 1000,
					resolvedBy: 'cleanup_test',
					verified: true
				})
			))

			const endTime = performance.now()
			const duration = endTime - startTime

			// Performance expectations for cleanup
			expect(duration).toBeLessThan(5000) // Should complete within 5 seconds

			// Verify cleanup was effective
			const metrics = await taskTracker.getTaskMetrics()
			expect(metrics.completedTasks).toBe(100)

			console.log(`Cleanup operations completed in ${duration.toFixed(2)}ms`)
		})
	})

	describe('Concurrent Workflow Processing', () => {
		it('should handle multiple concurrent workflows efficiently', async () => {
			const startTime = performance.now()
			const workflowCount = 50

			// Create multiple concurrent workflows
			const workflowPromises = Array.from({ length: workflowCount }, async (_, i) => {
				const workflowId = `concurrent-workflow-${i}`
				
				// Create workflow context
				await contextManager.createWorkflowContext(workflowId, {
					name: `Concurrent Workflow ${i}`,
					description: `Testing concurrent workflow processing`,
					metadata: { index: i, priority: i % 3 === 0 ? 'high' : 'medium' }
				})

				// Create tasks for the workflow
				const task1 = await taskTracker.createTask({
					title: `Planning task ${i}`,
					mode: Mode.Architect,
					priority: 'high',
					metadata: { workflowId, phase: 'planning' }
				})

				const task2 = await taskTracker.createTask({
					title: `Implementation task ${i}`,
					mode: Mode.Code,
					priority: 'medium',
					dependencies: [task1.id],
					metadata: { workflowId, phase: 'implementation' }
				})

				// Process tasks
				await taskTracker.updateTaskStatus(task1.id, 'in_progress')
				await taskTracker.updateTaskStatus(task1.id, 'completed')
				
				await taskTracker.updateTaskStatus(task2.id, 'in_progress')
				await taskTracker.updateTaskStatus(task2.id, 'completed')

				return { workflowId, tasks: [task1, task2] }
			})

			const workflows = await Promise.all(workflowPromises)

			const endTime = performance.now()
			const duration = endTime - startTime

			// Performance expectations
			expect(duration).toBeLessThan(20000) // Should complete within 20 seconds
			expect(workflows.length).toBe(workflowCount)

			// Verify all workflows completed successfully
			workflows.forEach(workflow => {
				expect(workflow.tasks.length).toBe(2)
			})

			// Check final metrics
			const taskMetrics = await taskTracker.getTaskMetrics()
			expect(taskMetrics.completedTasks).toBe(workflowCount * 2)

			console.log(`Processed ${workflowCount} concurrent workflows in ${duration.toFixed(2)}ms`)
		})

		it('should maintain coordination quality under concurrent load', async () => {
			const startTime = performance.now()
			const concurrentOperations = 100

			// Set up initial state
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: { concurrentTest: true },
				startTime: new Date(),
				metadata: {}
			})

			// Perform concurrent operations
			const operationPromises = Array.from({ length: concurrentOperations }, async (_, i) => {
				// Mix of different operations
				const operations = []

				// Mode switch request
				operations.push(
					modeCoordinator.requestModeSwitch({
						fromMode: Mode.Orchestrator,
						toMode: Mode.Code,
						reason: `Concurrent operation ${i}`,
						priority: 'medium',
						context: { operationIndex: i }
					})
				)

				// Message sending
				operations.push(
					modeCoordinator.sendMessage({
						from: Mode.Orchestrator,
						to: Mode.Code,
						type: 'task_request',
						payload: { operationIndex: i },
						correlationId: `concurrent-${i}`
					})
				)

				// Task creation
				operations.push(
					taskTracker.createTask({
						title: `Concurrent task ${i}`,
						mode: Mode.Code,
						priority: 'medium'
					})
				)

				return Promise.all(operations)
			})

			const results = await Promise.all(operationPromises)

			const endTime = performance.now()
			const duration = endTime - startTime

			// Performance expectations
			expect(duration).toBeLessThan(15000) // Should complete within 15 seconds
			expect(results.length).toBe(concurrentOperations)

			// Verify coordination metrics
			const metrics = modeCoordinator.getCoordinationMetrics()
			expect(metrics.totalSwitchRequests).toBe(concurrentOperations)
			expect(metrics.totalMessages).toBe(concurrentOperations)

			console.log(`Handled ${concurrentOperations} concurrent operations in ${duration.toFixed(2)}ms`)
		})
	})

	describe('System Stress Testing', () => {
		it('should maintain stability under extreme load', async () => {
			const startTime = performance.now()
			
			// Extreme load test - push system to limits
			const extremeOperations = async () => {
				const promises = []

				// Create 200 tasks rapidly
				for (let i = 0; i < 200; i++) {
					promises.push(
						taskTracker.createTask({
							title: `Stress test task ${i}`,
							mode: i % 4 === 0 ? Mode.Code : i % 4 === 1 ? Mode.Debug : i % 4 === 2 ? Mode.Architect : Mode.Ask,
							priority: i % 3 === 0 ? 'high' : 'medium'
						})
					)
				}

				// Generate 100 errors
				for (let i = 0; i < 100; i++) {
					promises.push(
						errorTracker.trackError(
							new Error(`Stress test error ${i}`),
							Mode.Code,
							`stress_source_${i % 10}`,
							{ stressTest: true, index: i }
						)
					)
				}

				// Send 150 messages
				for (let i = 0; i < 150; i++) {
					promises.push(
						modeCoordinator.sendMessage({
							from: Mode.Orchestrator,
							to: Mode.Code,
							type: 'task_request',
							payload: { stressIndex: i },
							correlationId: `stress-${i}`
						})
					)
				}

				return Promise.all(promises)
			}

			// Execute extreme operations
			const results = await extremeOperations()

			const endTime = performance.now()
			const duration = endTime - startTime

			// System should remain stable even under extreme load
			expect(duration).toBeLessThan(30000) // Should complete within 30 seconds
			expect(results.length).toBe(450) // 200 tasks + 100 errors + 150 messages

			// Verify system metrics are reasonable
			const taskMetrics = await taskTracker.getTaskMetrics()
			const coordinationMetrics = modeCoordinator.getCoordinationMetrics()
			const recoveryStats = recoveryMechanisms.getRecoveryStats()

			expect(taskMetrics.totalTasks).toBeGreaterThanOrEqual(200)
			expect(coordinationMetrics.totalMessages).toBeGreaterThanOrEqual(150)
			expect(recoveryStats.totalAttempts).toBeGreaterThanOrEqual(100)

			console.log(`System remained stable under extreme load: ${duration.toFixed(2)}ms`)
		})
	})
})
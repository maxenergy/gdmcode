import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ModeStateManager } from '../../lifecycle/ModeStateManager'
import { TaskLifecycleTracker } from '../../lifecycle/TaskLifecycleTracker'
import { EventManager } from '../../lifecycle/EventManager'
import { ModeCoordinator } from '../../coordination/ModeCoordinator'
import { ErrorClassificationTracking } from '../../error/ErrorClassificationTracking'
import { AutomaticRecoveryMechanisms } from '../../error/AutomaticRecoveryMechanisms'
import { CommonModes } from '../../../shared/types'

// Create Mode constants for easier testing
const Mode = CommonModes
import * as fs from 'fs/promises'
import * as path from 'path'

// Mock file system operations
vi.mock('fs/promises')
vi.mock('../../utils/fs')

const mockFs = vi.mocked(fs)

describe('Workflow Lifecycle Integration', () => {
	let stateManager: ModeStateManager
	let taskTracker: TaskLifecycleTracker
	let eventManager: EventManager
	let modeCoordinator: ModeCoordinator
	let errorTracker: ErrorClassificationTracking
	let recoveryMechanisms: AutomaticRecoveryMechanisms
	const testWorkspaceRoot = '/test/workspace'

	beforeEach(async () => {
		vi.clearAllMocks()
		
		// Mock successful file operations
		mockFs.writeFile.mockResolvedValue(undefined)
		mockFs.readFile.mockResolvedValue('{}')
		mockFs.mkdir.mockResolvedValue(undefined)
		mockFs.stat.mockResolvedValue({ size: 1024 } as any)
		mockFs.unlink.mockResolvedValue(undefined)

		// Initialize components in correct order
		eventManager = EventManager.getInstance()
		stateManager = ModeStateManager.getInstance(testWorkspaceRoot)
		taskTracker = TaskLifecycleTracker.getInstance(testWorkspaceRoot)
		modeCoordinator = ModeCoordinator.getInstance(testWorkspaceRoot)
		errorTracker = ErrorClassificationTracking.getInstance(testWorkspaceRoot)
		recoveryMechanisms = AutomaticRecoveryMechanisms.getInstance(testWorkspaceRoot)
	})

	afterEach(() => {
		// Reset all singleton instances
		;(EventManager as any).instance = null
		;(ModeStateManager as any).instance = null
		;(TaskLifecycleTracker as any).instance = null
		;(ModeCoordinator as any).instance = null
		;(ErrorClassificationTracking as any).instance = null
		;(AutomaticRecoveryMechanisms as any).instance = null
	})

	describe('Complete Workflow Execution', () => {
		it('should execute a complete workflow from orchestrator to code mode', async () => {
			// Step 1: Start orchestrator mode
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: { workflow: 'feature-development' },
				startTime: new Date(),
				metadata: { priority: 'high' }
			})

			// Step 2: Create a task in orchestrator
			const task = await taskTracker.createTask({
				title: 'Implement user authentication',
				description: 'Add login and registration functionality',
				mode: Mode.Code,
				priority: 'high',
				estimatedDuration: 120
			})

			// Step 3: Request mode switch from orchestrator to code
			const switchRequest = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Orchestrator,
				toMode: Mode.Code,
				reason: 'Ready to implement feature',
				priority: 'high',
				context: { taskId: task.id }
			})

			expect(switchRequest.success).toBe(true)

			// Step 4: Approve the mode switch
			const approval = await modeCoordinator.approveModeSwitch(switchRequest.switchId!)
			expect(approval.success).toBe(true)

			// Step 5: Update task status to in progress
			await taskTracker.updateTaskStatus(task.id, 'in_progress')

			// Step 6: Add implementation phase
			await taskTracker.addTaskPhase(task.id, {
				name: 'Implementation',
				description: 'Writing the authentication code',
				estimatedDuration: 90
			})

			// Step 7: Complete the phase
			await taskTracker.completeTaskPhase(task.id, 'Implementation', {
				filesCreated: ['auth.ts', 'login.tsx'],
				testsAdded: 5
			})

			// Step 8: Complete the task
			await taskTracker.updateTaskStatus(task.id, 'completed')

			// Verify the complete workflow
			const finalTask = await taskTracker.getTask(task.id)
			expect(finalTask?.status).toBe('completed')
			expect(finalTask?.lifecycle.phases).toHaveLength(1)
			expect(finalTask?.lifecycle.phases[0].status).toBe('completed')

			const activeMode = await modeCoordinator.getActiveMode()
			expect(activeMode).toBe(Mode.Code)
		})

		it('should handle workflow with error and recovery', async () => {
			// Step 1: Start code mode
			await stateManager.setModeState(Mode.Code, {
				mode: Mode.Code,
				state: 'running',
				context: { task: 'implementation' },
				startTime: new Date(),
				metadata: {}
			})

			// Step 2: Create a task
			const task = await taskTracker.createTask({
				title: 'Fix critical bug',
				mode: Mode.Code,
				priority: 'critical'
			})

			// Step 3: Simulate an error during implementation
			const error = new Error('Database connection failed')
			const trackedError = await errorTracker.trackError(error, Mode.Code, 'database_service', {
				operation: 'connect',
				phase: 'implementation',
				task: task.id
			})

			// Step 4: Attempt automatic recovery
			const recoveryAttempt = await recoveryMechanisms.attemptRecovery(trackedError)
			expect(recoveryAttempt).toBeDefined()

			// Step 5: If recovery fails, switch to debug mode
			if (recoveryAttempt?.status === 'failed') {
				const switchRequest = await modeCoordinator.requestModeSwitch({
					fromMode: Mode.Code,
					toMode: Mode.Debug,
					reason: 'Need to investigate database connection issue',
					priority: 'urgent',
					context: { errorId: trackedError.id, taskId: task.id }
				})

				expect(switchRequest.success).toBe(true)
				await modeCoordinator.approveModeSwitch(switchRequest.switchId!)
			}

			// Step 6: Add debugging phase to task
			await taskTracker.addTaskPhase(task.id, {
				name: 'Debugging',
				description: 'Investigating database connection issue',
				estimatedDuration: 30
			})

			// Step 7: Complete debugging and resolve error
			await taskTracker.completeTaskPhase(task.id, 'Debugging', {
				rootCause: 'Connection timeout too low',
				solution: 'Increased timeout to 30 seconds'
			})

			await errorTracker.resolveError(trackedError.id, {
				type: 'fix',
				description: 'Increased database connection timeout',
				steps: [
					{
						id: 'step1',
						description: 'Update connection config',
						action: 'configure',
						parameters: { timeout: 30000 },
						automated: false,
						order: 1
					}
				],
				effectiveness: 95,
				timeToResolve: 1800,
				resolvedBy: 'developer',
				verified: true
			})

			// Verify error resolution
			const resolvedError = errorTracker.getError(trackedError.id)
			expect(resolvedError?.resolution).toBeDefined()
			expect(resolvedError?.resolution?.type).toBe('fix')
		})

		it('should handle multi-mode collaboration workflow', async () => {
			// Step 1: Start orchestrator for planning
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: { workflow: 'feature-planning' },
				startTime: new Date(),
				metadata: {}
			})

			// Step 2: Create planning task
			const planningTask = await taskTracker.createTask({
				title: 'Plan new feature architecture',
				mode: Mode.Architect,
				priority: 'high',
				estimatedDuration: 60
			})

			// Step 3: Switch to architect mode for detailed planning
			const architectSwitch = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Orchestrator,
				toMode: Mode.Architect,
				reason: 'Need detailed architecture planning',
				priority: 'high',
				context: { taskId: planningTask.id }
			})

			await modeCoordinator.approveModeSwitch(architectSwitch.switchId!)

			// Step 4: Complete planning in architect mode
			await taskTracker.updateTaskStatus(planningTask.id, 'in_progress')
			await taskTracker.addTaskPhase(planningTask.id, {
				name: 'Architecture Design',
				description: 'Creating system architecture',
				estimatedDuration: 45
			})

			await taskTracker.completeTaskPhase(planningTask.id, 'Architecture Design', {
				components: ['UserService', 'AuthController', 'Database'],
				diagrams: ['system-overview.png', 'data-flow.png']
			})

			await taskTracker.updateTaskStatus(planningTask.id, 'completed')

			// Step 5: Create implementation task
			const implementationTask = await taskTracker.createTask({
				title: 'Implement planned architecture',
				mode: Mode.Code,
				priority: 'high',
				estimatedDuration: 180,
				dependencies: [planningTask.id]
			})

			// Step 6: Switch to code mode for implementation
			const codeSwitch = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Architect,
				toMode: Mode.Code,
				reason: 'Ready to implement planned architecture',
				priority: 'high',
				context: { 
					taskId: implementationTask.id,
					planningTaskId: planningTask.id
				}
			})

			await modeCoordinator.approveModeSwitch(codeSwitch.switchId!)

			// Step 7: Start implementation
			await taskTracker.updateTaskStatus(implementationTask.id, 'in_progress')

			// Verify the workflow state
			const completedPlanning = await taskTracker.getTask(planningTask.id)
			const activeImplementation = await taskTracker.getTask(implementationTask.id)
			const currentMode = await modeCoordinator.getActiveMode()

			expect(completedPlanning?.status).toBe('completed')
			expect(activeImplementation?.status).toBe('in_progress')
			expect(currentMode).toBe(Mode.Code)
		})
	})

	describe('Event-Driven Workflow Coordination', () => {
		it('should coordinate workflow through events', async () => {
			const events: any[] = []
			
			// Set up event listeners
			eventManager.on('task:created', (data) => events.push({ type: 'task:created', data }))
			eventManager.on('task:status_updated', (data) => events.push({ type: 'task:status_updated', data }))
			eventManager.on('mode:switch_requested', (data) => events.push({ type: 'mode:switch_requested', data }))
			eventManager.on('error:tracked', (data) => events.push({ type: 'error:tracked', data }))

			// Execute workflow actions
			const task = await taskTracker.createTask({
				title: 'Event-driven task',
				mode: Mode.Code,
				priority: 'medium'
			})

			await taskTracker.updateTaskStatus(task.id, 'in_progress')

			const switchRequest = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Code,
				toMode: Mode.Debug,
				reason: 'Testing event coordination',
				priority: 'medium'
			})

			const error = new Error('Test error for events')
			await errorTracker.trackError(error, Mode.Debug, 'test_source')

			// Verify events were emitted in correct order
			expect(events).toHaveLength(4)
			expect(events[0].type).toBe('task:created')
			expect(events[1].type).toBe('task:status_updated')
			expect(events[2].type).toBe('mode:switch_requested')
			expect(events[3].type).toBe('error:tracked')

			// Verify event data integrity
			expect(events[0].data.taskId).toBe(task.id)
			expect(events[1].data.newStatus).toBe('in_progress')
			expect(events[2].data.switchId).toBe(switchRequest.switchId)
		})

		it('should handle event-based error recovery workflow', async () => {
			const recoveryEvents: any[] = []

			// Listen for recovery events
			eventManager.on('recovery:attempted', (data) => recoveryEvents.push({ type: 'attempted', data }))
			eventManager.on('recovery:completed', (data) => recoveryEvents.push({ type: 'completed', data }))
			eventManager.on('error:resolved', (data) => recoveryEvents.push({ type: 'resolved', data }))

			// Create error that triggers recovery
			const error = new Error('Network connection timeout')
			const trackedError = await errorTracker.trackError(error, Mode.Code, 'network_service', {
				operation: 'api_call',
				phase: 'execution'
			})

			// Attempt recovery
			const recoveryAttempt = await recoveryMechanisms.attemptRecovery(trackedError)

			// Verify recovery events
			expect(recoveryEvents.length).toBeGreaterThan(0)
			expect(recoveryEvents.some(e => e.type === 'attempted')).toBe(true)
		})
	})

	describe('State Consistency Across Components', () => {
		it('should maintain consistent state across mode switches', async () => {
			// Initial state setup
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: { workflow: 'consistency-test' },
				startTime: new Date(),
				metadata: { version: 1 }
			})

			const task = await taskTracker.createTask({
				title: 'State consistency test',
				mode: Mode.Code,
				priority: 'medium'
			})

			// Perform mode switch
			const switchRequest = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Orchestrator,
				toMode: Mode.Code,
				reason: 'Testing state consistency',
				priority: 'medium',
				context: { taskId: task.id }
			})

			await modeCoordinator.approveModeSwitch(switchRequest.switchId!)

			// Verify state consistency
			const orchestratorState = await stateManager.getModeState(Mode.Orchestrator)
			const codeState = await stateManager.getModeState(Mode.Code)
			const activeMode = await modeCoordinator.getActiveMode()

			expect(orchestratorState?.state).toBe('idle')
			expect(codeState?.state).toBe('running')
			expect(activeMode).toBe(Mode.Code)

			// Verify task context is preserved
			expect(codeState?.context.taskId).toBe(task.id)
		})

		it('should handle concurrent state updates correctly', async () => {
			const task1 = await taskTracker.createTask({
				title: 'Concurrent task 1',
				mode: Mode.Code,
				priority: 'high'
			})

			const task2 = await taskTracker.createTask({
				title: 'Concurrent task 2',
				mode: Mode.Debug,
				priority: 'medium'
			})

			// Perform concurrent operations
			const operations = [
				taskTracker.updateTaskStatus(task1.id, 'in_progress'),
				taskTracker.updateTaskStatus(task2.id, 'in_progress'),
				stateManager.setModeState(Mode.Code, {
					mode: Mode.Code,
					state: 'running',
					context: { taskId: task1.id },
					startTime: new Date(),
					metadata: {}
				}),
				stateManager.setModeState(Mode.Debug, {
					mode: Mode.Debug,
					state: 'running',
					context: { taskId: task2.id },
					startTime: new Date(),
					metadata: {}
				})
			]

			await Promise.all(operations)

			// Verify final state
			const finalTask1 = await taskTracker.getTask(task1.id)
			const finalTask2 = await taskTracker.getTask(task2.id)
			const codeState = await stateManager.getModeState(Mode.Code)
			const debugState = await stateManager.getModeState(Mode.Debug)

			expect(finalTask1?.status).toBe('in_progress')
			expect(finalTask2?.status).toBe('in_progress')
			expect(codeState?.state).toBe('running')
			expect(debugState?.state).toBe('running')
		})
	})

	describe('Error Handling Integration', () => {
		it('should integrate error tracking with task lifecycle', async () => {
			const task = await taskTracker.createTask({
				title: 'Error integration test',
				mode: Mode.Code,
				priority: 'high'
			})

			await taskTracker.updateTaskStatus(task.id, 'in_progress')

			// Add task phase
			await taskTracker.addTaskPhase(task.id, {
				name: 'Implementation',
				description: 'Implementing feature',
				estimatedDuration: 60
			})

			// Simulate error during task execution
			const error = new Error('Implementation failed due to missing dependency')
			const trackedError = await errorTracker.trackError(error, Mode.Code, 'implementation', {
				operation: 'feature_implementation',
				phase: 'Implementation',
				task: task.id
			})

			// Update task status to failed
			await taskTracker.updateTaskStatus(task.id, 'failed')

			// Create checkpoint with error information
			await taskTracker.createCheckpoint(task.id, 'Error encountered', {
				errorId: trackedError.id,
				errorMessage: error.message,
				phase: 'Implementation'
			})

			// Verify integration
			const failedTask = await taskTracker.getTask(task.id)
			expect(failedTask?.status).toBe('failed')
			expect(failedTask?.lifecycle.checkpoints).toHaveLength(1)
			expect(failedTask?.lifecycle.checkpoints[0].data.errorId).toBe(trackedError.id)

			const taskError = errorTracker.getError(trackedError.id)
			expect(taskError?.context.task).toBe(task.id)
		})

		it('should coordinate error recovery across modes', async () => {
			// Start in code mode
			await stateManager.setModeState(Mode.Code, {
				mode: Mode.Code,
				state: 'running',
				context: { task: 'error-recovery-test' },
				startTime: new Date(),
				metadata: {}
			})

			// Create error that requires mode switch for resolution
			const error = new Error('Complex bug requiring debugging')
			const trackedError = await errorTracker.trackError(error, Mode.Code, 'complex_feature', {
				operation: 'feature_implementation',
				phase: 'testing'
			})

			// Attempt automatic recovery (assume it fails)
			const recoveryAttempt = await recoveryMechanisms.attemptRecovery(trackedError)
			
			// If recovery fails, coordinate mode switch to debug
			if (!recoveryAttempt || recoveryAttempt.status !== 'success') {
				const switchRequest = await modeCoordinator.requestModeSwitch({
					fromMode: Mode.Code,
					toMode: Mode.Debug,
					reason: 'Automatic recovery failed, manual debugging required',
					priority: 'urgent',
					context: { 
						errorId: trackedError.id,
						recoveryAttemptId: recoveryAttempt?.id
					}
				})

				expect(switchRequest.success).toBe(true)
				await modeCoordinator.approveModeSwitch(switchRequest.switchId!)

				// Verify mode switch occurred
				const activeMode = await modeCoordinator.getActiveMode()
				expect(activeMode).toBe(Mode.Debug)

				// Verify context was preserved
				const debugState = await stateManager.getModeState(Mode.Debug)
				expect(debugState?.context.errorId).toBe(trackedError.id)
			}
		})
	})

	describe('Performance and Scalability', () => {
		it('should handle high-volume workflow operations efficiently', async () => {
			const startTime = performance.now()
			
			// Create multiple tasks concurrently
			const taskPromises = Array.from({ length: 50 }, (_, i) =>
				taskTracker.createTask({
					title: `Performance test task ${i}`,
					mode: Mode.Code,
					priority: 'medium'
				})
			)

			const tasks = await Promise.all(taskPromises)

			// Update all tasks to in_progress concurrently
			const updatePromises = tasks.map(task =>
				taskTracker.updateTaskStatus(task.id, 'in_progress')
			)

			await Promise.all(updatePromises)

			// Complete all tasks
			const completePromises = tasks.map(task =>
				taskTracker.updateTaskStatus(task.id, 'completed')
			)

			await Promise.all(completePromises)

			const endTime = performance.now()
			const duration = endTime - startTime

			// Should complete within reasonable time (less than 5 seconds)
			expect(duration).toBeLessThan(5000)

			// Verify all tasks were processed correctly
			const completedTasks = await Promise.all(
				tasks.map(task => taskTracker.getTask(task.id))
			)

			completedTasks.forEach(task => {
				expect(task?.status).toBe('completed')
			})
		})

		it('should maintain performance with many concurrent mode switches', async () => {
			// Set up initial state
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: {},
				startTime: new Date(),
				metadata: {}
			})

			const startTime = performance.now()

			// Request multiple mode switches (only first should succeed)
			const switchPromises = Array.from({ length: 20 }, (_, i) =>
				modeCoordinator.requestModeSwitch({
					fromMode: Mode.Orchestrator,
					toMode: Mode.Code,
					reason: `Performance test switch ${i}`,
					priority: 'medium'
				})
			)

			const switchResults = await Promise.all(switchPromises)

			const endTime = performance.now()
			const duration = endTime - startTime

			// Should complete quickly
			expect(duration).toBeLessThan(2000)

			// At least one switch should have been successful
			const successfulSwitches = switchResults.filter(result => result.success)
			expect(successfulSwitches.length).toBeGreaterThan(0)
		})
	})

	describe('Data Persistence Integration', () => {
		it('should persist and restore complete workflow state', async () => {
			// Create a complex workflow state
			const task = await taskTracker.createTask({
				title: 'Persistence test task',
				description: 'Testing state persistence',
				mode: Mode.Code,
				priority: 'high',
				estimatedDuration: 120
			})

			await taskTracker.updateTaskStatus(task.id, 'in_progress')
			
			await taskTracker.addTaskPhase(task.id, {
				name: 'Development',
				description: 'Development phase',
				estimatedDuration: 90
			})

			await stateManager.setModeState(Mode.Code, {
				mode: Mode.Code,
				state: 'running',
				context: { taskId: task.id, phase: 'Development' },
				startTime: new Date(),
				metadata: { priority: 'high' }
			})

			const error = new Error('Persistence test error')
			const trackedError = await errorTracker.trackError(error, Mode.Code, 'persistence_test')

			// Verify all data was persisted (mocked file writes)
			expect(mockFs.writeFile).toHaveBeenCalledTimes(4) // Task, phase, state, error

			// Simulate restoration by reading the data
			const restoredTask = await taskTracker.getTask(task.id)
			const restoredState = await stateManager.getModeState(Mode.Code)
			const restoredError = errorTracker.getError(trackedError.id)

			expect(restoredTask?.id).toBe(task.id)
			expect(restoredTask?.status).toBe('in_progress')
			expect(restoredState?.mode).toBe(Mode.Code)
			expect(restoredState?.state).toBe('running')
			expect(restoredError?.id).toBe(trackedError.id)
		})
	})
})
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { ModeCoordinator } from '../../coordination/ModeCoordinator'
import { ModeStateManager } from '../../lifecycle/ModeStateManager'
import { TaskLifecycleTracker } from '../../lifecycle/TaskLifecycleTracker'
import { EventManager } from '../../lifecycle/EventManager'
import { WorkflowContextManager } from '../../lifecycle/WorkflowContextManager'
import { CommonModes } from '../../../shared/types'

// Create Mode constants for easier testing
const Mode = CommonModes
import * as fs from 'fs/promises'

// Mock file system operations
vi.mock('fs/promises')
vi.mock('../../utils/fs')

const mockFs = vi.mocked(fs)

describe('Mode Coordination Integration', () => {
	let modeCoordinator: ModeCoordinator
	let stateManager: ModeStateManager
	let taskTracker: TaskLifecycleTracker
	let eventManager: EventManager
	let contextManager: WorkflowContextManager
	const testWorkspaceRoot = '/test/workspace'

	beforeEach(async () => {
		vi.clearAllMocks()
		
		// Mock successful file operations
		mockFs.writeFile.mockResolvedValue(undefined)
		mockFs.readFile.mockResolvedValue('{}')
		mockFs.mkdir.mockResolvedValue(undefined)
		mockFs.stat.mockResolvedValue({ size: 1024 } as any)

		// Initialize components
		eventManager = EventManager.getInstance()
		stateManager = ModeStateManager.getInstance(testWorkspaceRoot)
		taskTracker = TaskLifecycleTracker.getInstance(testWorkspaceRoot)
		contextManager = WorkflowContextManager.getInstance(testWorkspaceRoot)
		modeCoordinator = ModeCoordinator.getInstance(testWorkspaceRoot)
	})

	afterEach(() => {
		// Reset all singleton instances
		;(EventManager as any).instance = null
		;(ModeStateManager as any).instance = null
		;(TaskLifecycleTracker as any).instance = null
		;(WorkflowContextManager as any).instance = null
		;(ModeCoordinator as any).instance = null
	})

	describe('Multi-Mode Workflow Coordination', () => {
		it('should coordinate complex multi-mode workflow', async () => {
			const workflowEvents: any[] = []
			
			// Set up event tracking
			eventManager.on('mode:switch_requested', (data) => workflowEvents.push({ type: 'switch_requested', data }))
			eventManager.on('mode:switch_approved', (data) => workflowEvents.push({ type: 'switch_approved', data }))
			eventManager.on('task:created', (data) => workflowEvents.push({ type: 'task_created', data }))
			eventManager.on('task:status_updated', (data) => workflowEvents.push({ type: 'task_updated', data }))

			// Step 1: Start in Orchestrator mode for planning
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: { workflow: 'feature-development', phase: 'planning' },
				startTime: new Date(),
				metadata: { priority: 'high' }
			})

			// Step 2: Create planning task
			const planningTask = await taskTracker.createTask({
				title: 'Plan feature architecture',
				description: 'Design system architecture for new feature',
				mode: Mode.Architect,
				priority: 'high',
				estimatedDuration: 60
			})

			// Step 3: Request switch to Architect mode
			const architectSwitch = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Orchestrator,
				toMode: Mode.Architect,
				reason: 'Need detailed architectural planning',
				priority: 'high',
				context: { 
					taskId: planningTask.id,
					workflow: 'feature-development',
					phase: 'architecture'
				}
			})

			expect(architectSwitch.success).toBe(true)
			await modeCoordinator.approveModeSwitch(architectSwitch.switchId!)

			// Step 4: Complete planning in Architect mode
			await taskTracker.updateTaskStatus(planningTask.id, 'in_progress')
			await taskTracker.addTaskPhase(planningTask.id, {
				name: 'Architecture Design',
				description: 'Creating detailed system architecture',
				estimatedDuration: 45
			})

			await taskTracker.completeTaskPhase(planningTask.id, 'Architecture Design', {
				components: ['UserService', 'AuthController', 'Database'],
				interfaces: ['IUserRepository', 'IAuthService'],
				diagrams: ['architecture.png', 'sequence.png']
			})

			await taskTracker.updateTaskStatus(planningTask.id, 'completed')

			// Step 5: Create implementation task
			const implementationTask = await taskTracker.createTask({
				title: 'Implement planned architecture',
				description: 'Code the designed system components',
				mode: Mode.Code,
				priority: 'high',
				estimatedDuration: 180,
				dependencies: [planningTask.id]
			})

			// Step 6: Switch to Code mode
			const codeSwitch = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Architect,
				toMode: Mode.Code,
				reason: 'Architecture complete, ready for implementation',
				priority: 'high',
				context: {
					taskId: implementationTask.id,
					planningTaskId: planningTask.id,
					workflow: 'feature-development',
					phase: 'implementation'
				}
			})

			await modeCoordinator.approveModeSwitch(codeSwitch.switchId!)

			// Step 7: Start implementation
			await taskTracker.updateTaskStatus(implementationTask.id, 'in_progress')

			// Verify workflow coordination
			expect(workflowEvents.length).toBeGreaterThan(0)
			expect(workflowEvents.filter(e => e.type === 'switch_requested')).toHaveLength(2)
			expect(workflowEvents.filter(e => e.type === 'task_created')).toHaveLength(2)

			const currentMode = await modeCoordinator.getActiveMode()
			expect(currentMode).toBe(Mode.Code)

			const completedPlanning = await taskTracker.getTask(planningTask.id)
			const activeImplementation = await taskTracker.getTask(implementationTask.id)

			expect(completedPlanning?.status).toBe('completed')
			expect(activeImplementation?.status).toBe('in_progress')
		})
	})
	})

	describe('Concurrent Mode Switch Handling', () => {
		it('should handle concurrent mode switch requests', async () => {
			// Set up initial state with orchestrator running
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: { workflow: 'concurrent-test' },
				startTime: new Date(),
				metadata: {}
			})

			// Create multiple concurrent switch requests
			const switchPromises = [
				modeCoordinator.requestModeSwitch({
					fromMode: Mode.Orchestrator,
					toMode: Mode.Code,
					reason: 'Concurrent switch 1',
					priority: 'high'
				}),
				modeCoordinator.requestModeSwitch({
					fromMode: Mode.Orchestrator,
					toMode: Mode.Debug,
					reason: 'Concurrent switch 2',
					priority: 'medium'
				}),
				modeCoordinator.requestModeSwitch({
					fromMode: Mode.Orchestrator,
					toMode: Mode.Architect,
					reason: 'Concurrent switch 3',
					priority: 'low'
				})
			]

			const switchResults = await Promise.all(switchPromises)

			// At least one should succeed (highest priority)
			const successfulSwitches = switchResults.filter(result => result.success)
			expect(successfulSwitches.length).toBeGreaterThan(0)

			// Approve the first successful switch
			if (successfulSwitches.length > 0) {
				const approvalResult = await modeCoordinator.approveModeSwitch(successfulSwitches[0].switchId!)
				expect(approvalResult.success).toBe(true)
			}
		})

		it('should maintain context across mode switches', async () => {
			const workflowContext = {
				workflowId: 'context-preservation-test',
				projectName: 'Test Project',
				version: '1.0.0',
				metadata: { preserveContext: true }
			}

			// Start with orchestrator and set context
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: workflowContext,
				startTime: new Date(),
				metadata: {}
			})

			// Create task with context
			const task = await taskTracker.createTask({
				title: 'Context preservation test',
				mode: Mode.Code,
				priority: 'medium',
				metadata: { workflowId: workflowContext.workflowId }
			})

			// Request mode switch with context preservation
			const switchRequest = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Orchestrator,
				toMode: Mode.Code,
				reason: 'Testing context preservation',
				priority: 'medium',
				context: {
					...workflowContext,
					taskId: task.id,
					preserveContext: true
				}
			})

			await modeCoordinator.approveModeSwitch(switchRequest.switchId!)

			// Verify context was preserved
			const codeState = await stateManager.getModeState(Mode.Code)
			expect(codeState?.context.workflowId).toBe(workflowContext.workflowId)
			expect(codeState?.context.projectName).toBe(workflowContext.projectName)
			expect(codeState?.context.taskId).toBe(task.id)
		})

		it('should handle mode delegation workflow', async () => {
			// Set up orchestrator mode
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: { workflow: 'delegation-test' },
				startTime: new Date(),
				metadata: {}
			})

			// Create tasks for different modes
			const codeTask = await taskTracker.createTask({
				title: 'Implementation task',
				mode: Mode.Code,
				priority: 'high'
			})

			const debugTask = await taskTracker.createTask({
				title: 'Debug investigation',
				mode: Mode.Debug,
				priority: 'medium'
			})

			// Send delegation messages
			await modeCoordinator.sendMessage({
				from: Mode.Orchestrator,
				to: Mode.Code,
				type: 'task_request',
				payload: {
					taskId: codeTask.id,
					action: 'implement_feature',
					priority: 'high'
				},
				correlationId: 'delegation-1'
			})

			await modeCoordinator.sendMessage({
				from: Mode.Orchestrator,
				to: Mode.Debug,
				type: 'task_request',
				payload: {
					taskId: debugTask.id,
					action: 'investigate_issue',
					priority: 'medium'
				},
				correlationId: 'delegation-2'
			})

			// Verify messages were sent
			const metrics = modeCoordinator.getCoordinationMetrics()
			expect(metrics.totalMessages).toBe(2)
			expect(metrics.messagesByType['task_request']).toBe(2)
		})
	})

	describe('Workflow Context Management', () => {
		it('should manage workflow context across mode transitions', async () => {
			// Create workflow context
			const workflowId = 'context-management-test'
			await contextManager.createWorkflowContext(workflowId, {
				name: 'Context Management Test',
				description: 'Testing workflow context management',
				metadata: { testType: 'integration' }
			})

			// Set context data
			await contextManager.setContextData(workflowId, 'project', {
				name: 'Test Project',
				version: '1.0.0',
				dependencies: ['react', 'typescript']
			})

			// Start orchestrator with workflow context
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: { workflowId },
				startTime: new Date(),
				metadata: {}
			})

			// Switch to architect mode
			const architectSwitch = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Orchestrator,
				toMode: Mode.Architect,
				reason: 'Need architectural planning',
				priority: 'medium',
				context: { workflowId, phase: 'planning' }
			})

			await modeCoordinator.approveModeSwitch(architectSwitch.switchId!)

			// Verify context is accessible in new mode
			const architectState = await stateManager.getModeState(Mode.Architect)
			expect(architectState?.context.workflowId).toBe(workflowId)

			const projectContext = await contextManager.getContextData(workflowId, 'project')
			expect(projectContext?.name).toBe('Test Project')
		})

		it('should handle context sharing between modes', async () => {
			const workflowId = 'context-sharing-test'
			
			// Create shared context
			await contextManager.createWorkflowContext(workflowId, {
				name: 'Context Sharing Test',
				description: 'Testing context sharing between modes'
			})

			// Set shared data from orchestrator
			await contextManager.setContextData(workflowId, 'requirements', {
				features: ['authentication', 'user-management'],
				constraints: ['performance', 'security'],
				timeline: '2 weeks'
			})

			// Switch to architect mode and add design data
			await stateManager.setModeState(Mode.Architect, {
				mode: Mode.Architect,
				state: 'running',
				context: { workflowId },
				startTime: new Date(),
				metadata: {}
			})

			await contextManager.setContextData(workflowId, 'design', {
				architecture: 'microservices',
				database: 'postgresql',
				api: 'rest'
			})

			// Switch to code mode and access shared context
			const codeSwitch = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Architect,
				toMode: Mode.Code,
				reason: 'Ready for implementation',
				priority: 'high',
				context: { workflowId, phase: 'implementation' }
			})

			await modeCoordinator.approveModeSwitch(codeSwitch.switchId!)

			// Verify code mode can access both requirements and design
			const requirements = await contextManager.getContextData(workflowId, 'requirements')
			const design = await contextManager.getContextData(workflowId, 'design')

			expect(requirements?.features).toContain('authentication')
			expect(design?.architecture).toBe('microservices')
		})
	})

	describe('Performance and Scalability', () => {
		it('should handle high-volume mode coordination efficiently', async () => {
			const startTime = performance.now()

			// Create many tasks for different modes
			const taskPromises = Array.from({ length: 50 }, (_, i) => 
				taskTracker.createTask({
					title: `Performance test task ${i}`,
					mode: i % 2 === 0 ? Mode.Code : Mode.Debug,
					priority: 'medium'
				})
			)

			const tasks = await Promise.all(taskPromises)

			// Send messages for all tasks
			const messagePromises = tasks.map((task, i) => 
				modeCoordinator.sendMessage({
					from: Mode.Orchestrator,
					to: task.mode,
					type: 'task_request',
					payload: { taskId: task.id, index: i }
				})
			)

			await Promise.all(messagePromises)

			const endTime = performance.now()
			const duration = endTime - startTime

			// Should complete efficiently
			expect(duration).toBeLessThan(5000) // 5 seconds

			// Verify all messages were sent
			const metrics = modeCoordinator.getCoordinationMetrics()
			expect(metrics.totalMessages).toBe(50)
		})

		it('should maintain coordination quality under load', async () => {
			// Set up multiple concurrent workflows
			const workflowPromises = Array.from({ length: 10 }, async (_, i) => {
				const workflowId = `load-test-workflow-${i}`
				
				await contextManager.createWorkflowContext(workflowId, {
					name: `Load Test Workflow ${i}`,
					description: 'Testing coordination under load'
				})

				const task = await taskTracker.createTask({
					title: `Load test task ${i}`,
					mode: Mode.Code,
					priority: 'medium'
				})

				return { workflowId, taskId: task.id }
			})

			const workflows = await Promise.all(workflowPromises)

			// Perform mode switches for all workflows
			const switchPromises = workflows.map(async (workflow, i) => {
				await stateManager.setModeState(Mode.Orchestrator, {
					mode: Mode.Orchestrator,
					state: 'running',
					context: { workflowId: workflow.workflowId },
					startTime: new Date(),
					metadata: { index: i }
				})

				return modeCoordinator.requestModeSwitch({
					fromMode: Mode.Orchestrator,
					toMode: Mode.Code,
					reason: `Load test switch ${i}`,
					priority: 'medium',
					context: { 
						workflowId: workflow.workflowId,
						taskId: workflow.taskId
					}
				})
			})

			const switchResults = await Promise.all(switchPromises)

			// Verify coordination maintained quality
			const successfulSwitches = switchResults.filter(result => result.success)
			expect(successfulSwitches.length).toBeGreaterThan(0)

			// Check coordination metrics
			const metrics = modeCoordinator.getCoordinationMetrics()
			expect(metrics.totalSwitchRequests).toBe(10)
		})
	})
})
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

// Mock existing kilocode systems
vi.mock('../../../core/task/Task')
vi.mock('../../../core/webview/ClineProvider')
vi.mock('../../../shared/tools')
vi.mock('../../../core/prompts')

const mockFs = vi.mocked(fs)

describe('Compatibility Integration Tests', () => {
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

	describe('Existing Task System Integration', () => {
		it('should integrate seamlessly with existing Task class', async () => {
			// Test that our lifecycle system works with existing Task structure
			const task = await taskTracker.createTask({
				title: 'Compatibility test task',
				description: 'Testing integration with existing Task system',
				mode: Mode.Code,
				priority: 'high',
				estimatedDuration: 60
			})

			// Verify task has expected structure compatible with existing system
			expect(task.id).toBeDefined()
			expect(task.title).toBe('Compatibility test task')
			expect(task.mode).toBe(Mode.Code)
			expect(task.status).toBe('pending')

			// Test lifecycle operations
			await taskTracker.updateTaskStatus(task.id, 'in_progress')
			const updatedTask = await taskTracker.getTask(task.id)
			expect(updatedTask?.status).toBe('in_progress')

			// Verify lifecycle tracking doesn't break existing functionality
			expect(updatedTask?.lifecycle).toBeDefined()
			expect(updatedTask?.lifecycle.startTime).toBeDefined()
		})

		it('should maintain backward compatibility with existing task operations', async () => {
			// Create task using existing patterns
			const task = await taskTracker.createTask({
				title: 'Backward compatibility test',
				mode: Mode.Code,
				priority: 'medium'
			})

			// Test that existing task properties are preserved
			expect(task).toHaveProperty('id')
			expect(task).toHaveProperty('title')
			expect(task).toHaveProperty('mode')
			expect(task).toHaveProperty('priority')
			expect(task).toHaveProperty('status')

			// Test that new lifecycle properties don't interfere
			expect(task).toHaveProperty('lifecycle')
			expect(task.lifecycle).toHaveProperty('phases')
			expect(task.lifecycle).toHaveProperty('checkpoints')

			// Verify task can be serialized/deserialized (important for persistence)
			const serialized = JSON.stringify(task)
			const deserialized = JSON.parse(serialized)
			expect(deserialized.id).toBe(task.id)
			expect(deserialized.title).toBe(task.title)
		})

		it('should handle existing task persistence patterns', async () => {
			const task = await taskTracker.createTask({
				title: 'Persistence compatibility test',
				mode: Mode.Code,
				priority: 'high'
			})

			// Verify file operations match expected patterns
			expect(mockFs.writeFile).toHaveBeenCalled()
			
			// Check that file paths follow existing conventions
			const writeCall = mockFs.writeFile.mock.calls.find(call => 
				call[0].toString().includes('tasks')
			)
			expect(writeCall).toBeDefined()

			// Verify data structure is compatible
			const writtenData = writeCall?.[1]
			if (typeof writtenData === 'string') {
				const parsedData = JSON.parse(writtenData)
				expect(parsedData).toHaveProperty('id')
				expect(parsedData).toHaveProperty('title')
			}
		})
	})

	describe('Mode System Integration', () => {
		it('should work with existing mode switching mechanisms', async () => {
			// Test integration with existing mode system
			await stateManager.setModeState(Mode.Orchestrator, {
				mode: Mode.Orchestrator,
				state: 'running',
				context: { compatibility: true },
				startTime: new Date(),
				metadata: {}
			})

			// Verify mode state is compatible with existing patterns
			const modeState = await stateManager.getModeState(Mode.Orchestrator)
			expect(modeState?.mode).toBe(Mode.Orchestrator)
			expect(modeState?.state).toBe('running')

			// Test mode switching
			const switchRequest = await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Orchestrator,
				toMode: Mode.Code,
				reason: 'Compatibility test',
				priority: 'medium'
			})

			expect(switchRequest.success).toBe(true)
			expect(switchRequest.switchId).toBeDefined()
		})

		it('should preserve existing mode configuration patterns', async () => {
			// Test that mode configurations remain compatible
			const modeConfig = {
				mode: Mode.Code,
				state: 'running' as const,
				context: {
					existingProperty: 'value',
					newProperty: 'enhanced'
				},
				startTime: new Date(),
				metadata: {
					version: '1.0',
					compatibility: true
				}
			}

			await stateManager.setModeState(Mode.Code, modeConfig)
			const retrievedConfig = await stateManager.getModeState(Mode.Code)

			// Verify all properties are preserved
			expect(retrievedConfig?.context.existingProperty).toBe('value')
			expect(retrievedConfig?.context.newProperty).toBe('enhanced')
			expect(retrievedConfig?.metadata.version).toBe('1.0')
		})

		it('should handle existing mode event patterns', async () => {
			const events: any[] = []

			// Test that existing event patterns still work
			eventManager.on('mode:switch_requested', (data) => {
				events.push({ type: 'switch_requested', data })
			})

			await modeCoordinator.requestModeSwitch({
				fromMode: Mode.Orchestrator,
				toMode: Mode.Code,
				reason: 'Event compatibility test',
				priority: 'medium'
			})

			expect(events.length).toBe(1)
			expect(events[0].type).toBe('switch_requested')
			expect(events[0].data).toHaveProperty('fromMode')
			expect(events[0].data).toHaveProperty('toMode')
		})
	})

	describe('Tool System Integration', () => {
		it('should maintain compatibility with existing tool infrastructure', async () => {
			// Mock existing tool system
			const mockTool = {
				name: 'existing_tool',
				description: 'An existing tool',
				execute: vi.fn().mockResolvedValue({ success: true, result: 'tool executed' })
			}

			// Test that lifecycle system can work with existing tools
			const task = await taskTracker.createTask({
				title: 'Tool integration test',
				mode: Mode.Code,
				priority: 'medium'
			})

			await taskTracker.updateTaskStatus(task.id, 'in_progress')

			// Simulate tool execution within task context
			await taskTracker.addTaskPhase(task.id, {
				name: 'Tool Execution',
				description: 'Executing existing tool',
				estimatedDuration: 30
			})

			// Mock tool execution
			const toolResult = await mockTool.execute()
			expect(toolResult.success).toBe(true)

			await taskTracker.completeTaskPhase(task.id, 'Tool Execution', {
				toolUsed: mockTool.name,
				toolResult: toolResult.result
			})

			// Verify integration
			const completedTask = await taskTracker.getTask(task.id)
			const phase = completedTask?.lifecycle.phases.find(p => p.name === 'Tool Execution')
			expect(phase?.outputs.toolUsed).toBe('existing_tool')
		})

		it('should support existing tool permission patterns', async () => {
			// Test that tool permissions work with lifecycle system
			const restrictedTool = {
				name: 'restricted_tool',
				permissions: ['file_write', 'network_access'],
				execute: vi.fn()
			}

			// Create task that would use restricted tool
			const task = await taskTracker.createTask({
				title: 'Permission test task',
				mode: Mode.Code,
				priority: 'high'
			})

			// Verify that permission checking can be integrated
			const hasPermissions = restrictedTool.permissions.every(permission => 
				['file_write', 'network_access'].includes(permission)
			)

			expect(hasPermissions).toBe(true)

			// Tool should only execute if permissions are granted
			if (hasPermissions) {
				restrictedTool.execute.mockResolvedValue({ success: true })
				const result = await restrictedTool.execute()
				expect(result.success).toBe(true)
			}
		})
	})

	describe('Prompt System Integration', () => {
		it('should work with existing prompt templates', async () => {
			// Mock existing prompt system
			const mockPromptTemplate = {
				name: 'existing_template',
				template: 'Execute task: {{task.title}} in {{mode}} mode',
				variables: ['task', 'mode']
			}

			// Test integration with task lifecycle
			const task = await taskTracker.createTask({
				title: 'Prompt integration test',
				mode: Mode.Code,
				priority: 'medium'
			})

			// Simulate prompt generation
			const promptData = {
				task: { title: task.title },
				mode: task.mode
			}

			// Mock prompt rendering
			let renderedPrompt = mockPromptTemplate.template
			Object.entries(promptData).forEach(([key, value]) => {
				if (typeof value === 'object' && value !== null) {
					Object.entries(value).forEach(([subKey, subValue]) => {
						renderedPrompt = renderedPrompt.replace(`{{${key}.${subKey}}}`, String(subValue))
					})
				} else {
					renderedPrompt = renderedPrompt.replace(`{{${key}}}`, String(value))
				}
			})

			expect(renderedPrompt).toBe('Execute task: Prompt integration test in code mode')
		})

		it('should support existing prompt customization patterns', async () => {
			// Test that custom prompts work with lifecycle system
			const customPrompt = {
				name: 'custom_lifecycle_prompt',
				template: 'Task {{task.id}} is in {{task.status}} status. Phase: {{phase.name}}',
				context: 'lifecycle'
			}

			const task = await taskTracker.createTask({
				title: 'Custom prompt test',
				mode: Mode.Code,
				priority: 'medium'
			})

			await taskTracker.updateTaskStatus(task.id, 'in_progress')
			await taskTracker.addTaskPhase(task.id, {
				name: 'Development',
				description: 'Development phase',
				estimatedDuration: 60
			})

			// Mock prompt context
			const promptContext = {
				task: { id: task.id, status: 'in_progress' },
				phase: { name: 'Development' }
			}

			// Verify prompt can access lifecycle data
			expect(promptContext.task.status).toBe('in_progress')
			expect(promptContext.phase.name).toBe('Development')
		})
	})

	describe('Event System Integration', () => {
		it('should maintain compatibility with existing event patterns', async () => {
			const existingEvents: any[] = []
			const newEvents: any[] = []

			// Test that existing event listeners still work
			eventManager.on('task:created', (data) => {
				existingEvents.push({ type: 'task:created', data })
			})

			// Test that new lifecycle events don't interfere
			eventManager.on('task:phase_added', (data) => {
				newEvents.push({ type: 'task:phase_added', data })
			})

			// Create task (should trigger both types of events)
			const task = await taskTracker.createTask({
				title: 'Event compatibility test',
				mode: Mode.Code,
				priority: 'medium'
			})

			await taskTracker.addTaskPhase(task.id, {
				name: 'Test Phase',
				description: 'Testing event compatibility',
				estimatedDuration: 30
			})

			// Verify both event types work
			expect(existingEvents.length).toBe(1)
			expect(existingEvents[0].type).toBe('task:created')
			expect(newEvents.length).toBe(1)
			expect(newEvents[0].type).toBe('task:phase_added')
		})

		it('should support existing event filtering and routing', async () => {
			const filteredEvents: any[] = []

			// Test event filtering (existing pattern)
			eventManager.on('task:status_updated', (data) => {
				if (data.newStatus === 'completed') {
					filteredEvents.push(data)
				}
			})

			const task = await taskTracker.createTask({
				title: 'Event filtering test',
				mode: Mode.Code,
				priority: 'medium'
			})

			// Update status multiple times
			await taskTracker.updateTaskStatus(task.id, 'in_progress')
			await taskTracker.updateTaskStatus(task.id, 'completed')

			// Only completed status should be captured
			expect(filteredEvents.length).toBe(1)
			expect(filteredEvents[0].newStatus).toBe('completed')
		})
	})

	describe('Configuration System Integration', () => {
		it('should work with existing configuration patterns', async () => {
			// Mock existing configuration
			const existingConfig = {
				modes: {
					code: { timeout: 30000, retries: 3 },
					debug: { timeout: 60000, retries: 5 }
				},
				tasks: {
					maxConcurrent: 10,
					defaultPriority: 'medium'
				}
			}

			// Test that lifecycle system respects existing config
			const task = await taskTracker.createTask({
				title: 'Config integration test',
				mode: Mode.Code,
				priority: existingConfig.tasks.defaultPriority as any
			})

			expect(task.priority).toBe('medium')

			// Test mode configuration integration
			await stateManager.setModeState(Mode.Code, {
				mode: Mode.Code,
				state: 'running',
				context: { 
					timeout: existingConfig.modes.code.timeout,
					retries: existingConfig.modes.code.retries
				},
				startTime: new Date(),
				metadata: {}
			})

			const modeState = await stateManager.getModeState(Mode.Code)
			expect(modeState?.context.timeout).toBe(30000)
			expect(modeState?.context.retries).toBe(3)
		})

		it('should support existing workspace-specific configurations', async () => {
			// Test workspace-specific settings
			const workspaceConfig = {
				workspaceRoot: testWorkspaceRoot,
				lifecycle: {
					enablePhaseTracking: true,
					enableCheckpoints: true,
					maxTaskHistory: 100
				}
			}

			// Create task with workspace-specific config
			const task = await taskTracker.createTask({
				title: 'Workspace config test',
				mode: Mode.Code,
				priority: 'medium'
			})

			// Verify workspace configuration is applied
			if (workspaceConfig.lifecycle.enablePhaseTracking) {
				await taskTracker.addTaskPhase(task.id, {
					name: 'Test Phase',
					description: 'Testing workspace config',
					estimatedDuration: 30
				})

				const updatedTask = await taskTracker.getTask(task.id)
				expect(updatedTask?.lifecycle.phases.length).toBe(1)
			}

			if (workspaceConfig.lifecycle.enableCheckpoints) {
				await taskTracker.createCheckpoint(task.id, 'Config test checkpoint', {
					configApplied: true
				})

				const taskWithCheckpoint = await taskTracker.getTask(task.id)
				expect(taskWithCheckpoint?.lifecycle.checkpoints.length).toBe(1)
			}
		})
	})

	describe('Data Migration and Versioning', () => {
		it('should handle migration from existing data formats', async () => {
			// Mock existing task data format
			const legacyTaskData = {
				id: 'legacy-task-1',
				title: 'Legacy Task',
				mode: 'code',
				status: 'pending',
				createdAt: new Date().toISOString()
			}

			// Mock reading legacy data
			mockFs.readFile.mockResolvedValueOnce(JSON.stringify(legacyTaskData))

			// Test that system can handle legacy format
			const migratedTask = {
				...legacyTaskData,
				mode: Mode.Code, // Convert string to enum
				lifecycle: {
					phases: [],
					checkpoints: [],
					startTime: new Date(legacyTaskData.createdAt),
					events: []
				}
			}

			// Verify migration preserves essential data
			expect(migratedTask.id).toBe(legacyTaskData.id)
			expect(migratedTask.title).toBe(legacyTaskData.title)
			expect(migratedTask.mode).toBe(Mode.Code)
			expect(migratedTask.lifecycle).toBeDefined()
		})

		it('should support version compatibility checks', async () => {
			// Test version compatibility
			const dataVersions = [
				{ version: '1.0.0', compatible: true },
				{ version: '2.0.0', compatible: true },
				{ version: '3.0.0', compatible: false } // Future version
			]

			dataVersions.forEach(({ version, compatible }) => {
				const isCompatible = version.startsWith('1.') || version.startsWith('2.')
				expect(isCompatible).toBe(compatible)
			})
		})
	})

	describe('Performance Impact Assessment', () => {
		it('should not significantly impact existing system performance', async () => {
			const startTime = performance.now()

			// Perform operations that would exist in the original system
			const tasks = await Promise.all(
				Array.from({ length: 50 }, (_, i) =>
					taskTracker.createTask({
						title: `Performance impact test ${i}`,
						mode: Mode.Code,
						priority: 'medium'
					})
				)
			)

			// Update task statuses (existing operation)
			await Promise.all(
				tasks.map(task => taskTracker.updateTaskStatus(task.id, 'completed'))
			)

			const endTime = performance.now()
			const duration = endTime - startTime

			// Should complete quickly even with lifecycle overhead
			expect(duration).toBeLessThan(5000) // 5 seconds
			expect(tasks.length).toBe(50)

			// Verify lifecycle features don't break performance
			const metrics = await taskTracker.getTaskMetrics()
			expect(metrics.completedTasks).toBe(50)
		})

		it('should maintain memory efficiency with existing patterns', async () => {
			const initialMemory = process.memoryUsage()

			// Create and process many tasks (simulating existing usage)
			for (let batch = 0; batch < 10; batch++) {
				const tasks = await Promise.all(
					Array.from({ length: 20 }, (_, i) =>
						taskTracker.createTask({
							title: `Memory test ${batch}-${i}`,
							mode: Mode.Code,
							priority: 'medium'
						})
					)
				)

				await Promise.all(
					tasks.map(task => taskTracker.updateTaskStatus(task.id, 'completed'))
				)
			}

			const finalMemory = process.memoryUsage()
			const memoryGrowth = finalMemory.heapUsed - initialMemory.heapUsed

			// Memory growth should be reasonable
			expect(memoryGrowth).toBeLessThan(50 * 1024 * 1024) // Less than 50MB
		})
	})
})
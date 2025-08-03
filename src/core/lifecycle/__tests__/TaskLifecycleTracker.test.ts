import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { TaskLifecycleTracker } from '../TaskLifecycleTracker'
import { EventManager } from '../EventManager'
import * as fs from 'fs/promises'

// Mock dependencies
vi.mock('fs/promises')
vi.mock('../EventManager')

const mockFs = vi.mocked(fs)
const mockEventManager = vi.mocked(EventManager)

describe('TaskLifecycleTracker', () => {
	let taskTracker: TaskLifecycleTracker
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
		
		taskTracker = TaskLifecycleTracker.getInstance(testWorkspaceRoot)
		
		// Mock successful file operations
		mockFs.writeFile.mockResolvedValue(undefined)
		mockFs.readFile.mockResolvedValue('{}')
		mockFs.mkdir.mockResolvedValue(undefined)
	})

	afterEach(() => {
		// Reset singleton instance
		;(TaskLifecycleTracker as any).instance = null
	})

	describe('getInstance', () => {
		it('should return singleton instance', () => {
			const instance1 = TaskLifecycleTracker.getInstance(testWorkspaceRoot)
			const instance2 = TaskLifecycleTracker.getInstance(testWorkspaceRoot)
			expect(instance1).toBe(instance2)
		})
	})

	describe('createTask', () => {
		it('should create a new task successfully', async () => {
			const taskData = {
				title: 'Test Task',
				description: 'Test Description',
				mode: 'code' as const,
				priority: 'medium' as const,
				estimatedDuration: 30
			}

			const task = await taskTracker.createTask(taskData)

			expect(task.id).toBeDefined()
			expect(task.title).toBe('Test Task')
			expect(task.status).toBe('pending')
			expect(task.createdAt).toBeInstanceOf(Date)
			expect(mockFs.writeFile).toHaveBeenCalled()
			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledWith(
				'task:created',
				expect.objectContaining({ taskId: task.id }),
				'task_lifecycle'
			)
		})

		it('should generate unique task IDs', async () => {
			const taskData = {
				title: 'Test Task',
				mode: 'code' as const,
				priority: 'medium' as const
			}

			const task1 = await taskTracker.createTask(taskData)
			const task2 = await taskTracker.createTask(taskData)

			expect(task1.id).not.toBe(task2.id)
		})

		it('should handle file write errors gracefully', async () => {
			mockFs.writeFile.mockRejectedValue(new Error('Write failed'))

			const taskData = {
				title: 'Test Task',
				mode: 'code' as const,
				priority: 'medium' as const
			}

			const task = await taskTracker.createTask(taskData)
			expect(task).toBeDefined()
		})
	})

	describe('updateTaskStatus', () => {
		it('should update task status successfully', async () => {
			const task = {
				id: 'test-task-1',
				title: 'Test Task',
				status: 'pending' as const,
				mode: 'code' as const,
				priority: 'medium' as const,
				createdAt: new Date(),
				updatedAt: new Date(),
				lifecycle: {
					phases: [],
					currentPhase: null,
					startTime: null,
					endTime: null,
					duration: 0,
					checkpoints: []
				},
				dependencies: [],
				metadata: {}
			}

			mockFs.readFile.mockResolvedValue(JSON.stringify(task))

			await taskTracker.updateTaskStatus('test-task-1', 'in_progress')

			expect(mockFs.writeFile).toHaveBeenCalled()
			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledWith(
				'task:status_updated',
				expect.objectContaining({
					taskId: 'test-task-1',
					oldStatus: 'pending',
					newStatus: 'in_progress'
				}),
				'task_lifecycle'
			)
		})

		it('should handle non-existent task gracefully', async () => {
			mockFs.readFile.mockRejectedValue(new Error('File not found'))

			await expect(
				taskTracker.updateTaskStatus('non-existent', 'in_progress')
			).resolves.toBeUndefined()
		})

		it('should update timestamps when status changes', async () => {
			const task = {
				id: 'test-task-1',
				title: 'Test Task',
				status: 'pending' as const,
				mode: 'code' as const,
				priority: 'medium' as const,
				createdAt: new Date(),
				updatedAt: new Date(),
				lifecycle: {
					phases: [],
					currentPhase: null,
					startTime: null,
					endTime: null,
					duration: 0,
					checkpoints: []
				},
				dependencies: [],
				metadata: {}
			}

			mockFs.readFile.mockResolvedValue(JSON.stringify(task))

			await taskTracker.updateTaskStatus('test-task-1', 'in_progress')

			const writeCall = mockFs.writeFile.mock.calls[0]
			const updatedTask = JSON.parse(writeCall[1] as string)
			expect(new Date(updatedTask.updatedAt).getTime()).toBeGreaterThan(task.updatedAt.getTime())
		})
	})

	describe('addTaskPhase', () => {
		it('should add a new phase to task lifecycle', async () => {
			const task = {
				id: 'test-task-1',
				title: 'Test Task',
				status: 'in_progress' as const,
				mode: 'code' as const,
				priority: 'medium' as const,
				createdAt: new Date(),
				updatedAt: new Date(),
				lifecycle: {
					phases: [],
					currentPhase: null,
					startTime: null,
					endTime: null,
					duration: 0,
					checkpoints: []
				},
				dependencies: [],
				metadata: {}
			}

			mockFs.readFile.mockResolvedValue(JSON.stringify(task))

			const phase = {
				name: 'Implementation',
				description: 'Implementing the feature',
				estimatedDuration: 60
			}

			await taskTracker.addTaskPhase('test-task-1', phase)

			const writeCall = mockFs.writeFile.mock.calls[0]
			const updatedTask = JSON.parse(writeCall[1] as string)
			expect(updatedTask.lifecycle.phases).toHaveLength(1)
			expect(updatedTask.lifecycle.phases[0].name).toBe('Implementation')
			expect(updatedTask.lifecycle.currentPhase).toBe('Implementation')
		})

		it('should emit phase added event', async () => {
			const task = {
				id: 'test-task-1',
				title: 'Test Task',
				status: 'in_progress' as const,
				mode: 'code' as const,
				priority: 'medium' as const,
				createdAt: new Date(),
				updatedAt: new Date(),
				lifecycle: {
					phases: [],
					currentPhase: null,
					startTime: null,
					endTime: null,
					duration: 0,
					checkpoints: []
				},
				dependencies: [],
				metadata: {}
			}

			mockFs.readFile.mockResolvedValue(JSON.stringify(task))

			const phase = {
				name: 'Implementation',
				description: 'Implementing the feature',
				estimatedDuration: 60
			}

			await taskTracker.addTaskPhase('test-task-1', phase)

			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledWith(
				'task:phase_added',
				expect.objectContaining({
					taskId: 'test-task-1',
					phaseName: 'Implementation'
				}),
				'task_lifecycle'
			)
		})
	})

	describe('completeTaskPhase', () => {
		it('should complete current phase and move to next', async () => {
			const task = {
				id: 'test-task-1',
				title: 'Test Task',
				status: 'in_progress' as const,
				mode: 'code' as const,
				priority: 'medium' as const,
				createdAt: new Date(),
				updatedAt: new Date(),
				lifecycle: {
					phases: [
						{
							id: 'phase-1',
							name: 'Planning',
							description: 'Planning phase',
							status: 'completed',
							startTime: new Date(),
							endTime: new Date(),
							duration: 30,
							estimatedDuration: 30,
							outputs: {}
						},
						{
							id: 'phase-2',
							name: 'Implementation',
							description: 'Implementation phase',
							status: 'in_progress',
							startTime: new Date(),
							endTime: null,
							duration: 0,
							estimatedDuration: 60,
							outputs: {}
						}
					],
					currentPhase: 'Implementation',
					startTime: new Date(),
					endTime: null,
					duration: 30,
					checkpoints: []
				},
				dependencies: [],
				metadata: {}
			}

			mockFs.readFile.mockResolvedValue(JSON.stringify(task))

			await taskTracker.completeTaskPhase('test-task-1', 'Implementation', { result: 'success' })

			const writeCall = mockFs.writeFile.mock.calls[0]
			const updatedTask = JSON.parse(writeCall[1] as string)
			const implementationPhase = updatedTask.lifecycle.phases.find((p: any) => p.name === 'Implementation')
			expect(implementationPhase.status).toBe('completed')
			expect(implementationPhase.outputs).toEqual({ result: 'success' })
		})

		it('should emit phase completed event', async () => {
			const task = {
				id: 'test-task-1',
				title: 'Test Task',
				status: 'in_progress' as const,
				mode: 'code' as const,
				priority: 'medium' as const,
				createdAt: new Date(),
				updatedAt: new Date(),
				lifecycle: {
					phases: [
						{
							id: 'phase-1',
							name: 'Implementation',
							description: 'Implementation phase',
							status: 'in_progress',
							startTime: new Date(),
							endTime: null,
							duration: 0,
							estimatedDuration: 60,
							outputs: {}
						}
					],
					currentPhase: 'Implementation',
					startTime: new Date(),
					endTime: null,
					duration: 0,
					checkpoints: []
				},
				dependencies: [],
				metadata: {}
			}

			mockFs.readFile.mockResolvedValue(JSON.stringify(task))

			await taskTracker.completeTaskPhase('test-task-1', 'Implementation', { result: 'success' })

			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledWith(
				'task:phase_completed',
				expect.objectContaining({
					taskId: 'test-task-1',
					phaseName: 'Implementation'
				}),
				'task_lifecycle'
			)
		})
	})

	describe('createCheckpoint', () => {
		it('should create a checkpoint for the task', async () => {
			const task = {
				id: 'test-task-1',
				title: 'Test Task',
				status: 'in_progress' as const,
				mode: 'code' as const,
				priority: 'medium' as const,
				createdAt: new Date(),
				updatedAt: new Date(),
				lifecycle: {
					phases: [],
					currentPhase: null,
					startTime: new Date(),
					endTime: null,
					duration: 0,
					checkpoints: []
				},
				dependencies: [],
				metadata: {}
			}

			mockFs.readFile.mockResolvedValue(JSON.stringify(task))

			await taskTracker.createCheckpoint('test-task-1', 'Milestone reached', { progress: 50 })

			const writeCall = mockFs.writeFile.mock.calls[0]
			const updatedTask = JSON.parse(writeCall[1] as string)
			expect(updatedTask.lifecycle.checkpoints).toHaveLength(1)
			expect(updatedTask.lifecycle.checkpoints[0].description).toBe('Milestone reached')
			expect(updatedTask.lifecycle.checkpoints[0].data).toEqual({ progress: 50 })
		})
	})

	describe('getTask', () => {
		it('should return task when it exists', async () => {
			const task = {
				id: 'test-task-1',
				title: 'Test Task',
				status: 'pending',
				mode: 'code',
				priority: 'medium',
				createdAt: '2023-01-01T00:00:00.000Z',
				updatedAt: '2023-01-01T00:00:00.000Z',
				lifecycle: {
					phases: [],
					currentPhase: null,
					startTime: null,
					endTime: null,
					duration: 0,
					checkpoints: []
				},
				dependencies: [],
				metadata: {}
			}

			mockFs.readFile.mockResolvedValue(JSON.stringify(task))

			const result = await taskTracker.getTask('test-task-1')

			expect(result).toBeDefined()
			expect(result?.id).toBe('test-task-1')
			expect(result?.createdAt).toBeInstanceOf(Date)
		})

		it('should return null when task does not exist', async () => {
			mockFs.readFile.mockRejectedValue(new Error('File not found'))

			const result = await taskTracker.getTask('non-existent')

			expect(result).toBeNull()
		})
	})

	describe('getTasksByStatus', () => {
		it('should return tasks with specified status', async () => {
			const tasks = [
				{
					id: 'task-1',
					status: 'pending',
					title: 'Task 1',
					mode: 'code',
					priority: 'medium',
					createdAt: '2023-01-01T00:00:00.000Z',
					updatedAt: '2023-01-01T00:00:00.000Z',
					lifecycle: { phases: [], currentPhase: null, startTime: null, endTime: null, duration: 0, checkpoints: [] },
					dependencies: [],
					metadata: {}
				},
				{
					id: 'task-2',
					status: 'in_progress',
					title: 'Task 2',
					mode: 'code',
					priority: 'high',
					createdAt: '2023-01-01T00:00:00.000Z',
					updatedAt: '2023-01-01T00:00:00.000Z',
					lifecycle: { phases: [], currentPhase: null, startTime: null, endTime: null, duration: 0, checkpoints: [] },
					dependencies: [],
					metadata: {}
				}
			]

			mockFs.readFile
				.mockResolvedValueOnce(JSON.stringify(tasks[0]))
				.mockResolvedValueOnce(JSON.stringify(tasks[1]))
				.mockRejectedValue(new Error('No more files'))

			const result = await taskTracker.getTasksByStatus('pending')

			expect(result).toHaveLength(1)
			expect(result[0].id).toBe('task-1')
		})
	})

	describe('deleteTask', () => {
		it('should delete task successfully', async () => {
			mockFs.unlink = vi.fn().mockResolvedValue(undefined)

			await taskTracker.deleteTask('test-task-1')

			expect(mockFs.unlink).toHaveBeenCalledWith(
				expect.stringContaining('test-task-1.json')
			)
			expect(mockEventManagerInstance.emitLifecycleEvent).toHaveBeenCalledWith(
				'task:deleted',
				expect.objectContaining({ taskId: 'test-task-1' }),
				'task_lifecycle'
			)
		})

		it('should handle delete errors gracefully', async () => {
			mockFs.unlink = vi.fn().mockRejectedValue(new Error('Delete failed'))

			// Should not throw
			await expect(taskTracker.deleteTask('test-task-1')).resolves.toBeUndefined()
		})
	})

	describe('getTaskMetrics', () => {
		it('should calculate task metrics correctly', async () => {
			const tasks = [
				{
					id: 'task-1',
					status: 'completed',
					priority: 'high',
					createdAt: '2023-01-01T00:00:00.000Z',
					lifecycle: { duration: 60 }
				},
				{
					id: 'task-2',
					status: 'in_progress',
					priority: 'medium',
					createdAt: '2023-01-01T00:00:00.000Z',
					lifecycle: { duration: 30 }
				},
				{
					id: 'task-3',
					status: 'failed',
					priority: 'low',
					createdAt: '2023-01-01T00:00:00.000Z',
					lifecycle: { duration: 15 }
				}
			]

			// Mock getAllTasks to return test data
			vi.spyOn(taskTracker, 'getAllTasks').mockResolvedValue(tasks as any)

			const metrics = await taskTracker.getTaskMetrics()

			expect(metrics.totalTasks).toBe(3)
			expect(metrics.completedTasks).toBe(1)
			expect(metrics.failedTasks).toBe(1)
			expect(metrics.averageDuration).toBe(35) // (60 + 30 + 15) / 3
			expect(metrics.tasksByPriority.high).toBe(1)
			expect(metrics.tasksByPriority.medium).toBe(1)
			expect(metrics.tasksByPriority.low).toBe(1)
		})
	})

	describe('error handling', () => {
		it('should handle JSON parsing errors', async () => {
			mockFs.readFile.mockResolvedValue('invalid json')

			const result = await taskTracker.getTask('test-task-1')
			expect(result).toBeNull()
		})

		it('should handle concurrent task updates', async () => {
			const task = {
				id: 'test-task-1',
				title: 'Test Task',
				status: 'pending' as const,
				mode: 'code' as const,
				priority: 'medium' as const,
				createdAt: new Date(),
				updatedAt: new Date(),
				lifecycle: {
					phases: [],
					currentPhase: null,
					startTime: null,
					endTime: null,
					duration: 0,
					checkpoints: []
				},
				dependencies: [],
				metadata: {}
			}

			mockFs.readFile.mockResolvedValue(JSON.stringify(task))

			const promises = [
				taskTracker.updateTaskStatus('test-task-1', 'in_progress'),
				taskTracker.updateTaskStatus('test-task-1', 'completed'),
				taskTracker.createCheckpoint('test-task-1', 'Test checkpoint', {})
			]

			await Promise.all(promises)

			expect(mockFs.writeFile).toHaveBeenCalledTimes(3)
		})
	})
})
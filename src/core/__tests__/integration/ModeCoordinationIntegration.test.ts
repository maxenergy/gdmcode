import { describe, it, expect, beforeEach, afterEach, vi } from "vitest"
import { ModeCoordinator } from "../../coordination/ModeCoordinator"
import { ModeStateManager } from "../../lifecycle/ModeStateManager"
import { TaskLifecycleTracker } from "../../lifecycle/TaskLifecycleTracker"
import { EventManager } from "../../lifecycle/EventManager"
import { WorkflowContextManager } from "../../lifecycle/WorkflowContextManager"
import { CommonModes } from "../../../shared/types"

// Create Mode constants for easier testing
const Mode = CommonModes
import * as fs from "fs/promises"

// Mock file system operations
vi.mock("fs/promises")
vi.mock("../../utils/fs")

const mockFs = vi.mocked(fs)

describe("Mode Coordination Integration", () => {
	let modeCoordinator: ModeCoordinator
	let stateManager: ModeStateManager
	let taskTracker: TaskLifecycleTracker
	let eventManager: EventManager
	let contextManager: WorkflowContextManager
	const testWorkspaceRoot = "/test/workspace"

	beforeEach(async () => {
		vi.clearAllMocks()

		// Mock successful file operations
		mockFs.writeFile.mockResolvedValue(undefined)
		mockFs.readFile.mockResolvedValue("{}")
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

	describe("Basic Mode Coordination", () => {
		it("should initialize all components correctly", async () => {
			expect(modeCoordinator).toBeDefined()
			expect(stateManager).toBeDefined()
			expect(taskTracker).toBeDefined()
			expect(eventManager).toBeDefined()
			expect(contextManager).toBeDefined()
		})

		it("should handle simple mode coordination workflow", async () => {
			// Create a basic workflow context
			const workflowId = "test-workflow"
			await contextManager.createWorkflowContext(workflowId, {
				name: "Test Workflow",
				description: "Basic coordination test",
			})

			// Create a simple task
			const task = await taskTracker.createTask({
				title: "Test Task",
				mode: Mode.Code,
				priority: "medium",
			})

			expect(task).toBeDefined()
			expect(task.mode).toBe(Mode.Code)
		})
	})

	describe("Workflow Context Management", () => {
		it("should manage workflow context across operations", async () => {
			// Create workflow context
			const workflowId = "context-management-test"
			await contextManager.createWorkflowContext(workflowId, {
				name: "Context Management Test",
				description: "Testing workflow context management",
				metadata: { testType: "integration" },
			})

			// Set context data
			await contextManager.setContextData(workflowId, "project", {
				name: "Test Project",
				version: "1.0.0",
				dependencies: ["react", "typescript"],
			})

			// Retrieve and verify context data
			const projectContext = await contextManager.getContextData(workflowId, "project")
			expect(projectContext?.name).toBe("Test Project")
			expect(projectContext?.version).toBe("1.0.0")
		})
	})

	describe("Performance and Load Testing", () => {
		it("should handle multiple concurrent workflows", async () => {
			// Set up multiple concurrent workflows
			const workflowPromises = Array.from({ length: 5 }, async (_, i) => {
				const workflowId = `load-test-workflow-${i}`

				await contextManager.createWorkflowContext(workflowId, {
					name: `Load Test Workflow ${i}`,
					description: "Testing coordination under load",
				})

				const task = await taskTracker.createTask({
					title: `Load test task ${i}`,
					mode: Mode.Code,
					priority: "medium",
				})

				return { workflowId, taskId: task.id }
			})

			const workflows = await Promise.all(workflowPromises)

			// Verify all workflows were created successfully
			expect(workflows).toHaveLength(5)
			workflows.forEach((workflow, i) => {
				expect(workflow.workflowId).toBe(`load-test-workflow-${i}`)
				expect(workflow.taskId).toBeDefined()
			})
		})

		it("should handle high-volume task creation efficiently", async () => {
			const startTime = performance.now()

			// Create multiple tasks concurrently
			const taskPromises = Array.from({ length: 20 }, async (_, i) => {
				return taskTracker.createTask({
					title: `Performance test task ${i}`,
					mode: i % 2 === 0 ? Mode.Code : Mode.Debug,
					priority: "medium",
				})
			})

			const tasks = await Promise.all(taskPromises)
			const endTime = performance.now()
			const duration = endTime - startTime

			// Should complete efficiently
			expect(duration).toBeLessThan(5000) // 5 seconds
			expect(tasks).toHaveLength(20)

			// Verify all tasks were created correctly
			tasks.forEach((task, i) => {
				expect(task.title).toBe(`Performance test task ${i}`)
				expect(task.mode).toBe(i % 2 === 0 ? Mode.Code : Mode.Debug)
			})
		})
	})
})

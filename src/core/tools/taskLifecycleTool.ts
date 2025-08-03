import { ToolUse, AskApproval, HandleError, PushToolResult, RemoveClosingTag } from "../../shared/tools"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { TaskLifecycleTracker } from "../lifecycle/TaskLifecycleTracker"

export async function taskLifecycleTool(
	cline: Task,
	block: ToolUse,
	askApproval: AskApproval,
	handleError: HandleError,
	pushToolResult: PushToolResult,
	removeClosingTag: RemoveClosingTag,
) {
	const action: string | undefined = block.params.action
	const taskId: string | undefined = block.params.task_id

	try {
		if (block.partial) {
			const partialMessage = JSON.stringify({
				tool: "task_lifecycle",
				action: removeClosingTag("action", action),
				task_id: removeClosingTag("task_id", taskId),
			})

			await cline.ask("tool", partialMessage, block.partial).catch(() => {})
			return
		}

		if (!action) {
			cline.consecutiveMistakeCount++
			cline.recordToolError("task_lifecycle")
			pushToolResult(await cline.sayAndCreateMissingParamError("task_lifecycle", "action"))
			return
		}

		cline.consecutiveMistakeCount = 0

		const lifecycleTracker = TaskLifecycleTracker.getInstance()

		switch (action) {
			case "show_current_workflow":
				await showCurrentWorkflow(cline, lifecycleTracker, pushToolResult)
				break
			case "show_task_history":
				await showTaskHistory(cline, taskId, lifecycleTracker, pushToolResult)
				break
			case "show_active_chains":
				await showActiveChains(lifecycleTracker, pushToolResult)
				break
			case "show_task_summary":
				await showTaskSummary(cline, taskId, lifecycleTracker, pushToolResult)
				break
			default:
				pushToolResult(formatResponse.toolError(`Invalid action: ${action}`))
		}

	} catch (error) {
		await handleError("managing task lifecycle", error)
		return
	}
}

async function showCurrentWorkflow(
	cline: Task,
	lifecycleTracker: TaskLifecycleTracker,
	pushToolResult: PushToolResult
) {
	const rootTaskId = cline.rootTask?.taskId || cline.taskId
	const workflowVisualization = lifecycleTracker.generateWorkflowVisualization(rootTaskId)
	const taskSummary = lifecycleTracker.generateTaskSummary(cline.taskId)

	pushToolResult(`**Current Workflow Status:**

## Current Task
- **Task ID:** ${cline.taskId}
- **Root Task:** ${rootTaskId}
- **Parent Task:** ${cline.parentTask?.taskId || 'None'}

${taskSummary}

## Workflow Visualization
${workflowVisualization}

This shows the complete task hierarchy and execution status for the current workflow.`)
}

async function showTaskHistory(
	cline: Task,
	taskId: string | undefined,
	lifecycleTracker: TaskLifecycleTracker,
	pushToolResult: PushToolResult
) {
	const targetTaskId = taskId || cline.taskId
	const events = lifecycleTracker.getTaskEvents(targetTaskId)

	if (events.length === 0) {
		pushToolResult(`No lifecycle events found for task ${targetTaskId}`)
		return
	}

	let history = `**Task History for ${targetTaskId}:**\n\n`
	
	events.forEach((event, index) => {
		const timestamp = event.timestamp.toISOString()
		const eventIcon = getEventIcon(event.event)
		
		history += `${index + 1}. ${eventIcon} **${event.event.toUpperCase()}** (${event.mode})\n`
		history += `   - Time: ${timestamp}\n`
		
		if (event.metadata.message) {
			history += `   - Message: ${event.metadata.message}\n`
		}
		if (event.metadata.targetMode) {
			history += `   - Target Mode: ${event.metadata.targetMode}\n`
		}
		if (event.metadata.result) {
			history += `   - Result: ${event.metadata.result}\n`
		}
		if (event.metadata.error) {
			history += `   - Error: ${event.metadata.error}\n`
		}
		history += '\n'
	})

	pushToolResult(history)
}

async function showActiveChains(
	lifecycleTracker: TaskLifecycleTracker,
	pushToolResult: PushToolResult
) {
	const activeChains = lifecycleTracker.getActiveTaskChains()

	if (activeChains.length === 0) {
		pushToolResult("No active task chains found.")
		return
	}

	let result = `**Active Task Chains (${activeChains.length}):**\n\n`

	activeChains.forEach((chain, index) => {
		result += `## Chain ${index + 1}: ${chain.rootTaskId}\n`
		result += `- **Status:** ${chain.status}\n`
		result += `- **Created:** ${chain.createdAt.toISOString()}\n`
		result += `- **Updated:** ${chain.updatedAt.toISOString()}\n`
		result += `- **Tasks:** ${chain.tasks.length}\n\n`
		
		// Show first few tasks in the chain
		const tasksToShow = chain.tasks.slice(0, 3)
		tasksToShow.forEach(task => {
			const statusIcon = getStatusIcon(task.status)
			result += `  ${statusIcon} ${task.taskId} (${task.mode})\n`
		})
		
		if (chain.tasks.length > 3) {
			result += `  ... and ${chain.tasks.length - 3} more tasks\n`
		}
		result += '\n'
	})

	pushToolResult(result)
}

async function showTaskSummary(
	cline: Task,
	taskId: string | undefined,
	lifecycleTracker: TaskLifecycleTracker,
	pushToolResult: PushToolResult
) {
	const targetTaskId = taskId || cline.taskId
	const summary = lifecycleTracker.generateTaskSummary(targetTaskId)
	
	pushToolResult(summary)
}

function getEventIcon(event: string): string {
	switch (event) {
		case 'created': return '🆕'
		case 'started': return '▶️'
		case 'paused': return '⏸️'
		case 'resumed': return '▶️'
		case 'completed': return '✅'
		case 'failed': return '❌'
		case 'delegated': return '📤'
		default: return '📋'
	}
}

function getStatusIcon(status: string): string {
	switch (status) {
		case 'pending': return '⏳'
		case 'running': return '🔄'
		case 'completed': return '✅'
		case 'failed': return '❌'
		default: return '❓'
	}
}
import { ToolUse, AskApproval, HandleError, PushToolResult, RemoveClosingTag } from "../../shared/tools"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { LifecycleController } from "../lifecycle/LifecycleController"
import { WorkflowContextManager } from "../lifecycle/WorkflowContextManager"
import { EventManager } from "../lifecycle/EventManager"
import { ModeState } from "../lifecycle/ModeStateManager"
import { getWorkspacePath } from "../../utils/path"

export async function lifecycleManagementTool(
	cline: Task,
	block: ToolUse,
	askApproval: AskApproval,
	handleError: HandleError,
	pushToolResult: PushToolResult,
	removeClosingTag: RemoveClosingTag,
) {
	const action: string | undefined = block.params.action
	const data: any = block.params.data

	try {
		if (block.partial) {
			const partialMessage = JSON.stringify({
				tool: "lifecycle_management",
				action: removeClosingTag("action", action),
				data: removeClosingTag("data", JSON.stringify(data)),
			})

			await cline.ask("tool", partialMessage, block.partial).catch(() => {})
			return
		}

		if (!action) {
			cline.consecutiveMistakeCount++
			cline.recordToolError("lifecycle_management")
			pushToolResult(await cline.sayAndCreateMissingParamError("lifecycle_management", "action"))
			return
		}

		cline.consecutiveMistakeCount = 0

		const workspacePath = getWorkspacePath()
		const lifecycleController = LifecycleController.getInstance(cline.context, workspacePath)
		const contextManager = WorkflowContextManager.getInstance(cline.context, workspacePath)
		const eventManager = EventManager.getInstance()

		switch (action) {
			case "create_workflow":
				await createWorkflow(cline, data, contextManager, pushToolResult)
				break
			case "update_workflow_status":
				await updateWorkflowStatus(cline, data, contextManager, pushToolResult)
				break
			case "get_workflow_progress":
				await getWorkflowProgress(cline, data, contextManager, pushToolResult)
				break
			case "manage_shared_data":
				await manageSharedData(cline, data, contextManager, pushToolResult)
				break
			case "transition_mode_state":
				await transitionModeState(cline, data, lifecycleController, pushToolResult)
				break
			case "get_lifecycle_metrics":
				await getLifecycleMetrics(lifecycleController, pushToolResult)
				break
			case "subscribe_to_events":
				await subscribeToEvents(cline, data, eventManager, pushToolResult)
				break
			case "get_event_history":
				await getEventHistory(data, eventManager, pushToolResult)
				break
			default:
				pushToolResult(formatResponse.toolError(`Invalid action: ${action}`))
		}

	} catch (error) {
		await handleError("managing lifecycle", error)
		return
	}
}

async function createWorkflow(
	cline: Task,
	data: any,
	contextManager: WorkflowContextManager,
	pushToolResult: PushToolResult
) {
	const { name, description, metadata } = data

	if (!name || !description) {
		pushToolResult(formatResponse.toolError("Name and description are required"))
		return
	}

	const currentMode = (await cline.providerRef.deref()?.getState())?.mode || 'unknown'
	const workflowContext = await contextManager.createWorkflowContext(
		name,
		description,
		cline.rootTask?.taskId || cline.taskId,
		currentMode,
		metadata
	)

	pushToolResult(`**Workflow Created Successfully**

- **Workflow ID:** ${workflowContext.id}
- **Name:** ${workflowContext.name}
- **Description:** ${workflowContext.description}
- **Root Task:** ${workflowContext.rootTaskId}
- **Current Mode:** ${workflowContext.currentMode}
- **Status:** ${workflowContext.status}
- **Created:** ${workflowContext.createdAt.toISOString()}

The workflow context has been initialized and is ready for mode coordination. You can now add modes to the workflow and manage shared data across different execution phases.`)
}

async function updateWorkflowStatus(
	cline: Task,
	data: any,
	contextManager: WorkflowContextManager,
	pushToolResult: PushToolResult
) {
	const { workflowId, taskId, status, outputs } = data

	if (!workflowId || !taskId || !status) {
		pushToolResult(formatResponse.toolError("Workflow ID, task ID, and status are required"))
		return
	}

	await contextManager.updateModeStatus(workflowId, taskId, status, outputs || {})

	const context = await contextManager.getWorkflowContext(workflowId)
	const progress = contextManager.getWorkflowProgress(workflowId)

	pushToolResult(`**Workflow Status Updated**

- **Workflow:** ${context?.name}
- **Task:** ${taskId}
- **New Status:** ${status}
- **Progress:** ${progress.completedModes}/${progress.totalModes} modes (${progress.progressPercentage.toFixed(1)}%)

${outputs && Object.keys(outputs).length > 0 ? `**Outputs Added:**\n${Object.entries(outputs).map(([key, value]) => `- ${key}: ${value}`).join('\n')}` : ''}

The workflow status has been updated and progress tracking is current.`)
}

async function getWorkflowProgress(
	cline: Task,
	data: any,
	contextManager: WorkflowContextManager,
	pushToolResult: PushToolResult
) {
	const { workflowId } = data

	if (!workflowId) {
		pushToolResult(formatResponse.toolError("Workflow ID is required"))
		return
	}

	const progress = contextManager.getWorkflowProgress(workflowId)
	const summary = contextManager.generateContextSummary(workflowId)

	pushToolResult(`**Workflow Progress Report**

## Progress Overview
- **Total Modes:** ${progress.totalModes}
- **Completed:** ${progress.completedModes}
- **Active:** ${progress.activeModes}
- **Failed:** ${progress.failedModes}
- **Progress:** ${progress.progressPercentage.toFixed(1)}%

${progress.estimatedTimeRemaining ? `**Estimated Time Remaining:** ${formatDuration(progress.estimatedTimeRemaining)}` : ''}

## Detailed Summary
${summary}`)
}

async function manageSharedData(
	cline: Task,
	data: any,
	contextManager: WorkflowContextManager,
	pushToolResult: PushToolResult
) {
	const { workflowId, operation, key, value } = data

	if (!workflowId || !operation) {
		pushToolResult(formatResponse.toolError("Workflow ID and operation are required"))
		return
	}

	switch (operation) {
		case 'set':
			if (!key) {
				pushToolResult(formatResponse.toolError("Key is required for set operation"))
				return
			}
			await contextManager.setSharedData(workflowId, key, value)
			pushToolResult(`**Shared Data Updated**\n\nSet \`${key}\` = \`${JSON.stringify(value)}\` in workflow ${workflowId}`)
			break

		case 'get':
			if (!key) {
				pushToolResult(formatResponse.toolError("Key is required for get operation"))
				return
			}
			const retrievedValue = await contextManager.getSharedData(workflowId, key)
			pushToolResult(`**Shared Data Retrieved**\n\n\`${key}\` = \`${JSON.stringify(retrievedValue)}\``)
			break

		case 'set_global':
			if (!key) {
				pushToolResult(formatResponse.toolError("Key is required for set_global operation"))
				return
			}
			await contextManager.setGlobalContext(workflowId, key, value)
			pushToolResult(`**Global Context Updated**\n\nSet global \`${key}\` = \`${JSON.stringify(value)}\` in workflow ${workflowId}`)
			break

		case 'get_global':
			if (!key) {
				pushToolResult(formatResponse.toolError("Key is required for get_global operation"))
				return
			}
			const globalValue = await contextManager.getGlobalContext(workflowId, key)
			pushToolResult(`**Global Context Retrieved**\n\nGlobal \`${key}\` = \`${JSON.stringify(globalValue)}\``)
			break

		default:
			pushToolResult(formatResponse.toolError(`Invalid operation: ${operation}`))
	}
}

async function transitionModeState(
	cline: Task,
	data: any,
	lifecycleController: LifecycleController,
	pushToolResult: PushToolResult
) {
	const { taskId, newState, trigger, metadata } = data

	if (!taskId || !newState || !trigger) {
		pushToolResult(formatResponse.toolError("Task ID, new state, and trigger are required"))
		return
	}

	// Validate state
	if (!Object.values(ModeState).includes(newState)) {
		pushToolResult(formatResponse.toolError(`Invalid state: ${newState}`))
		return
	}

	await lifecycleController.transitionTaskState(taskId, newState, trigger, metadata || {})

	pushToolResult(`**Mode State Transition**

- **Task:** ${taskId}
- **New State:** ${newState}
- **Trigger:** ${trigger}
- **Timestamp:** ${new Date().toISOString()}

${metadata && Object.keys(metadata).length > 0 ? `**Metadata:**\n${Object.entries(metadata).map(([key, value]) => `- ${key}: ${value}`).join('\n')}` : ''}

The mode state has been successfully transitioned and lifecycle tracking has been updated.`)
}

async function getLifecycleMetrics(
	lifecycleController: LifecycleController,
	pushToolResult: PushToolResult
) {
	const metrics = lifecycleController.getLifecycleMetrics()
	const report = lifecycleController.generateLifecycleReport()

	pushToolResult(`**Lifecycle Metrics**

## System Overview
- **Total Tasks:** ${metrics.totalTasks}
- **Active Tasks:** ${metrics.activeTasks}
- **Completed Tasks:** ${metrics.completedTasks}
- **Failed Tasks:** ${metrics.failedTasks}
- **Average Execution Time:** ${formatDuration(metrics.averageExecutionTime)}

## State Distribution
${Object.entries(metrics.stateDistribution)
	.filter(([_, count]) => count > 0)
	.map(([state, count]) => `- **${state}:** ${count}`)
	.join('\n')}

## Detailed Report
${report}`)
}

async function subscribeToEvents(
	cline: Task,
	data: any,
	eventManager: EventManager,
	pushToolResult: PushToolResult
) {
	const { eventType, filter } = data

	if (!eventType) {
		pushToolResult(formatResponse.toolError("Event type is required"))
		return
	}

	const subscriptionId = eventManager.subscribe(
		eventType,
		(eventData) => {
			console.log(`Event received: ${eventType}`, eventData)
		},
		{ filter }
	)

	pushToolResult(`**Event Subscription Created**

- **Event Type:** ${eventType}
- **Subscription ID:** ${subscriptionId}
- **Filter:** ${filter ? 'Yes' : 'No'}

You are now subscribed to ${eventType} events. The subscription will remain active for the duration of this task.`)
}

async function getEventHistory(
	data: any,
	eventManager: EventManager,
	pushToolResult: PushToolResult
) {
	const { eventType, source, limit } = data
	
	const filter: any = {}
	if (eventType) filter.eventType = eventType
	if (source) filter.source = source

	const events = eventManager.getEventHistory(filter)
	const limitedEvents = limit ? events.slice(0, limit) : events.slice(0, 20)

	let result = `**Event History**\n\n`
	result += `Found ${events.length} events${limit ? ` (showing first ${limitedEvents.length})` : ''}\n\n`

	limitedEvents.forEach((event, index) => {
		result += `${index + 1}. **${event.type}** (${event.source})\n`
		result += `   - Time: ${event.timestamp.toISOString()}\n`
		result += `   - Data: ${JSON.stringify(event.data, null, 2)}\n\n`
	})

	if (events.length === 0) {
		result += "No events found matching the specified criteria."
	}

	pushToolResult(result)
}

function formatDuration(milliseconds: number): string {
	const seconds = Math.floor(milliseconds / 1000)
	const minutes = Math.floor(seconds / 60)
	const hours = Math.floor(minutes / 60)

	if (hours > 0) {
		return `${hours}h ${minutes % 60}m`
	} else if (minutes > 0) {
		return `${minutes}m ${seconds % 60}s`
	} else {
		return `${seconds}s`
	}
}
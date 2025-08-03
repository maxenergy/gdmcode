import { ToolUse, AskApproval, HandleError, PushToolResult, RemoveClosingTag } from "../../shared/tools"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { ModeCoordinator, MessageType, MessagePriority } from "../coordination/ModeCoordinator"
import { TaskChain, ExecutionStrategy } from "../coordination/TaskChain"
import { DependencyResolver, DependencyType } from "../coordination/DependencyResolver"
import { WorkflowPatterns, PatternCategory } from "../coordination/WorkflowPatterns"
import { WorkflowContextManager } from "../lifecycle/WorkflowContextManager"
import { EventManager } from "../lifecycle/EventManager"
import { getWorkspacePath } from "../../utils/path"

export async function coordinationTool(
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
				tool: "coordination",
				action: removeClosingTag("action", action),
				data: removeClosingTag("data", JSON.stringify(data)),
			})

			await cline.ask("tool", partialMessage, block.partial).catch(() => {})
			return
		}

		if (!action) {
			cline.consecutiveMistakeCount++
			cline.recordToolError("coordination")
			pushToolResult(await cline.sayAndCreateMissingParamError("coordination", "action"))
			return
		}

		cline.consecutiveMistakeCount = 0

		const workspacePath = getWorkspacePath()
		const contextManager = WorkflowContextManager.getInstance(cline.context, workspacePath)
		const eventManager = EventManager.getInstance()
		const modeCoordinator = ModeCoordinator.getInstance(cline.context, workspacePath)
		const taskChain = new TaskChain(modeCoordinator, contextManager, eventManager)
		const dependencyResolver = new DependencyResolver(eventManager)
		const workflowPatterns = new WorkflowPatterns(
			modeCoordinator,
			taskChain,
			dependencyResolver,
			contextManager,
			eventManager
		)

		switch (action) {
			case "register_endpoint":
				await registerEndpoint(cline, data, modeCoordinator, pushToolResult)
				break
			case "send_message":
				await sendMessage(data, modeCoordinator, pushToolResult)
				break
			case "create_task_chain":
				await createTaskChain(data, taskChain, pushToolResult)
				break
			case "add_dependency":
				await addDependency(data, dependencyResolver, pushToolResult)
				break
			case "resolve_dependencies":
				await resolveDependencies(data, dependencyResolver, pushToolResult)
				break
			case "execute_pattern":
				await executePattern(data, workflowPatterns, pushToolResult)
				break
			case "get_pattern_recommendations":
				await getPatternRecommendations(data, workflowPatterns, pushToolResult)
				break
			case "get_coordination_status":
				await getCoordinationStatus(modeCoordinator, taskChain, dependencyResolver, pushToolResult)
				break
			default:
				pushToolResult(formatResponse.toolError(`Invalid action: ${action}`))
		}

	} catch (error) {
		await handleError("coordinating modes", error)
		return
	}
}

async function registerEndpoint(
	cline: Task,
	data: any,
	modeCoordinator: ModeCoordinator,
	pushToolResult: PushToolResult
) {
	const { modeSlug, capabilities } = data
	const currentMode = (await cline.providerRef.deref()?.getState())?.mode || modeSlug || 'unknown'

	const endpoint = modeCoordinator.registerEndpoint(
		currentMode,
		cline.taskId,
		capabilities || []
	)

	pushToolResult(`**Mode Endpoint Registered**

- **Mode:** ${endpoint.modeSlug}
- **Task ID:** ${endpoint.taskId}
- **Status:** ${endpoint.status}
- **Capabilities:** ${endpoint.capabilities.join(', ') || 'None'}
- **Processing Capacity:** ${endpoint.processingCapacity}

The mode endpoint is now registered and ready to participate in coordinated workflows.`)
}

async function sendMessage(
	data: any,
	modeCoordinator: ModeCoordinator,
	pushToolResult: PushToolResult
) {
	const { from, to, type, payload, priority, correlationId, workflowId } = data

	if (!from || !to || !type || !payload) {
		pushToolResult(formatResponse.toolError("From, to, type, and payload are required"))
		return
	}

	const messageId = await modeCoordinator.sendMessage(
		from,
		to,
		type as MessageType,
		payload,
		{
			priority: priority as MessagePriority || MessagePriority.Normal,
			correlationId,
			workflowId
		}
	)

	pushToolResult(`**Message Sent Successfully**

- **Message ID:** ${messageId}
- **From:** ${from}
- **To:** ${to}
- **Type:** ${type}
- **Priority:** ${priority || 'normal'}
- **Timestamp:** ${new Date().toISOString()}

The message has been queued for delivery to the target mode endpoint.`)
}

async function createTaskChain(
	data: any,
	taskChain: TaskChain,
	pushToolResult: PushToolResult
) {
	const { name, description, strategy, nodes } = data

	if (!name || !description) {
		pushToolResult(formatResponse.toolError("Name and description are required"))
		return
	}

	const execution = taskChain.createExecution(
		name,
		description,
		strategy as ExecutionStrategy || ExecutionStrategy.Sequential
	)

	// Add nodes if provided
	if (nodes && Array.isArray(nodes)) {
		for (const node of nodes) {
			taskChain.addNode(
				execution.id,
				node.taskId,
				node.modeSlug,
				node.dependencies || [],
				node.inputs || {},
				{
					estimatedDuration: node.estimatedDuration,
					maxRetries: node.maxRetries,
					metadata: node.metadata
				}
			)
		}
	}

	pushToolResult(`**Task Chain Created**

- **Execution ID:** ${execution.id}
- **Name:** ${execution.name}
- **Strategy:** ${execution.executionStrategy}
- **Nodes:** ${execution.nodes.size}
- **Status:** ${execution.status}
- **Created:** ${execution.createdAt.toISOString()}

The task chain is ready for execution. Use the execution ID to start, monitor, or modify the chain.`)
}

async function addDependency(
	data: any,
	dependencyResolver: DependencyResolver,
	pushToolResult: PushToolResult
) {
	const { sourceTaskId, targetTaskId, type, condition, dataTransfer, metadata } = data

	if (!sourceTaskId || !targetTaskId || !type) {
		pushToolResult(formatResponse.toolError("Source task ID, target task ID, and type are required"))
		return
	}

	const dependency = dependencyResolver.addDependency(
		sourceTaskId,
		targetTaskId,
		type as DependencyType,
		{
			condition,
			data: dataTransfer,
			metadata
		}
	)

	pushToolResult(`**Dependency Added**

- **Dependency ID:** ${dependency.id}
- **Source:** ${dependency.sourceTaskId}
- **Target:** ${dependency.targetTaskId}
- **Type:** ${dependency.type}
- **Status:** ${dependency.status}
- **Created:** ${dependency.createdAt.toISOString()}

${dependency.condition ? `**Condition:** ${dependency.condition}` : ''}
${dependency.data ? `**Data Transfer:** ${dependency.data.sourceOutputKey} → ${dependency.data.targetInputKey}` : ''}

The dependency has been registered and will be enforced during task execution.`)
}

async function resolveDependencies(
	data: any,
	dependencyResolver: DependencyResolver,
	pushToolResult: PushToolResult
) {
	const { tasks } = data

	if (!tasks || !Array.isArray(tasks)) {
		pushToolResult(formatResponse.toolError("Tasks array is required"))
		return
	}

	const result = dependencyResolver.resolveDependencies(tasks)
	const report = dependencyResolver.generateDependencyReport()

	pushToolResult(`**Dependency Resolution Results**

## Resolution Status
- **Success:** ${result.success ? 'Yes' : 'No'}
- **Ready Tasks:** ${result.readyTasks.length}
- **Blocked Tasks:** ${result.blockedTasks.length}
- **Violated Dependencies:** ${result.violatedDependencies.length}

## Ready Tasks
${result.readyTasks.length > 0 ? result.readyTasks.map(taskId => `- ${taskId}`).join('\n') : 'None'}

## Blocked Tasks
${result.blockedTasks.length > 0 ? result.blockedTasks.map(taskId => `- ${taskId}`).join('\n') : 'None'}

## Optimization Suggestions
${result.suggestions.length > 0 ? result.suggestions.map(suggestion => 
	`- **${suggestion.type}** (${suggestion.impact} impact): ${suggestion.description}`
).join('\n') : 'None'}

## Detailed Report
${report}`)
}

async function executePattern(
	data: any,
	workflowPatterns: WorkflowPatterns,
	pushToolResult: PushToolResult
) {
	const { patternId, name, parameters, context } = data

	if (!patternId || !name) {
		pushToolResult(formatResponse.toolError("Pattern ID and name are required"))
		return
	}

	try {
		const execution = await workflowPatterns.executePattern(
			patternId,
			name,
			parameters || {},
			context || {}
		)

		const report = workflowPatterns.generateExecutionReport(execution.id)

		pushToolResult(`**Workflow Pattern Execution Started**

- **Execution ID:** ${execution.id}
- **Pattern:** ${patternId}
- **Name:** ${execution.name}
- **Status:** ${execution.status}
- **Current Phase:** ${execution.currentPhase}

${report}

The workflow pattern is now executing. Monitor progress using the execution ID.`)

	} catch (error) {
		pushToolResult(formatResponse.toolError(`Pattern execution failed: ${error.message}`))
	}
}

async function getPatternRecommendations(
	data: any,
	workflowPatterns: WorkflowPatterns,
	pushToolResult: PushToolResult
) {
	const { projectType, requirements, constraints, preferences } = data

	const recommendations = workflowPatterns.getPatternRecommendations({
		projectType,
		requirements,
		constraints,
		preferences
	})

	let result = `**Workflow Pattern Recommendations**\n\n`
	
	if (recommendations.length === 0) {
		result += "No patterns match the specified criteria."
	} else {
		result += `Found ${recommendations.length} recommended patterns:\n\n`
		
		recommendations.slice(0, 5).forEach((pattern, index) => {
			result += `${index + 1}. **${pattern.name}** (${pattern.id})\n`
			result += `   - Category: ${pattern.category}\n`
			result += `   - Description: ${pattern.description}\n`
			result += `   - Phases: ${pattern.phases.length}\n`
			result += `   - Strategy: ${pattern.defaultStrategy}\n\n`
		})

		if (recommendations.length > 5) {
			result += `... and ${recommendations.length - 5} more patterns available.`
		}
	}

	pushToolResult(result)
}

async function getCoordinationStatus(
	modeCoordinator: ModeCoordinator,
	taskChain: TaskChain,
	dependencyResolver: DependencyResolver,
	pushToolResult: PushToolResult
) {
	const coordinationStatus = modeCoordinator.getCoordinationStatus()
	const coordinationReport = modeCoordinator.generateCoordinationReport()
	const dependencyStats = dependencyResolver.getDependencyStatistics()

	pushToolResult(`**Coordination System Status**

## Mode Coordination
- **Active Endpoints:** ${coordinationStatus.activeEndpoints}
- **Healthy Endpoints:** ${coordinationStatus.healthyEndpoints}
- **Pending Messages:** ${coordinationStatus.totalMessages}
- **Active Channels:** ${coordinationStatus.activeChannels}
- **Average Load:** ${coordinationStatus.averageLoad.toFixed(2)}

## Dependency Management
- **Total Dependencies:** ${dependencyStats.totalDependencies}
- **Average Resolution Time:** ${formatDuration(dependencyStats.averageResolutionTime)}
- **Pending Dependencies:** ${dependencyStats.dependenciesByStatus.pending || 0}
- **Satisfied Dependencies:** ${dependencyStats.dependenciesByStatus.satisfied || 0}

## Detailed Reports

### Mode Coordination
${coordinationReport}

### Dependency Statistics
${Object.entries(dependencyStats.dependenciesByType)
	.filter(([_, count]) => count > 0)
	.map(([type, count]) => `- **${type}:** ${count}`)
	.join('\n')}`)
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
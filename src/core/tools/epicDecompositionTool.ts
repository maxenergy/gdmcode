import { ToolUse, AskApproval, HandleError, PushToolResult, RemoveClosingTag } from "../../shared/tools"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { EpicDecompositionEngine, DecompositionContext } from "../decomposition/EpicDecompositionEngine"
import { RequirementsManager } from "../requirements/RequirementsManager"
import { getWorkspacePath } from "../../utils/path"

export async function epicDecompositionTool(
	cline: Task,
	block: ToolUse,
	askApproval: AskApproval,
	handleError: HandleError,
	pushToolResult: PushToolResult,
	removeClosingTag: RemoveClosingTag,
) {
	const action: string | undefined = block.params.action
	const sessionId: string | undefined = block.params.session_id
	const data: any = block.params.data

	try {
		if (block.partial) {
			const partialMessage = JSON.stringify({
				tool: "epic_decomposition",
				action: removeClosingTag("action", action),
				session_id: removeClosingTag("session_id", sessionId),
				data: removeClosingTag("data", JSON.stringify(data)),
			})

			await cline.ask("tool", partialMessage, block.partial).catch(() => {})
			return
		}

		if (!action) {
			cline.consecutiveMistakeCount++
			cline.recordToolError("epic_decomposition")
			pushToolResult(await cline.sayAndCreateMissingParamError("epic_decomposition", "action"))
			return
		}

		cline.consecutiveMistakeCount = 0

		const workspacePath = getWorkspacePath()
		const requirementsManager = RequirementsManager.getInstance(workspacePath)
		const decompositionEngine = new EpicDecompositionEngine()

		switch (action) {
			case "decompose_requirements":
				await decomposeRequirements(cline, sessionId, data, requirementsManager, decompositionEngine, pushToolResult)
				break
			case "create_implementation_plan":
				await createImplementationPlan(cline, sessionId, data, requirementsManager, decompositionEngine, pushToolResult)
				break
			case "generate_todo_list":
				await generateTodoList(cline, sessionId, data, decompositionEngine, pushToolResult)
				break
			case "analyze_dependencies":
				await analyzeDependencies(cline, sessionId, data, decompositionEngine, pushToolResult)
				break
			default:
				pushToolResult(formatResponse.toolError(`Invalid action: ${action}`))
		}

	} catch (error) {
		await handleError("performing epic decomposition", error)
		return
	}
}

async function decomposeRequirements(
	cline: Task,
	sessionId: string | undefined,
	data: any,
	requirementsManager: RequirementsManager,
	decompositionEngine: EpicDecompositionEngine,
	pushToolResult: PushToolResult
) {
	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const session = await requirementsManager.getSession(sessionId)
	if (!session) {
		pushToolResult(formatResponse.toolError(`Requirements session ${sessionId} not found`))
		return
	}

	const context: DecompositionContext = {
		projectName: session.projectName,
		requirements: session.requirements,
		constraints: data?.constraints || [],
		resources: {
			availableModes: ['architect', 'code', 'ask', 'debug'],
			preferences: data?.preferences || {}
		}
	}

	const epics = decompositionEngine.decomposeRequirementsIntoEpics(session.requirements, context)

	pushToolResult(`**Requirements Decomposed into ${epics.length} Epics:**

${epics.map((epic, index) => `
### Epic ${index + 1}: ${epic.title}
- **Description:** ${epic.description}
- **Priority:** ${epic.priority}
- **Estimated Effort:** ${epic.estimatedEffort} story points
- **Requirements:** ${epic.requirements.length} requirements
- **Acceptance Criteria:**
${epic.acceptanceCriteria.map(criteria => `  - ${criteria}`).join('\n')}
`).join('\n')}

**Next Steps:**
1. Review and approve the epic breakdown
2. Use \`create_implementation_plan\` to generate detailed tasks
3. Use \`generate_todo_list\` to create actionable todo items`)
}

async function createImplementationPlan(
	cline: Task,
	sessionId: string | undefined,
	data: any,
	requirementsManager: RequirementsManager,
	decompositionEngine: EpicDecompositionEngine,
	pushToolResult: PushToolResult
) {
	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const session = await requirementsManager.getSession(sessionId)
	if (!session) {
		pushToolResult(formatResponse.toolError(`Requirements session ${sessionId} not found`))
		return
	}

	const context: DecompositionContext = {
		projectName: session.projectName,
		requirements: session.requirements,
		constraints: data?.constraints || [],
		resources: {
			availableModes: ['architect', 'code', 'ask', 'debug'],
			preferences: data?.preferences || {}
		}
	}

	// First decompose into epics
	const epics = decompositionEngine.decomposeRequirementsIntoEpics(session.requirements, context)

	// Then decompose each epic into tasks
	const allTasks = []
	for (const epic of epics) {
		const tasks = decompositionEngine.decomposeEpicIntoTasks(epic.id, context)
		allTasks.push(...tasks)
	}

	// Generate implementation sequence
	const sequence = decompositionEngine.generateImplementationSequence()

	pushToolResult(`**Implementation Plan Created:**

## Project Overview
- **Total Epics:** ${epics.length}
- **Total Tasks:** ${allTasks.length}
- **Estimated Duration:** ${sequence.estimatedDuration} story points
- **Implementation Phases:** ${sequence.phases.length}

## Implementation Phases

${sequence.phases.map((phase, index) => `
### ${phase.name}
- **Description:** ${phase.description}
- **Tasks:** ${phase.tasks.length}
- **Estimated Duration:** ${phase.estimatedDuration} story points
- **Dependencies:** ${phase.dependencies.length > 0 ? phase.dependencies.join(', ') : 'None'}
`).join('\n')}

## Critical Path
The following tasks are on the critical path and should be prioritized:
${sequence.criticalPath.map(taskId => {
	const task = allTasks.find(t => t.id === taskId)
	return task ? `- ${task.title} (${task.estimatedEffort} points)` : `- Task ${taskId}`
}).join('\n')}

**Next Steps:**
1. Review the implementation plan
2. Use \`generate_todo_list\` to create detailed todo items
3. Begin implementation with Phase 1 tasks`)
}

async function generateTodoList(
	cline: Task,
	sessionId: string | undefined,
	data: any,
	decompositionEngine: EpicDecompositionEngine,
	pushToolResult: PushToolResult
) {
	const todoItems = decompositionEngine.convertToTodoItems()

	// Update the task's todo list
	cline.todoList = todoItems

	pushToolResult(`**Todo List Generated:**

Created ${todoItems.length} todo items organized hierarchically:

${todoItems.slice(0, 10).map((item, index) => `
${index + 1}. **${item.text}**
   - Priority: ${item.priority}
   - Effort: ${item.estimatedEffort} points
   - Status: ${item.completed ? '✅ Completed' : '⏳ Pending'}
   ${item.description ? `- Description: ${item.description}` : ''}
`).join('\n')}

${todoItems.length > 10 ? `\n... and ${todoItems.length - 10} more items` : ''}

The todo list has been updated and is now available for task delegation. You can now use the \`new_task\` tool to delegate specific items to appropriate modes.

**Recommended next actions:**
1. Start with high-priority epic items
2. Delegate design tasks to Architect mode
3. Delegate implementation tasks to Code mode
4. Delegate testing tasks to Debug mode`)
}

async function analyzeDependencies(
	cline: Task,
	sessionId: string | undefined,
	data: any,
	decompositionEngine: EpicDecompositionEngine,
	pushToolResult: PushToolResult
) {
	const sequence = decompositionEngine.generateImplementationSequence()

	pushToolResult(`**Dependency Analysis:**

## Critical Path Analysis
- **Total Duration:** ${sequence.estimatedDuration} story points
- **Critical Path Length:** ${sequence.criticalPath.length} tasks
- **Parallelization Opportunities:** ${sequence.phases.length} phases can run in sequence

## Phase Dependencies
${sequence.phases.map((phase, index) => `
### ${phase.name}
- **Can start after:** ${phase.dependencies.length > 0 ? phase.dependencies.join(', ') : 'Project start'}
- **Duration:** ${phase.estimatedDuration} story points
- **Tasks:** ${phase.tasks.length}
`).join('\n')}

## Recommendations
1. **Focus on Critical Path:** Prioritize tasks on the critical path to avoid delays
2. **Parallel Execution:** Tasks within the same phase can potentially run in parallel
3. **Resource Allocation:** Consider assigning different modes to different phases
4. **Risk Mitigation:** Monitor critical path tasks closely for potential delays

This analysis helps optimize the implementation sequence and identify potential bottlenecks.`)
}
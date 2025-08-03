import delay from "delay"

import { ToolUse, AskApproval, HandleError, PushToolResult, RemoveClosingTag } from "../../shared/tools"
import { Task } from "../task/Task"
import { defaultModeSlug, getModeBySlug } from "../../shared/modes"
import { formatResponse } from "../prompts/responses"
import { t } from "../../i18n"
import { TaskLifecycleTracker } from "../lifecycle/TaskLifecycleTracker"

export async function newTaskTool(
	cline: Task,
	block: ToolUse,
	askApproval: AskApproval,
	handleError: HandleError,
	pushToolResult: PushToolResult,
	removeClosingTag: RemoveClosingTag,
) {
	const mode: string | undefined = block.params.mode
	const message: string | undefined = block.params.message

	try {
		if (block.partial) {
			const partialMessage = JSON.stringify({
				tool: "newTask",
				mode: removeClosingTag("mode", mode),
				content: removeClosingTag("message", message),
			})

			await cline.ask("tool", partialMessage, block.partial).catch(() => {})
			return
		} else {
			if (!mode) {
				cline.consecutiveMistakeCount++
				cline.recordToolError("new_task")
				pushToolResult(await cline.sayAndCreateMissingParamError("new_task", "mode"))
				return
			}

			if (!message) {
				cline.consecutiveMistakeCount++
				cline.recordToolError("new_task")
				pushToolResult(await cline.sayAndCreateMissingParamError("new_task", "message"))
				return
			}

			cline.consecutiveMistakeCount = 0
			// Un-escape one level of backslashes before '@' for hierarchical subtasks
			// Un-escape one level: \\@ -> \@ (removes one backslash for hierarchical subtasks)
			const unescapedMessage = message.replace(/\\\\@/g, "\\@")

			// Verify the mode exists
			const targetMode = getModeBySlug(mode, (await cline.providerRef.deref()?.getState())?.customModes)

			if (!targetMode) {
				pushToolResult(formatResponse.toolError(`Invalid mode: ${mode}`))
				return
			}

			const toolMessage = JSON.stringify({
				tool: "newTask",
				mode: targetMode.name,
				content: message,
			})

			const didApprove = await askApproval("tool", toolMessage)

			if (!didApprove) {
				return
			}

			const provider = cline.providerRef.deref()

			if (!provider) {
				return
			}

			if (cline.enableCheckpoints) {
				cline.checkpointSave(true)
			}

			// Preserve the current mode so we can resume with it later.
			cline.pausedModeSlug = (await provider.getState()).mode ?? defaultModeSlug

			// Switch mode first, then create new task instance.
			await provider.handleModeSwitch(mode)

			// Delay to allow mode change to take effect before next tool is executed.
			await delay(500)

			// Track task creation and delegation
			const lifecycleTracker = TaskLifecycleTracker.getInstance()
			
			// Extract context from current task if available
			const taskContext = {
				requirements: cline.todoList?.filter(item => !item.completed).map(item => item.text) || [],
				dependencies: [],
				expectedOutputs: [`Task completion in ${targetMode.name} mode`],
				metadata: {
					delegatedFrom: cline.taskId,
					originalMode: (await provider.getState()).mode,
					targetMode: mode
				}
			}

			const newCline = await provider.initClineWithTask(unescapedMessage, undefined, cline)
			if (!newCline) {
				pushToolResult(t("tools:newTask.errors.policy_restriction"))
				return
			}

			// Track the task creation and delegation
			lifecycleTracker.trackTaskCreated(newCline, unescapedMessage, cline, taskContext)
			lifecycleTracker.trackTaskDelegated(newCline, targetMode.name, unescapedMessage, cline)

			cline.emit("taskSpawned", newCline.taskId)

			// Generate enhanced task summary with lifecycle information
			const taskSummary = lifecycleTracker.generateTaskSummary(newCline.taskId)
			const workflowVisualization = lifecycleTracker.generateWorkflowVisualization(cline.rootTask?.taskId || cline.taskId)

			pushToolResult(`Successfully created new task in ${targetMode.name} mode with lifecycle tracking.

**Task Details:**
- **Task ID:** ${newCline.taskId}
- **Target Mode:** ${targetMode.name}
- **Message:** ${unescapedMessage}
- **Parent Task:** ${cline.taskId}

${taskSummary}

**Current Workflow:**
${workflowVisualization}

The task has been delegated and is now being executed. The parent task will wait for completion and receive the results.`)

			// Set the isPaused flag to true so the parent
			// task can wait for the sub-task to finish.
			cline.isPaused = true
			cline.emit("taskPaused")

			return
		}
	} catch (error) {
		await handleError("creating new task", error)
		return
	}
}

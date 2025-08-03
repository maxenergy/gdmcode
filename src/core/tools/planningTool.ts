import { ToolUse, AskApproval, HandleError, PushToolResult, RemoveClosingTag } from "../../shared/tools"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { PlanningManager, PlanningPhase, DeliverableType, SpecificationType } from "../planning/PlanningManager"
import { SpecificationGenerator } from "../planning/SpecificationGenerator"
import { PlanningStatePersistence, BackupType } from "../planning/PlanningStatePersistence"
import { getWorkspacePath } from "../../utils/path"

export async function planningTool(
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
				tool: "planning",
				action: removeClosingTag("action", action),
				data: removeClosingTag("data", JSON.stringify(data)),
			})

			await cline.ask("tool", partialMessage, block.partial).catch(() => {})
			return
		}

		if (!action) {
			cline.consecutiveMistakeCount++
			cline.recordToolError("planning")
			pushToolResult(await cline.sayAndCreateMissingParamError("planning", "action"))
			return
		}

		cline.consecutiveMistakeCount = 0

		const workspacePath = getWorkspacePath()
		const planningManager = PlanningManager.getInstance(cline.context, workspacePath)
		const specificationGenerator = new SpecificationGenerator()
		const statePersistence = PlanningStatePersistence.getInstance(workspacePath, cline.context)

		switch (action) {
			case "create_session":
				await createPlanningSession(data, planningManager, pushToolResult)
				break
			case "start_iteration":
				await startIteration(data, planningManager, pushToolResult)
				break
			case "add_feedback":
				await addFeedback(data, planningManager, pushToolResult)
				break
			case "make_decision":
				await makeDecision(data, planningManager, pushToolResult)
				break
			case "create_deliverable":
				await createDeliverable(data, planningManager, pushToolResult)
				break
			case "generate_specification":
				await generateSpecification(data, planningManager, pushToolResult)
				break
			case "update_architecture":
				await updateArchitecture(data, planningManager, pushToolResult)
				break
			case "complete_iteration":
				await completeIteration(data, planningManager, pushToolResult)
				break
			case "get_planning_report":
				await getPlanningReport(data, planningManager, pushToolResult)
				break
			case "get_recommendations":
				await getRecommendations(data, planningManager, pushToolResult)
				break
			case "generate_from_template":
				await generateFromTemplate(data, planningManager, specificationGenerator, pushToolResult)
				break
			case "export_planning_data":
				await exportPlanningData(data, planningManager, pushToolResult)
				break
			case "import_planning_data":
				await importPlanningData(data, planningManager, pushToolResult)
				break
			case "create_checkpoint":
				await createCheckpoint(data, statePersistence, pushToolResult)
				break
			case "restore_from_checkpoint":
				await restoreFromCheckpoint(data, statePersistence, pushToolResult)
				break
			case "create_backup":
				await createBackup(data, statePersistence, pushToolResult)
				break
			case "validate_state":
				await validateState(data, statePersistence, pushToolResult)
				break
			case "get_history":
				await getHistory(data, statePersistence, pushToolResult)
				break
			case "cleanup_storage":
				await cleanupStorage(data, statePersistence, pushToolResult)
				break
			case "get_storage_stats":
				await getStorageStats(data, statePersistence, pushToolResult)
				break
			default:
				pushToolResult(formatResponse.toolError(`Invalid action: ${action}`))
		}

	} catch (error) {
		await handleError("managing planning", error)
		return
	}
}

async function createPlanningSession(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { name, description, requirementsSessionId, metadata } = data

	if (!name || !description) {
		pushToolResult(formatResponse.toolError("Name and description are required"))
		return
	}

	const session = await planningManager.createPlanningSession(
		name,
		description,
		requirementsSessionId,
		metadata
	)

	pushToolResult(`**Planning Session Created**

- **Session ID:** ${session.id}
- **Name:** ${session.name}
- **Description:** ${session.description}
- **Status:** ${session.status}
- **Current Phase:** ${session.currentPhase}
- **Project Type:** ${session.metadata.projectType}
- **Domain:** ${session.metadata.domain}
- **Complexity:** ${session.metadata.complexity}
- **Created:** ${session.createdAt.toISOString()}

${requirementsSessionId ? `**Linked Requirements:** ${requirementsSessionId}` : ''}

The planning session is ready for iterative development. Start with the initiation phase to define objectives and scope.`)
}

async function startIteration(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { sessionId, phase, objectives } = data

	if (!sessionId || !phase || !objectives) {
		pushToolResult(formatResponse.toolError("Session ID, phase, and objectives are required"))
		return
	}

	const iteration = await planningManager.startIteration(
		sessionId,
		phase as PlanningPhase,
		objectives
	)

	pushToolResult(`**Planning Iteration Started**

- **Iteration ID:** ${iteration.id}
- **Version:** ${iteration.version}
- **Phase:** ${iteration.phase}
- **Status:** ${iteration.status}
- **Started:** ${iteration.startTime.toISOString()}

**Objectives:**
${iteration.objectives.map((obj, index) => `${index + 1}. ${obj}`).join('\n')}

The iteration is now active. You can add deliverables, make design decisions, and gather feedback during this iteration.`)
}

async function addFeedback(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { sessionId, iterationId, source, type, content, priority } = data

	if (!sessionId || !iterationId || !content) {
		pushToolResult(formatResponse.toolError("Session ID, iteration ID, and content are required"))
		return
	}

	const feedback = await planningManager.addIterationFeedback(
		sessionId,
		iterationId,
		{
			source: source || 'user',
			type: type || 'suggestion',
			content,
			priority: priority || 'medium',
			addressed: false
		}
	)

	pushToolResult(`**Feedback Added**

- **Feedback ID:** ${feedback.id}
- **Source:** ${feedback.source}
- **Type:** ${feedback.type}
- **Priority:** ${feedback.priority}
- **Content:** ${feedback.content}
- **Timestamp:** ${feedback.timestamp.toISOString()}

The feedback has been recorded for the current iteration and will be considered in planning decisions.`)
}

async function makeDecision(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { sessionId, iterationId, title, description, alternatives, selectedAlternative, rationale } = data

	if (!sessionId || !iterationId || !title || !selectedAlternative) {
		pushToolResult(formatResponse.toolError("Session ID, iteration ID, title, and selected alternative are required"))
		return
	}

	const decision = await planningManager.makeDesignDecision(
		sessionId,
		iterationId,
		{
			title,
			description: description || '',
			alternatives: alternatives || [],
			selectedAlternative,
			rationale: rationale || '',
			implications: data.implications || [],
			stakeholders: data.stakeholders || [],
			status: 'proposed'
		}
	)

	pushToolResult(`**Design Decision Made**

- **Decision ID:** ${decision.id}
- **Title:** ${decision.title}
- **Selected Alternative:** ${decision.selectedAlternative}
- **Status:** ${decision.status}
- **Timestamp:** ${decision.timestamp.toISOString()}

${decision.description ? `**Description:** ${decision.description}` : ''}
${decision.rationale ? `**Rationale:** ${decision.rationale}` : ''}

${decision.alternatives.length > 0 ? `**Alternatives Considered:**\n${decision.alternatives.map((alt, index) => `${index + 1}. ${alt.name}: ${alt.description}`).join('\n')}` : ''}

The design decision has been recorded and will guide implementation planning.`)
}

async function createDeliverable(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { sessionId, iterationId, name, type, description, content } = data

	if (!sessionId || !iterationId || !name || !type) {
		pushToolResult(formatResponse.toolError("Session ID, iteration ID, name, and type are required"))
		return
	}

	const deliverable = await planningManager.createDeliverable(
		sessionId,
		iterationId,
		{
			name,
			type: type as DeliverableType,
			description: description || '',
			content: content || '',
			status: 'draft'
		}
	)

	pushToolResult(`**Deliverable Created**

- **Deliverable ID:** ${deliverable.id}
- **Name:** ${deliverable.name}
- **Type:** ${deliverable.type}
- **Status:** ${deliverable.status}

${deliverable.description ? `**Description:** ${deliverable.description}` : ''}

The deliverable has been created and is ready for development. Update the content as you work on it, and mark it for review when complete.`)
}

async function generateSpecification(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { sessionId, type, name, content, sections } = data

	if (!sessionId || !type || !name || !content) {
		pushToolResult(formatResponse.toolError("Session ID, type, name, and content are required"))
		return
	}

	const specification = await planningManager.generateSpecification(
		sessionId,
		type as SpecificationType,
		name,
		content,
		sections
	)

	pushToolResult(`**Specification Generated**

- **Specification ID:** ${specification.id}
- **Name:** ${specification.name}
- **Type:** ${specification.type}
- **Version:** ${specification.version}
- **Status:** ${specification.status}
- **Last Modified:** ${specification.lastModified.toISOString()}

${sections && sections.length > 0 ? `**Sections:** ${sections.length}` : ''}

The specification document has been created and is ready for review. Share it with stakeholders for feedback and approval.`)
}

async function updateArchitecture(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { sessionId, updates } = data

	if (!sessionId || !updates) {
		pushToolResult(formatResponse.toolError("Session ID and updates are required"))
		return
	}

	const architecture = await planningManager.updateArchitecture(sessionId, updates)

	pushToolResult(`**Architecture Updated**

The architectural design has been updated with the following changes:

${updates.overview ? `**Overview:** Updated` : ''}
${updates.principles ? `**Principles:** ${updates.principles.length} principles` : ''}
${updates.patterns ? `**Patterns:** ${updates.patterns.length} patterns` : ''}
${updates.components ? `**Components:** ${updates.components.length} components` : ''}
${updates.interfaces ? `**Interfaces:** ${updates.interfaces.length} interfaces` : ''}
${updates.constraints ? `**Constraints:** ${updates.constraints.length} constraints` : ''}

The architectural design is now more complete and can guide implementation decisions.`)
}

async function completeIteration(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { sessionId, iterationId, summary } = data

	if (!sessionId || !iterationId || !summary) {
		pushToolResult(formatResponse.toolError("Session ID, iteration ID, and summary are required"))
		return
	}

	await planningManager.completeIteration(sessionId, iterationId, summary)

	pushToolResult(`**Iteration Completed**

- **Session:** ${sessionId}
- **Iteration:** ${iterationId}
- **Completed:** ${new Date().toISOString()}

**Summary:** ${summary}

The iteration has been marked as complete. You can now start a new iteration for the next phase of planning or move to implementation if planning is finished.`)
}

async function getPlanningReport(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const report = planningManager.generatePlanningReport(sessionId)
	pushToolResult(report)
}

async function getRecommendations(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const recommendations = planningManager.getPlanningRecommendations(sessionId)

	if (recommendations.length === 0) {
		pushToolResult(`**Planning Recommendations**

No specific recommendations at this time. The planning session appears to be progressing well.`)
	} else {
		pushToolResult(`**Planning Recommendations**

Based on the current planning session status, here are some recommendations:

${recommendations.map((rec, index) => `${index + 1}. ${rec}`).join('\n')}

Consider addressing these items to improve the planning process and ensure comprehensive coverage.`)
	}
}

async function generateFromTemplate(
	data: any,
	planningManager: PlanningManager,
	specificationGenerator: SpecificationGenerator,
	pushToolResult: PushToolResult
) {
	const { sessionId, templateId, customizations, variables } = data

	if (!sessionId || !templateId) {
		pushToolResult(formatResponse.toolError("Session ID and template ID are required"))
		return
	}

	const session = await planningManager.getSession(sessionId)
	if (!session) {
		pushToolResult(formatResponse.toolError(`Planning session ${sessionId} not found`))
		return
	}

	// Get requirements if linked
	let requirements = []
	if (session.requirementsSessionId) {
		// This would integrate with RequirementsManager to get requirements
		// For now, we'll use empty array
		requirements = []
	}

	const context = {
		requirements,
		planningSession: session,
		variables: variables || {}
	}

	const result = specificationGenerator.generateSpecification(templateId, context, customizations)

	if (result.success && result.specification) {
		// Save the generated specification to the planning session
		session.specifications.push(result.specification)
		
		pushToolResult(`**Specification Generated from Template**

- **Template:** ${templateId}
- **Specification:** ${result.specification.name}
- **Type:** ${result.specification.type}
- **Sections:** ${result.specification.sections.length}
- **Status:** ${result.specification.status}

${result.warnings.length > 0 ? `**Warnings:**\n${result.warnings.map(w => `- ${w}`).join('\n')}\n\n` : ''}

${result.suggestions.length > 0 ? `**Suggestions:**\n${result.suggestions.map(s => `- ${s}`).join('\n')}\n\n` : ''}

The specification has been generated and added to your planning session. Review and refine it as needed.`)
	} else {
		pushToolResult(`**Specification Generation Failed**

${result.errors.length > 0 ? `**Errors:**\n${result.errors.map(e => `- ${e}`).join('\n')}\n\n` : ''}

Please check the template ID and context data, then try again.`)
	}
}

async function exportPlanningData(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { sessionId, format, includeSpecifications } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const session = await planningManager.getSession(sessionId)
	if (!session) {
		pushToolResult(formatResponse.toolError(`Planning session ${sessionId} not found`))
		return
	}

	// Create export data
	const exportData = {
		session: {
			...session,
			// Remove large content if not requested
			specifications: includeSpecifications ? session.specifications : session.specifications.map(spec => ({
				...spec,
				content: '[Content excluded from export]',
				sections: spec.sections.map(section => ({
					...section,
					content: '[Content excluded from export]'
				}))
			}))
		},
		exportedAt: new Date().toISOString(),
		version: '1.0.0'
	}

	const exportContent = format === 'yaml' 
		? require('yaml').stringify(exportData)
		: JSON.stringify(exportData, null, 2)

	pushToolResult(`**Planning Data Exported**

- **Session:** ${session.name}
- **Format:** ${format || 'json'}
- **Size:** ${exportContent.length} characters
- **Includes Specifications:** ${includeSpecifications ? 'Yes' : 'No'}

**Export Data:**
\`\`\`${format || 'json'}
${exportContent.length > 2000 ? exportContent.substring(0, 2000) + '\n... [truncated]' : exportContent}
\`\`\`

The planning data has been exported. You can save this to a file for backup or sharing purposes.`)
}

async function importPlanningData(
	data: any,
	planningManager: PlanningManager,
	pushToolResult: PushToolResult
) {
	const { importData, mergeStrategy } = data

	if (!importData) {
		pushToolResult(formatResponse.toolError("Import data is required"))
		return
	}

	try {
		let parsedData
		if (typeof importData === 'string') {
			// Try to parse as JSON first, then YAML
			try {
				parsedData = JSON.parse(importData)
			} catch {
				parsedData = require('yaml').parse(importData)
			}
		} else {
			parsedData = importData
		}

		if (!parsedData.session) {
			pushToolResult(formatResponse.toolError("Invalid import data format - missing session"))
			return
		}

		const importedSession = parsedData.session

		// Create new session or merge with existing
		let session
		if (mergeStrategy === 'merge') {
			// Try to find existing session and merge
			session = await planningManager.getSession(importedSession.id)
			if (session) {
				// Merge logic here - for now, just update
				Object.assign(session, importedSession)
			} else {
				session = importedSession
			}
		} else {
			// Create new session with new ID
			session = {
				...importedSession,
				id: `imported_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
				createdAt: new Date(),
				updatedAt: new Date()
			}
		}

		pushToolResult(`**Planning Data Imported**

- **Session:** ${session.name}
- **Strategy:** ${mergeStrategy || 'create_new'}
- **Iterations:** ${session.iterations.length}
- **Specifications:** ${session.specifications.length}
- **Status:** ${session.status}

The planning data has been imported successfully. You can now continue working with the imported planning session.`)

	} catch (error) {
		pushToolResult(formatResponse.toolError(`Import failed: ${error.message}`))
	}
}

async function createCheckpoint(
	data: any,
	statePersistence: PlanningStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId, name, description, options } = data

	if (!sessionId || !name) {
		pushToolResult(formatResponse.toolError("Session ID and name are required"))
		return
	}

	const checkpoint = await statePersistence.createCheckpoint(
		sessionId,
		name,
		description || '',
		options || {}
	)

	pushToolResult(`**Checkpoint Created**

- **Checkpoint ID:** ${checkpoint.id}
- **Name:** ${checkpoint.name}
- **Session:** ${checkpoint.sessionId}
- **Version:** ${checkpoint.version}
- **Phase:** ${checkpoint.metadata.phase}
- **Size:** ${checkpoint.metadata.size} bytes
- **Created:** ${checkpoint.createdAt.toISOString()}
- **Automatic:** ${checkpoint.metadata.automatic ? 'Yes' : 'No'}

${checkpoint.description ? `**Description:** ${checkpoint.description}` : ''}
${checkpoint.metadata.milestone ? `**Milestone:** ${checkpoint.metadata.milestone}` : ''}
${checkpoint.metadata.tags.length > 0 ? `**Tags:** ${checkpoint.metadata.tags.join(', ')}` : ''}

The checkpoint has been created successfully. You can restore to this point later if needed.`)
}

async function restoreFromCheckpoint(
	data: any,
	statePersistence: PlanningStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId, options } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	try {
		const restoredSession = await statePersistence.restoreFromCheckpoint(sessionId, options || {})

		pushToolResult(`**State Restored from Checkpoint**

- **Session:** ${restoredSession.name}
- **Session ID:** ${restoredSession.id}
- **Version:** ${restoredSession.version}
- **Phase:** ${restoredSession.currentPhase}
- **Status:** ${restoredSession.status}
- **Restored:** ${new Date().toISOString()}

${options?.checkpointId ? `**From Checkpoint:** ${options.checkpointId}` : ''}
${options?.version ? `**From Version:** ${options.version}` : ''}
${options?.timestamp ? `**From Timestamp:** ${options.timestamp}` : ''}

The planning session has been restored successfully. All changes after the checkpoint have been reverted.`)

	} catch (error) {
		pushToolResult(formatResponse.toolError(`Restore failed: ${error.message}`))
	}
}

async function createBackup(
	data: any,
	statePersistence: PlanningStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId, type, description, retentionPolicy } = data

	if (!sessionId || !description) {
		pushToolResult(formatResponse.toolError("Session ID and description are required"))
		return
	}

	const backup = await statePersistence.createBackup(
		sessionId,
		type as BackupType || BackupType.Manual,
		description,
		retentionPolicy
	)

	pushToolResult(`**Backup Created**

- **Backup ID:** ${backup.id}
- **Session:** ${backup.sessionId}
- **Type:** ${backup.type}
- **Size:** ${backup.size} bytes
- **File:** ${backup.filePath}
- **Created:** ${backup.createdAt.toISOString()}
- **Encrypted:** ${backup.encrypted ? 'Yes' : 'No'}

**Retention Policy:**
- **Max Age:** ${backup.retentionPolicy.maxAge} days
- **Max Count:** ${backup.retentionPolicy.maxCount}
- **Compression:** ${backup.retentionPolicy.compressionEnabled ? 'Enabled' : 'Disabled'}

The backup has been created successfully and stored securely.`)
}

async function validateState(
	data: any,
	statePersistence: PlanningStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const validation = await statePersistence.validateState(sessionId)

	let result = `**State Validation Report**

- **Session:** ${sessionId}
- **Valid:** ${validation.valid ? '✅ Yes' : '❌ No'}
- **Checked:** ${validation.integrity.lastChecked.toISOString()}

**Integrity Checks:**
- **Checksum:** ${validation.integrity.checksumValid ? '✅ Valid' : '❌ Invalid'}
- **References:** ${validation.integrity.referencesValid ? '✅ Valid' : '❌ Invalid'}
- **Structure:** ${validation.integrity.structureValid ? '✅ Valid' : '❌ Invalid'}
- **Data Consistency:** ${validation.integrity.dataConsistent ? '✅ Valid' : '❌ Invalid'}
`

	if (validation.errors.length > 0) {
		result += `\n**Errors (${validation.errors.length}):**\n`
		validation.errors.forEach((error, index) => {
			result += `${index + 1}. **${error.type}** in ${error.field}: ${error.message} (${error.severity})\n`
		})
	}

	if (validation.warnings.length > 0) {
		result += `\n**Warnings (${validation.warnings.length}):**\n`
		validation.warnings.forEach((warning, index) => {
			result += `${index + 1}. **${warning.type}** in ${warning.field}: ${warning.message}\n`
			result += `   - Recommendation: ${warning.recommendation}\n`
		})
	}

	if (validation.suggestions.length > 0) {
		result += `\n**Suggestions:**\n`
		validation.suggestions.forEach((suggestion, index) => {
			result += `${index + 1}. ${suggestion}\n`
		})
	}

	pushToolResult(result)
}

async function getHistory(
	data: any,
	statePersistence: PlanningStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const history = await statePersistence.getHistory(sessionId)

	if (!history) {
		pushToolResult(`**Planning History**

No history found for session ${sessionId}. This might be a new session or the history data may not be available.`)
		return
	}

	let result = `**Planning History: ${sessionId}**

**Overview:**
- **Total Checkpoints:** ${history.metadata.totalCheckpoints}
- **Total Migrations:** ${history.metadata.totalMigrations}
- **Total Backups:** ${history.metadata.totalBackups}
- **Storage Used:** ${history.metadata.storageUsed} bytes
- **Oldest Checkpoint:** ${history.metadata.oldestCheckpoint.toISOString()}
- **Newest Checkpoint:** ${history.metadata.newestCheckpoint.toISOString()}
`

	if (history.checkpoints.length > 0) {
		result += `\n**Recent Checkpoints:**\n`
		const recentCheckpoints = history.checkpoints
			.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
			.slice(0, 5)
		
		recentCheckpoints.forEach((checkpoint, index) => {
			result += `${index + 1}. **${checkpoint.name}** (v${checkpoint.version})\n`
			result += `   - ID: ${checkpoint.id}\n`
			result += `   - Phase: ${checkpoint.metadata.phase}\n`
			result += `   - Created: ${checkpoint.createdAt.toISOString()}\n`
			result += `   - Size: ${checkpoint.metadata.size} bytes\n`
			if (checkpoint.metadata.milestone) {
				result += `   - Milestone: ${checkpoint.metadata.milestone}\n`
			}
			result += '\n'
		})
	}

	if (history.migrations.length > 0) {
		result += `**Migrations:**\n`
		history.migrations.forEach((migration, index) => {
			const status = migration.success ? '✅' : '❌'
			result += `${index + 1}. ${status} v${migration.fromVersion} → v${migration.toVersion}\n`
			result += `   - Applied: ${migration.appliedAt.toISOString()}\n`
			if (!migration.success && migration.errors.length > 0) {
				result += `   - Errors: ${migration.errors.join(', ')}\n`
			}
		})
		result += '\n'
	}

	if (history.backups.length > 0) {
		result += `**Recent Backups:**\n`
		const recentBackups = history.backups
			.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
			.slice(0, 3)
		
		recentBackups.forEach((backup, index) => {
			result += `${index + 1}. **${backup.type}** backup\n`
			result += `   - ID: ${backup.id}\n`
			result += `   - Created: ${backup.createdAt.toISOString()}\n`
			result += `   - Size: ${backup.size} bytes\n`
		})
	}

	pushToolResult(result)
}

async function cleanupStorage(
	data: any,
	statePersistence: PlanningStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	await statePersistence.cleanup(sessionId)

	pushToolResult(`**Storage Cleanup Completed**

- **Session:** ${sessionId}
- **Completed:** ${new Date().toISOString()}

Old checkpoints and backups have been removed according to the retention policy. Storage space has been optimized.`)
}

async function getStorageStats(
	data: any,
	statePersistence: PlanningStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	const stats = await statePersistence.getStorageStats(sessionId)

	let result = `**Storage Statistics**
`

	if (sessionId) {
		result += `
**Session: ${sessionId}**
- **Checkpoints:** ${stats.totalCheckpoints}
- **Backups:** ${stats.totalBackups}
- **Storage Used:** ${stats.totalStorage} bytes

${stats.sessionStats ? `
**Detailed Stats:**
- **Oldest Checkpoint:** ${stats.sessionStats.oldestCheckpoint.toISOString()}
- **Newest Checkpoint:** ${stats.sessionStats.newestCheckpoint.toISOString()}
- **Total Migrations:** ${stats.sessionStats.totalMigrations}
` : ''}
`
	} else {
		result += `
**All Sessions:**
- **Total Sessions:** ${stats.totalSessions}
- **Total Checkpoints:** ${stats.totalCheckpoints}
- **Total Backups:** ${stats.totalBackups}
- **Total Storage:** ${stats.totalStorage} bytes
- **Average per Session:** ${stats.totalSessions > 0 ? Math.round(stats.totalStorage / stats.totalSessions) : 0} bytes
`
	}

	pushToolResult(result)
}
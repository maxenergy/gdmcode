import { ToolUse, AskApproval, HandleError, PushToolResult, RemoveClosingTag } from "../../shared/tools"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { SystematicDebuggingWorkflow, Priority, Severity, ProblemCategory, ExperimentType } from "../debug/SystematicDebuggingWorkflow"
import { DebuggingStatePersistence, KnowledgeCategory } from "../debug/DebuggingStatePersistence"
import { CrossModeProblemResolution, CollaborationType } from "../debug/CrossModeProblemResolution"
import { getWorkspacePath } from "../../utils/path"
import { CommonModes } from "../../shared/types"

// Create Mode constants for easier usage
const Mode = CommonModes

export async function debuggingTool(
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
				tool: "debugging",
				action: removeClosingTag("action", action),
				data: removeClosingTag("data", JSON.stringify(data)),
			})

			await cline.ask("tool", partialMessage, block.partial).catch(() => {})
			return
		}

		if (!action) {
			cline.consecutiveMistakeCount++
			cline.recordToolError("debugging")
			pushToolResult(await cline.sayAndCreateMissingParamError("debugging", "action"))
			return
		}

		cline.consecutiveMistakeCount = 0

		const workspacePath = getWorkspacePath()
		const debuggingWorkflow = SystematicDebuggingWorkflow.getInstance(workspacePath)
		const debuggingPersistence = DebuggingStatePersistence.getInstance(workspacePath)
		const crossModeResolution = CrossModeProblemResolution.getInstance(workspacePath, cline.context)

		switch (action) {
			case "create_session":
				await createDebuggingSession(data, debuggingWorkflow, pushToolResult)
				break
			case "add_hypothesis":
				await addHypothesis(data, debuggingWorkflow, pushToolResult)
				break
			case "create_experiment":
				await createExperiment(data, debuggingWorkflow, pushToolResult)
				break
			case "execute_experiment_step":
				await executeExperimentStep(data, debuggingWorkflow, pushToolResult)
				break
			case "add_experiment_result":
				await addExperimentResult(data, debuggingWorkflow, pushToolResult)
				break
			case "complete_experiment":
				await completeExperiment(data, debuggingWorkflow, pushToolResult)
				break
			case "add_finding":
				await addFinding(data, debuggingWorkflow, pushToolResult)
				break
			case "identify_root_cause":
				await identifyRootCause(data, debuggingWorkflow, pushToolResult)
				break
			case "create_resolution":
				await createResolution(data, debuggingWorkflow, pushToolResult)
				break
			case "update_resolution_step":
				await updateResolutionStep(data, debuggingWorkflow, pushToolResult)
				break
			case "complete_session":
				await completeSession(data, debuggingWorkflow, pushToolResult)
				break
			case "generate_report":
				await generateReport(data, debuggingWorkflow, pushToolResult)
				break
			case "get_recommendations":
				await getRecommendations(data, debuggingWorkflow, pushToolResult)
				break
			case "create_snapshot":
				await createSnapshot(data, debuggingPersistence, pushToolResult)
				break
			case "restore_from_snapshot":
				await restoreFromSnapshot(data, debuggingPersistence, pushToolResult)
				break
			case "add_knowledge":
				await addKnowledge(data, debuggingPersistence, pushToolResult)
				break
			case "search_knowledge":
				await searchKnowledge(data, debuggingPersistence, pushToolResult)
				break
			case "identify_pattern":
				await identifyPattern(data, debuggingPersistence, pushToolResult)
				break
			case "generate_insights":
				await generateInsights(data, debuggingPersistence, pushToolResult)
				break
			case "validate_state":
				await validateState(data, debuggingPersistence, pushToolResult)
				break
			case "get_debugging_stats":
				await getDebuggingStats(data, debuggingPersistence, pushToolResult)
				break
			case "report_cross_mode_problem":
				await reportCrossModeProblems(data, crossModeResolution, pushToolResult)
				break
			case "escalate_problem":
				await escalateProblem(data, crossModeResolution, pushToolResult)
				break
			case "request_collaboration":
				await requestCollaboration(data, crossModeResolution, pushToolResult)
				break
			case "delegate_problem":
				await delegateProblem(data, crossModeResolution, pushToolResult)
				break
			case "create_resolution_plan":
				await createResolutionPlan(data, crossModeResolution, pushToolResult)
				break
			case "execute_resolution_step":
				await executeResolutionStep(data, crossModeResolution, pushToolResult)
				break
			case "complete_resolution_step":
				await completeResolutionStep(data, crossModeResolution, pushToolResult)
				break
			case "verify_resolution":
				await verifyResolution(data, crossModeResolution, pushToolResult)
				break
			case "generate_resolution_report":
				await generateResolutionReport(data, crossModeResolution, pushToolResult)
				break
			default:
				pushToolResult(formatResponse.toolError(`Invalid action: ${action}`))
		}

	} catch (error) {
		await handleError("managing debugging", error)
		return
	}
}

async function createDebuggingSession(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { name, description, problemStatement, options } = data

	if (!name || !description || !problemStatement) {
		pushToolResult(formatResponse.toolError("Name, description, and problem statement are required"))
		return
	}

	const session = await debuggingWorkflow.createDebuggingSession(
		name,
		description,
		problemStatement,
		options || {}
	)

	pushToolResult(`**Debugging Session Created**

- **Session ID:** ${session.id}
- **Name:** ${session.name}
- **Description:** ${session.description}
- **Status:** ${session.status}
- **Priority:** ${session.priority}
- **Severity:** ${session.severity}
- **Category:** ${session.category}
- **Created:** ${session.createdAt.toISOString()}

**Problem Statement:**
${session.problemStatement}

**Environment:**
- **Platform:** ${session.environment.platform}
- **Version:** ${session.environment.version}

The debugging session is ready. You can now add hypotheses and create experiments to investigate the problem.`)
}

async function addHypothesis(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId, statement, confidence, reasoning, priority } = data

	if (!sessionId || !statement) {
		pushToolResult(formatResponse.toolError("Session ID and statement are required"))
		return
	}

	const hypothesis = await debuggingWorkflow.addHypothesis(
		sessionId,
		statement,
		confidence || 50,
		reasoning || '',
		priority || Priority.Medium
	)

	pushToolResult(`**Hypothesis Added**

- **Hypothesis ID:** ${hypothesis.id}
- **Statement:** ${hypothesis.statement}
- **Confidence:** ${hypothesis.confidence}%
- **Priority:** ${hypothesis.priority}
- **Status:** ${hypothesis.status}
- **Created:** ${hypothesis.createdAt.toISOString()}

${hypothesis.reasoning ? `**Reasoning:** ${hypothesis.reasoning}` : ''}

The hypothesis has been added to your investigation. You can now create experiments to test it.`)
}

async function createExperiment(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId, name, description, hypothesisId, type, methodology, setup } = data

	if (!sessionId || !name || !description || !hypothesisId || !type) {
		pushToolResult(formatResponse.toolError("Session ID, name, description, hypothesis ID, and type are required"))
		return
	}

	const experiment = await debuggingWorkflow.createExperiment(
		sessionId,
		name,
		description,
		hypothesisId,
		type as ExperimentType,
		methodology || 'Standard experimental approach',
		setup || {}
	)

	pushToolResult(`**Experiment Created**

- **Experiment ID:** ${experiment.id}
- **Name:** ${experiment.name}
- **Description:** ${experiment.description}
- **Type:** ${experiment.type}
- **Status:** ${experiment.status}
- **Hypothesis:** ${experiment.hypothesis}
- **Created:** ${experiment.createdAt.toISOString()}

**Methodology:** ${experiment.methodology}

The experiment has been created and is ready for execution. Use execute_experiment_step to run the experiment.`)
}

async function executeExperimentStep(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId, experimentId, step, command, observation } = data

	if (!sessionId || !experimentId || !step) {
		pushToolResult(formatResponse.toolError("Session ID, experiment ID, and step are required"))
		return
	}

	await debuggingWorkflow.executeExperimentStep(
		sessionId,
		experimentId,
		step,
		command,
		observation
	)

	pushToolResult(`**Experiment Step Executed**

- **Session:** ${sessionId}
- **Experiment:** ${experimentId}
- **Step:** ${step}
${command ? `- **Command:** ${command}` : ''}
${observation ? `- **Observation:** ${observation}` : ''}

The experiment step has been executed and recorded. Continue with additional steps or add results.`)
}

async function addExperimentResult(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId, experimentId, result } = data

	if (!sessionId || !experimentId || !result) {
		pushToolResult(formatResponse.toolError("Session ID, experiment ID, and result are required"))
		return
	}

	const experimentResult = await debuggingWorkflow.addExperimentResult(
		sessionId,
		experimentId,
		result
	)

	pushToolResult(`**Experiment Result Added**

- **Result ID:** ${experimentResult.id}
- **Type:** ${experimentResult.type}
- **Significance:** ${experimentResult.significance}
- **Timestamp:** ${experimentResult.timestamp.toISOString()}

The result has been added to the experiment. You can add more results or complete the experiment.`)
}

async function completeExperiment(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId, experimentId, conclusion, hypothesisValidated } = data

	if (!sessionId || !experimentId || !conclusion) {
		pushToolResult(formatResponse.toolError("Session ID, experiment ID, and conclusion are required"))
		return
	}

	await debuggingWorkflow.completeExperiment(
		sessionId,
		experimentId,
		conclusion,
		hypothesisValidated || false
	)

	pushToolResult(`**Experiment Completed**

- **Session:** ${sessionId}
- **Experiment:** ${experimentId}
- **Conclusion:** ${conclusion}
- **Hypothesis Validated:** ${hypothesisValidated ? 'Yes' : 'No'}

The experiment has been completed. The related hypothesis status has been updated based on the results.`)
}

async function addFinding(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId, finding } = data

	if (!sessionId || !finding) {
		pushToolResult(formatResponse.toolError("Session ID and finding are required"))
		return
	}

	const newFinding = await debuggingWorkflow.addFinding(sessionId, finding)

	pushToolResult(`**Finding Added**

- **Finding ID:** ${newFinding.id}
- **Title:** ${newFinding.title}
- **Type:** ${newFinding.type}
- **Severity:** ${newFinding.severity}
- **Confidence:** ${newFinding.confidence}%
- **Created:** ${newFinding.createdAt.toISOString()}

**Description:** ${newFinding.description}

${newFinding.implications.length > 0 ? `**Implications:**\n${newFinding.implications.map(i => `- ${i}`).join('\n')}` : ''}

${newFinding.recommendations.length > 0 ? `**Recommendations:**\n${newFinding.recommendations.map(r => `- ${r}`).join('\n')}` : ''}

The finding has been added to your investigation.`)
}

async function identifyRootCause(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId, rootCause } = data

	if (!sessionId || !rootCause) {
		pushToolResult(formatResponse.toolError("Session ID and root cause are required"))
		return
	}

	const newRootCause = await debuggingWorkflow.identifyRootCause(sessionId, rootCause)

	pushToolResult(`**Root Cause Identified**

- **Root Cause ID:** ${newRootCause.id}
- **Category:** ${newRootCause.category}
- **Confidence:** ${newRootCause.confidence}%

**Description:** ${newRootCause.description}

**Impact:**
- **Scope:** ${newRootCause.impact.scope}
- **Severity:** ${newRootCause.impact.severity}
- **Business Impact:** ${newRootCause.impact.businessImpact}
- **Technical Impact:** ${newRootCause.impact.technicalImpact}

${newRootCause.contributingFactors.length > 0 ? `**Contributing Factors:**\n${newRootCause.contributingFactors.map(f => `- ${f}`).join('\n')}` : ''}

${newRootCause.preventionMeasures.length > 0 ? `**Prevention Measures:**\n${newRootCause.preventionMeasures.map(m => `- ${m}`).join('\n')}` : ''}

The root cause has been identified. You can now create a resolution plan.`)
}

async function createResolution(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId, resolution } = data

	if (!sessionId || !resolution) {
		pushToolResult(formatResponse.toolError("Session ID and resolution are required"))
		return
	}

	const newResolution = await debuggingWorkflow.createResolution(sessionId, resolution)

	pushToolResult(`**Resolution Created**

- **Resolution ID:** ${newResolution.id}
- **Type:** ${newResolution.type}
- **Status:** ${newResolution.status}

**Description:** ${newResolution.description}

**Steps:** ${newResolution.steps.length}
${newResolution.steps.map((step, index) => `${index + 1}. ${step.description} (${step.type}, ${step.estimatedEffort}h)`).join('\n')}

**Verification Plan:**
- **Criteria:** ${newResolution.verification.criteria.length}
- **Tests:** ${newResolution.verification.tests.length}
- **Metrics:** ${newResolution.verification.metrics.join(', ')}

The resolution plan has been created. You can now execute the resolution steps.`)
}

async function updateResolutionStep(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId, stepId, status, actualEffort } = data

	if (!sessionId || !stepId || !status) {
		pushToolResult(formatResponse.toolError("Session ID, step ID, and status are required"))
		return
	}

	await debuggingWorkflow.updateResolutionStep(sessionId, stepId, status, actualEffort)

	pushToolResult(`**Resolution Step Updated**

- **Session:** ${sessionId}
- **Step:** ${stepId}
- **Status:** ${status}
${actualEffort ? `- **Actual Effort:** ${actualEffort}h` : ''}

The resolution step status has been updated.`)
}

async function completeSession(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId, effectiveness, summary } = data

	if (!sessionId || !effectiveness || !summary) {
		pushToolResult(formatResponse.toolError("Session ID, effectiveness, and summary are required"))
		return
	}

	await debuggingWorkflow.completeSession(sessionId, effectiveness, summary)

	pushToolResult(`**Debugging Session Completed**

- **Session:** ${sessionId}
- **Effectiveness:** ${effectiveness}%
- **Completed:** ${new Date().toISOString()}

**Summary:** ${summary}

The debugging session has been completed successfully. The resolution has been verified and the session is now closed.`)
}

async function generateReport(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const report = debuggingWorkflow.generateDebuggingReport(sessionId)
	pushToolResult(report)
}

async function getRecommendations(
	data: any,
	debuggingWorkflow: SystematicDebuggingWorkflow,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const recommendations = debuggingWorkflow.getDebuggingRecommendations(sessionId)

	if (recommendations.length === 0) {
		pushToolResult(`**Debugging Recommendations**

No specific recommendations at this time. The debugging session appears to be progressing well.`)
	} else {
		pushToolResult(`**Debugging Recommendations**

Based on the current debugging session status, here are some recommendations:

${recommendations.map((rec, index) => `${index + 1}. ${rec}`).join('\n')}

Consider addressing these items to improve the debugging process and ensure comprehensive investigation.`)
	}
}

async function createSnapshot(
	data: any,
	debuggingPersistence: DebuggingStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId, name, description, options } = data

	if (!sessionId || !name) {
		pushToolResult(formatResponse.toolError("Session ID and name are required"))
		return
	}

	const snapshot = await debuggingPersistence.createSnapshot(
		sessionId,
		name,
		description || '',
		options || {}
	)

	pushToolResult(`**Debugging Snapshot Created**

- **Snapshot ID:** ${snapshot.id}
- **Name:** ${snapshot.name}
- **Session:** ${snapshot.sessionId}
- **Phase:** ${snapshot.metadata.phase}
- **Size:** ${snapshot.metadata.size} bytes
- **Created:** ${snapshot.createdAt.toISOString()}
- **Automatic:** ${snapshot.metadata.automatic ? 'Yes' : 'No'}

${snapshot.description ? `**Description:** ${snapshot.description}` : ''}
${snapshot.metadata.milestone ? `**Milestone:** ${snapshot.metadata.milestone}` : ''}
${snapshot.metadata.tags.length > 0 ? `**Tags:** ${snapshot.metadata.tags.join(', ')}` : ''}

The snapshot has been created successfully. You can restore to this point later if needed.`)
}

async function restoreFromSnapshot(
	data: any,
	debuggingPersistence: DebuggingStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId, options } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	try {
		const restoredSession = await debuggingPersistence.restoreFromSnapshot(sessionId, options || {})

		pushToolResult(`**Debugging State Restored**

- **Session:** ${restoredSession.name}
- **Session ID:** ${restoredSession.id}
- **Status:** ${restoredSession.status}
- **Phase:** ${restoredSession.investigation.currentPhase}
- **Restored:** ${new Date().toISOString()}

${options?.snapshotId ? `**From Snapshot:** ${options.snapshotId}` : ''}
${options?.timestamp ? `**From Timestamp:** ${options.timestamp}` : ''}

The debugging session has been restored successfully. All changes after the snapshot have been reverted.`)

	} catch (error) {
		pushToolResult(formatResponse.toolError(`Restore failed: ${error.message}`))
	}
}

async function addKnowledge(
	data: any,
	debuggingPersistence: DebuggingStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId, entry } = data

	if (!sessionId || !entry) {
		pushToolResult(formatResponse.toolError("Session ID and knowledge entry are required"))
		return
	}

	const knowledgeEntry = await debuggingPersistence.addKnowledgeEntry(sessionId, entry)

	pushToolResult(`**Knowledge Entry Added**

- **Knowledge ID:** ${knowledgeEntry.id}
- **Title:** ${knowledgeEntry.title}
- **Category:** ${knowledgeEntry.category}
- **Effectiveness:** ${knowledgeEntry.effectiveness}%
- **Created:** ${knowledgeEntry.createdAt.toISOString()}

**Description:** ${knowledgeEntry.description}

**Problem Pattern:** ${knowledgeEntry.problemPattern}

**Solution:** ${knowledgeEntry.solution}

${knowledgeEntry.tags.length > 0 ? `**Tags:** ${knowledgeEntry.tags.join(', ')}` : ''}

The knowledge entry has been added to the debugging knowledge base.`)
}

async function searchKnowledge(
	data: any,
	debuggingPersistence: DebuggingStatePersistence,
	pushToolResult: PushToolResult
) {
	const { query } = data

	if (!query) {
		pushToolResult(formatResponse.toolError("Search query is required"))
		return
	}

	const searchResult = await debuggingPersistence.searchKnowledge(query)

	let result = `**Knowledge Search Results**

**Search Time:** ${searchResult.searchTime}ms
**Total Results:** ${searchResult.totalResults}

## Knowledge Entries (${searchResult.entries.length})
`

	searchResult.entries.forEach((entry, index) => {
		result += `${index + 1}. **${entry.title}** (${entry.category})
   - Effectiveness: ${entry.effectiveness}%
   - Problem: ${entry.problemPattern}
   - Solution: ${entry.solution.substring(0, 100)}${entry.solution.length > 100 ? '...' : ''}
   - Usage: ${entry.usageCount} times

`
	})

	if (searchResult.patterns.length > 0) {
		result += `## Debugging Patterns (${searchResult.patterns.length})
`
		searchResult.patterns.forEach((pattern, index) => {
			result += `${index + 1}. **${pattern.name}**
   - Effectiveness: ${pattern.effectiveness}%
   - Frequency: ${pattern.metadata.frequency}
   - Last Seen: ${pattern.metadata.lastSeen.toISOString()}

`
		})
	}

	if (searchResult.suggestions.length > 0) {
		result += `## Suggestions
${searchResult.suggestions.map(s => `- ${s}`).join('\n')}
`
	}

	pushToolResult(result)
}

async function identifyPattern(
	data: any,
	debuggingPersistence: DebuggingStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const pattern = await debuggingPersistence.identifyPattern(sessionId)

	if (pattern) {
		pushToolResult(`**Debugging Pattern Identified**

- **Pattern ID:** ${pattern.id}
- **Name:** ${pattern.name}
- **Confidence:** ${pattern.confidence}%
- **Effectiveness:** ${pattern.effectiveness}%
- **Frequency:** ${pattern.metadata.frequency}

**Description:** ${pattern.description}

**Problem Signature:**
- **Symptoms:** ${pattern.problemSignature.symptoms.join(', ')}
- **Environment:** ${pattern.problemSignature.environment.join(', ')}
- **Context:** ${pattern.problemSignature.contextualFactors.join(', ')}

**Solution Template:**
- **Steps:** ${pattern.solutionTemplate.steps.length}
- **Tools:** ${pattern.solutionTemplate.tools.join(', ')}
- **Estimated Time:** ${pattern.solutionTemplate.estimatedTime}h

A debugging pattern has been identified and can be used for similar problems in the future.`)
	} else {
		pushToolResult(`**No Pattern Identified**

No debugging pattern was identified for this session. This could be because:
- The session is not yet resolved
- The problem is unique and doesn't match existing patterns
- More data is needed to establish a pattern

Continue with the debugging process to potentially identify patterns later.`)
	}
}

async function generateInsights(
	data: any,
	debuggingPersistence: DebuggingStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	const insights = await debuggingPersistence.generateLearningInsights(sessionId)

	if (insights.length === 0) {
		pushToolResult(`**Learning Insights**

No specific insights available at this time. Continue debugging to generate more data for analysis.`)
	} else {
		let result = `**Learning Insights**

Generated ${insights.length} insight(s):

`
		insights.forEach((insight, index) => {
			result += `${index + 1}. **${insight.title}** (${insight.type})
   - Confidence: ${insight.confidence}%
   - Actionable: ${insight.actionable ? 'Yes' : 'No'}
   - Description: ${insight.description}
   
`
			if (insight.recommendations.length > 0) {
				result += `   **Recommendations:**
${insight.recommendations.map(r => `   - ${r}`).join('\n')}

`
			}
		})

		pushToolResult(result)
	}
}

async function validateState(
	data: any,
	debuggingPersistence: DebuggingStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const validation = await debuggingPersistence.validateState(sessionId)

	let result = `**Debugging State Validation**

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

async function getDebuggingStats(
	data: any,
	debuggingPersistence: DebuggingStatePersistence,
	pushToolResult: PushToolResult
) {
	const { sessionId } = data

	const stats = await debuggingPersistence.getDebuggingStats(sessionId)

	let result = `**Debugging Statistics**
`

	if (sessionId) {
		result += `
**Session: ${sessionId}**
- **Snapshots:** ${stats.totalSnapshots}
- **Knowledge Entries:** ${stats.totalKnowledge}
- **Patterns:** ${stats.totalPatterns}
- **Average Resolution Time:** ${stats.averageResolutionTime}h
- **Success Rate:** ${stats.successRate}%
`
	} else {
		result += `
**All Sessions:**
- **Total Sessions:** ${stats.totalSessions}
- **Total Snapshots:** ${stats.totalSnapshots}
- **Total Knowledge:** ${stats.totalKnowledge}
- **Total Patterns:** ${stats.totalPatterns}
- **Average Resolution Time:** ${stats.averageResolutionTime}h
- **Success Rate:** ${stats.successRate}%
`
	}

	if (stats.topCategories.length > 0) {
		result += `\n**Top Categories:**\n`
		stats.topCategories.forEach((category, index) => {
			result += `${index + 1}. ${category.category}: ${category.count}\n`
		})
	}

	pushToolResult(result)
}

async function reportCrossModeProblems(
	data: any,
	crossModeResolution: CrossModeProblemResolution,
	pushToolResult: PushToolResult
) {
	const { title, description, category, severity, priority, originMode, affectedModes, metadata } = data

	if (!title || !description || !category || !originMode || !affectedModes) {
		pushToolResult(formatResponse.toolError("Title, description, category, origin mode, and affected modes are required"))
		return
	}

	const problem = await crossModeResolution.reportProblem(
		title,
		description,
		category,
		severity || Severity.Major,
		priority || Priority.Medium,
		originMode as Mode,
		affectedModes as Mode[],
		metadata || {}
	)

	pushToolResult(`**Cross-Mode Problem Reported**

- **Problem ID:** ${problem.id}
- **Title:** ${problem.title}
- **Category:** ${problem.category}
- **Severity:** ${problem.severity}
- **Priority:** ${problem.priority}
- **Status:** ${problem.status}
- **Origin Mode:** ${problem.originMode}
- **Affected Modes:** ${problem.affectedModes.join(', ')}
- **Escalation Level:** ${problem.escalationLevel}
- **Reported:** ${problem.createdAt.toISOString()}

**Description:** ${problem.description}

**Collaboration:**
- **Lead Mode:** ${problem.collaboration.leadMode}
- **Participating Modes:** ${problem.collaboration.participatingModes.join(', ')}

The cross-mode problem has been reported and affected modes have been notified.`)
}

async function escalateProblem(
	data: any,
	crossModeResolution: CrossModeProblemResolution,
	pushToolResult: PushToolResult
) {
	const { problemId, toMode, reason, urgency } = data

	if (!problemId || !toMode || !reason) {
		pushToolResult(formatResponse.toolError("Problem ID, target mode, and reason are required"))
		return
	}

	const escalation = await crossModeResolution.escalateProblem(
		problemId,
		toMode as Mode,
		reason,
		urgency || Priority.High
	)

	pushToolResult(`**Problem Escalated**

- **Escalation ID:** ${escalation.id}
- **Problem:** ${escalation.problemId}
- **From Mode:** ${escalation.fromMode}
- **To Mode:** ${escalation.toMode}
- **Urgency:** ${escalation.urgency}
- **Timeline:** ${escalation.timeline}
- **Created:** ${escalation.createdAt.toISOString()}

**Reason:** ${escalation.reason}

**Requested Actions:**
${escalation.requestedActions.map(action => `- ${action}`).join('\n')}

The problem has been escalated to ${escalation.toMode} for immediate attention.`)
}

async function requestCollaboration(
	data: any,
	crossModeResolution: CrossModeProblemResolution,
	pushToolResult: PushToolResult
) {
	const { problemId, targetModes, collaborationType, purpose, expectedDuration, requiredCapabilities } = data

	if (!problemId || !targetModes || !collaborationType || !purpose) {
		pushToolResult(formatResponse.toolError("Problem ID, target modes, collaboration type, and purpose are required"))
		return
	}

	const collaboration = await crossModeResolution.requestCollaboration(
		problemId,
		targetModes as Mode[],
		collaborationType as CollaborationType,
		purpose,
		expectedDuration || 240,
		requiredCapabilities || []
	)

	pushToolResult(`**Collaboration Requested**

- **Collaboration ID:** ${collaboration.id}
- **Problem:** ${collaboration.problemId}
- **Requesting Mode:** ${collaboration.requestingMode}
- **Target Modes:** ${collaboration.targetModes.join(', ')}
- **Type:** ${collaboration.collaborationType}
- **Expected Duration:** ${collaboration.expectedDuration} minutes
- **Created:** ${collaboration.createdAt.toISOString()}

**Purpose:** ${collaboration.purpose}

${collaboration.requiredCapabilities.length > 0 ? `**Required Capabilities:**\n${collaboration.requiredCapabilities.map(cap => `- ${cap}`).join('\n')}` : ''}

**Proposed Approach:** ${collaboration.proposedApproach}

Collaboration requests have been sent to the target modes.`)
}

async function delegateProblem(
	data: any,
	crossModeResolution: CrossModeProblemResolution,
	pushToolResult: PushToolResult
) {
	const { problemId, toMode, scope, constraints, expectedOutcome, timeline } = data

	if (!problemId || !toMode || !scope) {
		pushToolResult(formatResponse.toolError("Problem ID, target mode, and scope are required"))
		return
	}

	const delegation = await crossModeResolution.delegateProblem(
		problemId,
		toMode as Mode,
		scope,
		constraints || [],
		expectedOutcome || '',
		timeline || ''
	)

	pushToolResult(`**Problem Delegated**

- **Delegation ID:** ${delegation.id}
- **Problem:** ${delegation.problemId}
- **From Mode:** ${delegation.fromMode}
- **To Mode:** ${delegation.toMode}
- **Status:** ${delegation.status}
- **Created:** ${delegation.createdAt.toISOString()}

**Scope:** ${delegation.scope}

${delegation.constraints.length > 0 ? `**Constraints:**\n${delegation.constraints.map(c => `- ${c}`).join('\n')}` : ''}

${delegation.expectedOutcome ? `**Expected Outcome:** ${delegation.expectedOutcome}` : ''}

${delegation.timeline ? `**Timeline:** ${delegation.timeline}` : ''}

The problem has been delegated to ${delegation.toMode} for resolution.`)
}

async function createResolutionPlan(
	data: any,
	crossModeResolution: CrossModeProblemResolution,
	pushToolResult: PushToolResult
) {
	const { problemId, strategy, coordinatingMode, participatingModes } = data

	if (!problemId || !strategy || !coordinatingMode || !participatingModes) {
		pushToolResult(formatResponse.toolError("Problem ID, strategy, coordinating mode, and participating modes are required"))
		return
	}

	const resolution = await crossModeResolution.createResolutionPlan(
		problemId,
		strategy,
		coordinatingMode as Mode,
		participatingModes as Mode[]
	)

	pushToolResult(`**Resolution Plan Created**

- **Resolution ID:** ${resolution.id}
- **Strategy:** ${resolution.strategy}
- **Status:** ${resolution.status}
- **Coordinating Mode:** ${resolution.coordinatingMode}
- **Participating Modes:** ${resolution.participatingModes.join(', ')}
- **Created:** ${resolution.createdAt.toISOString()}

**Steps:** ${resolution.steps.length}
${resolution.steps.map((step, index) => `${index + 1}. ${step.description} (${step.assignedMode}, ${step.estimatedEffort}h)`).join('\n')}

**Communication Plan:**
- **Channels:** ${resolution.communication.channels.length}
- **Schedule:** ${resolution.communication.schedule.length} events
- **Protocols:** ${resolution.communication.protocols.length}

**Verification Plan:**
- **Criteria:** ${resolution.verification.criteria.length}
- **Tests:** ${resolution.verification.tests.length}
- **Metrics:** ${resolution.verification.metrics.join(', ')}

The resolution plan has been created and collaboration has been established.`)
}

async function executeResolutionStep(
	data: any,
	crossModeResolution: CrossModeProblemResolution,
	pushToolResult: PushToolResult
) {
	const { problemId, stepId, executingMode } = data

	if (!problemId || !stepId || !executingMode) {
		pushToolResult(formatResponse.toolError("Problem ID, step ID, and executing mode are required"))
		return
	}

	await crossModeResolution.executeResolutionStep(
		problemId,
		stepId,
		executingMode as Mode
	)

	pushToolResult(`**Resolution Step Started**

- **Problem:** ${problemId}
- **Step:** ${stepId}
- **Executing Mode:** ${executingMode}
- **Started:** ${new Date().toISOString()}

The resolution step has been started and other modes have been notified.`)
}

async function completeResolutionStep(
	data: any,
	crossModeResolution: CrossModeProblemResolution,
	pushToolResult: PushToolResult
) {
	const { problemId, stepId, actualEffort, deliverables, notes } = data

	if (!problemId || !stepId || !actualEffort) {
		pushToolResult(formatResponse.toolError("Problem ID, step ID, and actual effort are required"))
		return
	}

	await crossModeResolution.completeResolutionStep(
		problemId,
		stepId,
		actualEffort,
		deliverables || [],
		notes || ''
	)

	pushToolResult(`**Resolution Step Completed**

- **Problem:** ${problemId}
- **Step:** ${stepId}
- **Actual Effort:** ${actualEffort}h
- **Completed:** ${new Date().toISOString()}

${deliverables && deliverables.length > 0 ? `**Deliverables:**\n${deliverables.map(d => `- ${d}`).join('\n')}` : ''}

${notes ? `**Notes:** ${notes}` : ''}

The resolution step has been completed and other modes have been notified.`)
}

async function verifyResolution(
	data: any,
	crossModeResolution: CrossModeProblemResolution,
	pushToolResult: PushToolResult
) {
	const { problemId, verifyingMode, results } = data

	if (!problemId || !verifyingMode || !results) {
		pushToolResult(formatResponse.toolError("Problem ID, verifying mode, and results are required"))
		return
	}

	const verified = await crossModeResolution.verifyResolution(
		problemId,
		verifyingMode as Mode,
		results
	)

	pushToolResult(`**Resolution Verification**

- **Problem:** ${problemId}
- **Verifying Mode:** ${verifyingMode}
- **Verified:** ${verified ? '✅ Yes' : '❌ No'}
- **Verified At:** ${new Date().toISOString()}

${verified ? 
	'The resolution has been successfully verified. The problem is now considered resolved.' :
	'The resolution verification failed. Additional work may be needed to fully resolve the problem.'
}`)
}

async function generateResolutionReport(
	data: any,
	crossModeResolution: CrossModeProblemResolution,
	pushToolResult: PushToolResult
) {
	const { problemId } = data

	if (!problemId) {
		pushToolResult(formatResponse.toolError("Problem ID is required"))
		return
	}

	const report = crossModeResolution.generateResolutionReport(problemId)
	pushToolResult(report)
}
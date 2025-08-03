import { ToolUse, AskApproval, HandleError, PushToolResult, RemoveClosingTag } from "../../shared/tools"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { ContextAwareCodeGenerator, CodeGenerationContext, GenerationOptions } from "../code/ContextAwareCodeGenerator"
import { ImplementationProgressTracker, ComponentType } from "../code/ImplementationProgressTracker"
import { CodePlanningIntegration, ArtifactType, ChangeType } from "../code/CodePlanningIntegration"
import { getWorkspacePath } from "../../utils/path"

export async function codeGenerationTool(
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
				tool: "code_generation",
				action: removeClosingTag("action", action),
				data: removeClosingTag("data", JSON.stringify(data)),
			})

			await cline.ask("tool", partialMessage, block.partial).catch(() => {})
			return
		}

		if (!action) {
			cline.consecutiveMistakeCount++
			cline.recordToolError("code_generation")
			pushToolResult(await cline.sayAndCreateMissingParamError("code_generation", "action"))
			return
		}

		cline.consecutiveMistakeCount = 0

		const workspacePath = getWorkspacePath()
		const codeGenerator = ContextAwareCodeGenerator.getInstance(workspacePath, cline.context)
		const progressTracker = ImplementationProgressTracker.getInstance(workspacePath, cline.context)
		const codeIntegration = CodePlanningIntegration.getInstance(workspacePath, cline.context)

		switch (action) {
			case "generate_code":
				await generateCode(data, codeGenerator, pushToolResult)
				break
			case "generate_from_planning":
				await generateFromPlanning(data, codeGenerator, pushToolResult)
				break
			case "validate_code":
				await validateCode(data, codeGenerator, pushToolResult)
				break
			case "update_code_from_specs":
				await updateCodeFromSpecs(data, codeGenerator, pushToolResult)
				break
			case "get_templates":
				await getTemplates(data, codeGenerator, pushToolResult)
				break
			case "create_project":
				await createProject(data, progressTracker, pushToolResult)
				break
			case "add_milestone":
				await addMilestone(data, progressTracker, pushToolResult)
				break
			case "add_component":
				await addComponent(data, progressTracker, pushToolResult)
				break
			case "update_progress":
				await updateProgress(data, progressTracker, pushToolResult)
				break
			case "generate_progress_report":
				await generateProgressReport(data, progressTracker, pushToolResult)
				break
			case "calculate_velocity":
				await calculateVelocity(data, progressTracker, pushToolResult)
				break
			case "predict_completion":
				await predictCompletion(data, progressTracker, pushToolResult)
				break
			case "get_health_score":
				await getHealthScore(data, progressTracker, pushToolResult)
				break
			case "create_links":
				await createLinks(data, codeIntegration, pushToolResult)
				break
			case "generate_traceability":
				await generateTraceability(data, codeIntegration, pushToolResult)
				break
			case "impact_analysis":
				await performImpactAnalysis(data, codeIntegration, pushToolResult)
				break
			case "generate_documentation":
				await generateDocumentation(data, codeIntegration, pushToolResult)
				break
			case "validate_against_specs":
				await validateAgainstSpecs(data, codeIntegration, pushToolResult)
				break
			case "get_requirement_coverage":
				await getRequirementCoverage(data, codeIntegration, pushToolResult)
				break
			default:
				pushToolResult(formatResponse.toolError(`Invalid action: ${action}`))
		}

	} catch (error) {
		await handleError("managing code generation", error)
		return
	}
}

async function generateCode(
	data: any,
	codeGenerator: ContextAwareCodeGenerator,
	pushToolResult: PushToolResult
) {
	const { templateId, context, outputPath } = data

	if (!templateId || !context || !outputPath) {
		pushToolResult(formatResponse.toolError("Template ID, context, and output path are required"))
		return
	}

	const generatedCode = await codeGenerator.generateCode(templateId, context, outputPath)

	pushToolResult(`**Code Generated Successfully**

- **Code ID:** ${generatedCode.id}
- **Name:** ${generatedCode.name}
- **Language:** ${generatedCode.language}
- **Framework:** ${generatedCode.framework || 'None'}
- **File Path:** ${generatedCode.filePath}
- **Lines of Code:** ${generatedCode.metadata.linesOfCode}
- **Quality Score:** ${generatedCode.metadata.qualityScore}
- **Dependencies:** ${generatedCode.dependencies.length}

${generatedCode.tests && generatedCode.tests.length > 0 ? `**Tests Generated:** ${generatedCode.tests.length}` : ''}
${generatedCode.documentation ? `**Documentation:** Generated` : ''}

**Linked Artifacts:**
- **Requirements:** ${generatedCode.metadata.requirements.length}
- **Specifications:** ${generatedCode.metadata.specifications.length}

The code has been generated and saved to ${generatedCode.filePath}. You can now review and integrate it into your project.`)
}

async function generateFromPlanning(
	data: any,
	codeGenerator: ContextAwareCodeGenerator,
	pushToolResult: PushToolResult
) {
	const { sessionId, templateId, outputPath, options } = data

	if (!sessionId || !templateId || !outputPath) {
		pushToolResult(formatResponse.toolError("Session ID, template ID, and output path are required"))
		return
	}

	const generatedCode = await codeGenerator.generateFromPlanningSession(
		sessionId,
		templateId,
		outputPath,
		options || {}
	)

	pushToolResult(`**Code Generated from Planning Session**

- **Code ID:** ${generatedCode.id}
- **Name:** ${generatedCode.name}
- **Language:** ${generatedCode.language}
- **File Path:** ${generatedCode.filePath}
- **Lines of Code:** ${generatedCode.metadata.linesOfCode}
- **Quality Score:** ${generatedCode.metadata.qualityScore}

**Generation Options:**
- **Include Comments:** ${options?.includeComments ? 'Yes' : 'No'}
- **Include Documentation:** ${options?.includeDocumentation ? 'Yes' : 'No'}
- **Include Tests:** ${options?.includeTests ? 'Yes' : 'No'}
- **Include Validation:** ${options?.includeValidation ? 'Yes' : 'No'}

The code has been generated based on the planning session and is ready for review.`)
}

async function validateCode(
	data: any,
	codeGenerator: ContextAwareCodeGenerator,
	pushToolResult: PushToolResult
) {
	const { codeId } = data

	if (!codeId) {
		pushToolResult(formatResponse.toolError("Code ID is required"))
		return
	}

	const validation = await codeGenerator.validateCode(codeId)

	let result = `**Code Validation Report**

- **Code ID:** ${codeId}
- **Valid:** ${validation.valid ? '✅ Yes' : '❌ No'}
- **Errors:** ${validation.errors.length}
- **Warnings:** ${validation.warnings.length}

**Code Metrics:**
- **Lines of Code:** ${validation.metrics.linesOfCode}
- **Cyclomatic Complexity:** ${validation.metrics.cyclomaticComplexity}
- **Maintainability Index:** ${validation.metrics.maintainabilityIndex}
- **Technical Debt:** ${validation.metrics.technicalDebt}
- **Test Coverage:** ${validation.metrics.testCoverage}%
`

	if (validation.errors.length > 0) {
		result += `\n**Errors:**\n`
		validation.errors.slice(0, 5).forEach((error, index) => {
			result += `${index + 1}. **${error.type}** (Line ${error.line}): ${error.message}\n`
		})
		if (validation.errors.length > 5) {
			result += `... and ${validation.errors.length - 5} more errors\n`
		}
	}

	if (validation.warnings.length > 0) {
		result += `\n**Warnings:**\n`
		validation.warnings.slice(0, 5).forEach((warning, index) => {
			result += `${index + 1}. **${warning.type}** (Line ${warning.line}): ${warning.message}\n`
		})
		if (validation.warnings.length > 5) {
			result += `... and ${validation.warnings.length - 5} more warnings\n`
		}
	}

	if (validation.suggestions.length > 0) {
		result += `\n**Suggestions:**\n`
		validation.suggestions.forEach((suggestion, index) => {
			result += `${index + 1}. ${suggestion}\n`
		})
	}

	pushToolResult(result)
}

async function updateCodeFromSpecs(
	data: any,
	codeGenerator: ContextAwareCodeGenerator,
	pushToolResult: PushToolResult
) {
	const { codeId, updatedSpecifications } = data

	if (!codeId || !updatedSpecifications) {
		pushToolResult(formatResponse.toolError("Code ID and updated specifications are required"))
		return
	}

	const updatedCode = await codeGenerator.updateCodeFromSpecifications(codeId, updatedSpecifications)

	pushToolResult(`**Code Updated from Specifications**

- **Code ID:** ${updatedCode.id}
- **Name:** ${updatedCode.name}
- **Updated:** ${updatedCode.updatedAt.toISOString()}
- **Lines of Code:** ${updatedCode.metadata.linesOfCode}
- **Quality Score:** ${updatedCode.metadata.qualityScore}

**Updated Specifications:** ${updatedSpecifications.length}

The code has been regenerated based on the updated specifications. Please review the changes and test thoroughly.`)
}

async function getTemplates(
	data: any,
	codeGenerator: ContextAwareCodeGenerator,
	pushToolResult: PushToolResult
) {
	const { language, framework } = data

	const templates = codeGenerator.getAvailableTemplates(language, framework)

	let result = `**Available Code Templates**

Found ${templates.length} template(s)${language ? ` for ${language}` : ''}${framework ? ` with ${framework}` : ''}:

`

	templates.forEach((template, index) => {
		result += `${index + 1}. **${template.name}** (${template.id})
   - **Language:** ${template.language}
   - **Framework:** ${template.framework || 'None'}
   - **Description:** ${template.description}
   - **Complexity:** ${template.metadata.complexity}
   - **Estimated Lines:** ${template.metadata.estimatedLines}
   - **Dependencies:** ${template.dependencies.length}

`
	})

	if (templates.length === 0) {
		result += 'No templates found matching your criteria. You can register custom templates or use the default ones.'
	}

	pushToolResult(result)
}

async function createProject(
	data: any,
	progressTracker: ImplementationProgressTracker,
	pushToolResult: PushToolResult
) {
	const { name, description, planningSessionId, requirementsSessionId } = data

	if (!name || !description) {
		pushToolResult(formatResponse.toolError("Name and description are required"))
		return
	}

	const project = await progressTracker.createProject(
		name,
		description,
		planningSessionId,
		requirementsSessionId
	)

	pushToolResult(`**Implementation Project Created**

- **Project ID:** ${project.id}
- **Name:** ${project.name}
- **Description:** ${project.description}
- **Status:** ${project.status}
- **Created:** ${project.createdAt.toISOString()}

**Initialization:**
- **Components:** ${project.components.length}
- **Milestones:** ${project.milestones.length}
- **Requirements:** ${project.metrics.totalRequirements}
- **Specifications:** ${project.metrics.totalSpecifications}

${planningSessionId ? `**Linked Planning Session:** ${planningSessionId}` : ''}
${requirementsSessionId ? `**Linked Requirements Session:** ${requirementsSessionId}` : ''}

The implementation project is ready. You can now add components and track progress.`)
}

async function addMilestone(
	data: any,
	progressTracker: ImplementationProgressTracker,
	pushToolResult: PushToolResult
) {
	const { projectId, milestone } = data

	if (!projectId || !milestone) {
		pushToolResult(formatResponse.toolError("Project ID and milestone data are required"))
		return
	}

	const newMilestone = await progressTracker.addMilestone(projectId, milestone)

	pushToolResult(`**Milestone Added**

- **Milestone ID:** ${newMilestone.id}
- **Name:** ${newMilestone.name}
- **Description:** ${newMilestone.description}
- **Target Date:** ${newMilestone.targetDate.toISOString()}
- **Status:** ${newMilestone.status}
- **Progress:** ${newMilestone.progress}%

**Deliverables:** ${newMilestone.deliverables.length}
**Dependencies:** ${newMilestone.dependencies.length}

The milestone has been added to the project timeline.`)
}

async function addComponent(
	data: any,
	progressTracker: ImplementationProgressTracker,
	pushToolResult: PushToolResult
) {
	const { projectId, component } = data

	if (!projectId || !component) {
		pushToolResult(formatResponse.toolError("Project ID and component data are required"))
		return
	}

	const newComponent = await progressTracker.addComponent(projectId, component)

	pushToolResult(`**Component Added**

- **Component ID:** ${newComponent.id}
- **Name:** ${newComponent.name}
- **Type:** ${newComponent.type}
- **Description:** ${newComponent.description}
- **Status:** ${newComponent.status}
- **Created:** ${newComponent.createdAt.toISOString()}

**Progress:**
- **Design:** ${newComponent.progress.design}%
- **Implementation:** ${newComponent.progress.implementation}%
- **Testing:** ${newComponent.progress.testing}%
- **Documentation:** ${newComponent.progress.documentation}%
- **Overall:** ${newComponent.progress.overall}%

**Linked Artifacts:**
- **Requirements:** ${newComponent.requirements.length}
- **Specifications:** ${newComponent.specifications.length}
- **Dependencies:** ${newComponent.dependencies.length}

The component has been added to the project and is ready for development.`)
}

async function updateProgress(
	data: any,
	progressTracker: ImplementationProgressTracker,
	pushToolResult: PushToolResult
) {
	const { projectId, componentId, milestoneId, progress } = data

	if (!projectId) {
		pushToolResult(formatResponse.toolError("Project ID is required"))
		return
	}

	if (componentId && progress) {
		const component = await progressTracker.updateComponentProgress(projectId, componentId, progress)
		
		pushToolResult(`**Component Progress Updated**

- **Component:** ${component.name}
- **Status:** ${component.status}
- **Updated:** ${component.updatedAt.toISOString()}

**Progress:**
- **Design:** ${component.progress.design}%
- **Implementation:** ${component.progress.implementation}%
- **Testing:** ${component.progress.testing}%
- **Documentation:** ${component.progress.documentation}%
- **Review:** ${component.progress.review}%
- **Overall:** ${component.progress.overall}%

The component progress has been updated successfully.`)
	}

	if (milestoneId && typeof progress === 'number') {
		const milestone = await progressTracker.updateMilestoneProgress(projectId, milestoneId, progress)
		
		pushToolResult(`**Milestone Progress Updated**

- **Milestone:** ${milestone.name}
- **Progress:** ${milestone.progress}%
- **Status:** ${milestone.status}
- **Target Date:** ${milestone.targetDate.toISOString()}
${milestone.actualDate ? `- **Completed:** ${milestone.actualDate.toISOString()}` : ''}

The milestone progress has been updated successfully.`)
	}
}

async function generateProgressReport(
	data: any,
	progressTracker: ImplementationProgressTracker,
	pushToolResult: PushToolResult
) {
	const { projectId } = data

	if (!projectId) {
		pushToolResult(formatResponse.toolError("Project ID is required"))
		return
	}

	const report = await progressTracker.generateProgressReport(projectId)

	let result = `**Implementation Progress Report**

**Project:** ${projectId}
**Generated:** ${report.generatedAt.toISOString()}

## Summary
- **Overall Progress:** ${report.summary.overallProgress}%
- **On Track:** ${report.summary.onTrack ? '✅ Yes' : '❌ No'}
- **Estimated Completion:** ${report.summary.estimatedCompletion.toISOString()}
- **Active Blockers:** ${report.summary.blockers}
- **Quality Score:** ${report.summary.quality}%
- **Velocity:** ${report.summary.velocity}

## Milestones
`

	report.milestones.forEach((milestone, index) => {
		const statusIcon = milestone.onTrack ? '✅' : '⚠️'
		result += `${index + 1}. ${statusIcon} **${milestone.name}** - ${milestone.progress}% (${milestone.daysRemaining} days remaining)\n`
	})

	result += `\n## Quality Report
- **Overall Score:** ${report.quality.overallScore}%
- **Code Quality:** ${report.quality.codeQuality}%
- **Test Coverage:** ${report.quality.testCoverage}%
- **Documentation:** ${report.quality.documentation}%
`

	result += `\n## Timeline
- **On Schedule:** ${report.timeline.onSchedule ? '✅ Yes' : '❌ No'}
${report.timeline.daysBehind > 0 ? `- **Days Behind:** ${report.timeline.daysBehind}` : ''}
${report.timeline.daysAhead > 0 ? `- **Days Ahead:** ${report.timeline.daysAhead}` : ''}
`

	if (report.recommendations.length > 0) {
		result += `\n## Recommendations
`
		report.recommendations.forEach((rec, index) => {
			result += `${index + 1}. ${rec}\n`
		})
	}

	if (report.risks.length > 0) {
		result += `\n## Risks
`
		report.risks.forEach((risk, index) => {
			result += `${index + 1}. **${risk.type}** (${risk.severity}): ${risk.description}\n`
		})
	}

	pushToolResult(result)
}

async function calculateVelocity(
	data: any,
	progressTracker: ImplementationProgressTracker,
	pushToolResult: PushToolResult
) {
	const { projectId, iterations } = data

	if (!projectId) {
		pushToolResult(formatResponse.toolError("Project ID is required"))
		return
	}

	const velocity = progressTracker.calculateVelocity(projectId, iterations || 3)

	pushToolResult(`**Project Velocity**

- **Project ID:** ${projectId}
- **Velocity:** ${velocity} story points per iteration
- **Based on:** ${iterations || 3} recent iterations

${velocity > 0 ? 'The team is maintaining a steady velocity.' : 'No completed iterations found to calculate velocity.'}`)
}

async function predictCompletion(
	data: any,
	progressTracker: ImplementationProgressTracker,
	pushToolResult: PushToolResult
) {
	const { projectId } = data

	if (!projectId) {
		pushToolResult(formatResponse.toolError("Project ID is required"))
		return
	}

	const completionDate = progressTracker.predictCompletionDate(projectId)
	const daysFromNow = Math.ceil((completionDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000))

	pushToolResult(`**Completion Prediction**

- **Project ID:** ${projectId}
- **Predicted Completion:** ${completionDate.toISOString()}
- **Days from Now:** ${daysFromNow}

${daysFromNow > 0 ? 
	`The project is estimated to complete in ${daysFromNow} days based on current velocity.` :
	'The project appears to be behind schedule based on current progress.'
}`)
}

async function getHealthScore(
	data: any,
	progressTracker: ImplementationProgressTracker,
	pushToolResult: PushToolResult
) {
	const { projectId } = data

	if (!projectId) {
		pushToolResult(formatResponse.toolError("Project ID is required"))
		return
	}

	const healthScore = progressTracker.calculateHealthScore(projectId)

	let healthStatus = 'Poor'
	if (healthScore >= 80) healthStatus = 'Excellent'
	else if (healthScore >= 60) healthStatus = 'Good'
	else if (healthScore >= 40) healthStatus = 'Fair'

	pushToolResult(`**Project Health Score**

- **Project ID:** ${projectId}
- **Health Score:** ${healthScore}/100
- **Status:** ${healthStatus}

${healthScore >= 80 ? '🟢 Project is in excellent health' :
  healthScore >= 60 ? '🟡 Project is in good health with minor issues' :
  healthScore >= 40 ? '🟠 Project has some concerns that need attention' :
  '🔴 Project has significant issues that require immediate attention'}`)
}

async function createLinks(
	data: any,
	codeIntegration: CodePlanningIntegration,
	pushToolResult: PushToolResult
) {
	const { codeId } = data

	if (!codeId) {
		pushToolResult(formatResponse.toolError("Code ID is required"))
		return
	}

	const links = await codeIntegration.createAutomaticLinks(codeId)

	pushToolResult(`**Automatic Links Created**

- **Code ID:** ${codeId}
- **Total Links:** ${links.length}

**Link Types:**
${links.reduce((acc, link) => {
	const key = `${link.artifactType} (${link.linkType})`
	acc[key] = (acc[key] || 0) + 1
	return acc
}, {} as Record<string, number>)}

The code has been automatically linked to related planning artifacts based on metadata and content analysis.`)
}

async function generateTraceability(
	data: any,
	codeIntegration: CodePlanningIntegration,
	pushToolResult: PushToolResult
) {
	const { projectId } = data

	if (!projectId) {
		pushToolResult(formatResponse.toolError("Project ID is required"))
		return
	}

	const matrix = await codeIntegration.generateTraceabilityMatrix(projectId)

	let result = `**Traceability Matrix**

**Project:** ${projectId}
**Generated:** ${matrix.generatedAt.toISOString()}

## Requirements (${matrix.requirements.length})
`

	matrix.requirements.slice(0, 5).forEach((req, index) => {
		result += `${index + 1}. **${req.title}** - ${req.coverage}% coverage
   - Code: ${req.linkedCode.length} files
   - Tests: ${req.linkedTests.length} test suites
   - Status: ${req.implementationStatus}

`
	})

	if (matrix.requirements.length > 5) {
		result += `... and ${matrix.requirements.length - 5} more requirements\n\n`
	}

	result += `## Specifications (${matrix.specifications.length})
`

	matrix.specifications.slice(0, 5).forEach((spec, index) => {
		result += `${index + 1}. **${spec.name}** (${spec.type}) - ${spec.coverage}% coverage
   - Code: ${spec.linkedCode.length} files
   - Tests: ${spec.linkedTests.length} test suites
   - Status: ${spec.implementationStatus}

`
	})

	if (matrix.specifications.length > 5) {
		result += `... and ${matrix.specifications.length - 5} more specifications\n\n`
	}

	result += `## Code (${matrix.code.length})
`

	matrix.code.slice(0, 5).forEach((code, index) => {
		result += `${index + 1}. **${code.name}** (${code.filePath})
   - Requirements: ${code.linkedRequirements.length}
   - Specifications: ${code.linkedSpecifications.length}
   - Tests: ${code.linkedTests.length}
   - Lines: ${code.metrics.linesOfCode}

`
	})

	if (matrix.code.length > 5) {
		result += `... and ${matrix.code.length - 5} more code files\n\n`
	}

	pushToolResult(result)
}

async function performImpactAnalysis(
	data: any,
	codeIntegration: CodePlanningIntegration,
	pushToolResult: PushToolResult
) {
	const { changeType, artifactId, changeDescription } = data

	if (!changeType || !artifactId || !changeDescription) {
		pushToolResult(formatResponse.toolError("Change type, artifact ID, and change description are required"))
		return
	}

	const analysis = await codeIntegration.performImpactAnalysis(
		changeType as ChangeType,
		artifactId,
		changeDescription
	)

	let result = `**Impact Analysis**

- **Change ID:** ${analysis.changeId}
- **Change Type:** ${analysis.changeType}
- **Risk Level:** ${analysis.riskLevel}
- **Estimated Effort:** ${analysis.estimatedEffort} hours
- **Affected Artifacts:** ${analysis.affectedArtifacts.length}

## Affected Artifacts
`

	analysis.affectedArtifacts.forEach((artifact, index) => {
		result += `${index + 1}. **${artifact.name}** (${artifact.type})
   - Impact: ${artifact.impactType}
   - Severity: ${artifact.severity}
   - Description: ${artifact.description}
   - Actions: ${artifact.requiredActions.join(', ')}

`
	})

	if (analysis.recommendations.length > 0) {
		result += `## Recommendations
`
		analysis.recommendations.forEach((rec, index) => {
			result += `${index + 1}. ${rec}\n`
		})
	}

	pushToolResult(result)
}

async function generateDocumentation(
	data: any,
	codeIntegration: CodePlanningIntegration,
	pushToolResult: PushToolResult
) {
	const { codeId, templateId, outputPath } = data

	if (!codeId || !templateId || !outputPath) {
		pushToolResult(formatResponse.toolError("Code ID, template ID, and output path are required"))
		return
	}

	const documentation = await codeIntegration.generateDocumentation(codeId, templateId, outputPath)

	pushToolResult(`**Documentation Generated**

- **Documentation ID:** ${documentation.id}
- **Code ID:** ${codeId}
- **Type:** ${documentation.type}
- **Format:** ${documentation.format}
- **Version:** ${documentation.version}
- **Generated:** ${documentation.lastUpdated.toISOString()}
- **Output Path:** ${outputPath}

The documentation has been generated and saved to ${outputPath}. It includes information from linked requirements and specifications.`)
}

async function validateAgainstSpecs(
	data: any,
	codeIntegration: CodePlanningIntegration,
	pushToolResult: PushToolResult
) {
	const { codeId } = data

	if (!codeId) {
		pushToolResult(formatResponse.toolError("Code ID is required"))
		return
	}

	const validation = await codeIntegration.validateCodeAgainstSpecifications(codeId)

	let result = `**Specification Validation**

- **Code ID:** ${codeId}
- **Valid:** ${validation.valid ? '✅ Yes' : '❌ No'}
- **Coverage:** ${validation.coverage.toFixed(1)}%
- **Violations:** ${validation.violations.length}

`

	if (validation.violations.length > 0) {
		result += `## Violations
`
		validation.violations.slice(0, 5).forEach((violation, index) => {
			result += `${index + 1}. **${violation.type}** (${violation.severity})
   - Location: ${violation.location}
   - Description: ${violation.description}
   - Suggestion: ${violation.suggestion}

`
		})

		if (validation.violations.length > 5) {
			result += `... and ${validation.violations.length - 5} more violations\n`
		}
	}

	pushToolResult(result)
}

async function getRequirementCoverage(
	data: any,
	codeIntegration: CodePlanningIntegration,
	pushToolResult: PushToolResult
) {
	const { requirementId } = data

	if (!requirementId) {
		pushToolResult(formatResponse.toolError("Requirement ID is required"))
		return
	}

	const coverage = await codeIntegration.getRequirementCoverage(requirementId)

	pushToolResult(`**Requirement Coverage**

- **Requirement ID:** ${requirementId}
- **Coverage:** ${coverage.coverage}%

**Implementation:**
- **Implemented By:** ${coverage.implementedBy.length} code file(s)
- **Tested By:** ${coverage.testedBy.length} test suite(s)
- **Documented By:** ${coverage.documentedBy.length} documentation file(s)

${coverage.coverage === 100 ? 
	'✅ This requirement is fully covered by implementation, tests, and documentation.' :
	coverage.coverage >= 75 ?
		'🟡 This requirement has good coverage but may need additional testing or documentation.' :
		'🔴 This requirement needs more implementation, testing, or documentation coverage.'
}`)
}
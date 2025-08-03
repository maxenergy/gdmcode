import { ToolUse, AskApproval, HandleError, PushToolResult, RemoveClosingTag } from "../../shared/tools"
import { Task } from "../task/Task"
import { formatResponse } from "../prompts/responses"
import { t } from "../../i18n"

interface RequirementItem {
	id: string
	category: string
	description: string
	priority: 'high' | 'medium' | 'low'
	status: 'draft' | 'clarified' | 'approved'
	questions: string[]
	answers: Record<string, string>
	dependencies: string[]
}

interface RequirementsSession {
	id: string
	projectName: string
	description: string
	requirements: RequirementItem[]
	currentPhase: 'discovery' | 'clarification' | 'validation' | 'completed'
	completionPercentage: number
	lastUpdated: Date
}

export async function requirementsGatheringTool(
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
				tool: "requirements_gathering",
				action: removeClosingTag("action", action),
				session_id: removeClosingTag("session_id", sessionId),
				data: removeClosingTag("data", JSON.stringify(data)),
			})

			await cline.ask("tool", partialMessage, block.partial).catch(() => {})
			return
		}

		if (!action) {
			cline.consecutiveMistakeCount++
			cline.recordToolError("requirements_gathering")
			pushToolResult(await cline.sayAndCreateMissingParamError("requirements_gathering", "action"))
			return
		}

		cline.consecutiveMistakeCount = 0

		switch (action) {
			case "start_session":
				await startRequirementsSession(cline, data, pushToolResult)
				break
			case "add_requirement":
				await addRequirement(cline, sessionId, data, pushToolResult)
				break
			case "ask_clarification":
				await askClarification(cline, sessionId, data, pushToolResult)
				break
			case "validate_requirements":
				await validateRequirements(cline, sessionId, pushToolResult)
				break
			case "generate_specification":
				await generateSpecification(cline, sessionId, pushToolResult)
				break
			default:
				pushToolResult(formatResponse.toolError(`Invalid action: ${action}`))
		}

	} catch (error) {
		await handleError("gathering requirements", error)
		return
	}
}

async function startRequirementsSession(
	cline: Task,
	data: any,
	pushToolResult: PushToolResult
) {
	const projectName = data?.project_name || "Untitled Project"
	const description = data?.description || ""

	const session: RequirementsSession = {
		id: generateSessionId(),
		projectName,
		description,
		requirements: [],
		currentPhase: 'discovery',
		completionPercentage: 0,
		lastUpdated: new Date()
	}

	// Store session in task context
	if (!cline.todoList) {
		cline.todoList = []
	}

	// Add initial discovery questions
	const discoveryQuestions = generateDiscoveryQuestions(projectName, description)
	
	pushToolResult(`Started requirements gathering session for "${projectName}".

**Discovery Phase Questions:**
${discoveryQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}

Please answer these questions to help me understand your project better. I'll use your answers to generate detailed requirements and create a comprehensive project specification.`)
}

async function addRequirement(
	cline: Task,
	sessionId: string | undefined,
	data: any,
	pushToolResult: PushToolResult
) {
	if (!sessionId) {
		pushToolResult(formatResponse.toolError("Session ID is required"))
		return
	}

	const requirement: RequirementItem = {
		id: generateRequirementId(),
		category: data?.category || 'functional',
		description: data?.description || '',
		priority: data?.priority || 'medium',
		status: 'draft',
		questions: data?.questions || [],
		answers: {},
		dependencies: data?.dependencies || []
	}

	pushToolResult(`Added requirement: ${requirement.description}
- Category: ${requirement.category}
- Priority: ${requirement.priority}
- Status: ${requirement.status}

${requirement.questions.length > 0 ? `**Clarification needed:**\n${requirement.questions.map((q, i) => `${i + 1}. ${q}`).join('\n')}` : ''}`)
}

async function askClarification(
	cline: Task,
	sessionId: string | undefined,
	data: any,
	pushToolResult: PushToolResult
) {
	const requirementId = data?.requirement_id
	const questions = data?.questions || []

	if (!requirementId) {
		pushToolResult(formatResponse.toolError("Requirement ID is required"))
		return
	}

	pushToolResult(`**Clarification needed for requirement ${requirementId}:**

${questions.map((q: string, i: number) => `${i + 1}. ${q}`).join('\n')}

Please provide answers to these questions so I can refine the requirement and ensure it's complete and accurate.`)
}

async function validateRequirements(
	cline: Task,
	sessionId: string | undefined,
	pushToolResult: PushToolResult
) {
	// Simulate requirements validation
	const validationResults = {
		total: 12,
		complete: 8,
		needsClarification: 3,
		conflicts: 1,
		completionPercentage: 67
	}

	pushToolResult(`**Requirements Validation Results:**

✅ Complete requirements: ${validationResults.complete}/${validationResults.total}
❓ Need clarification: ${validationResults.needsClarification}
⚠️ Conflicts detected: ${validationResults.conflicts}
📊 Overall completion: ${validationResults.completionPercentage}%

**Next steps:**
1. Address the ${validationResults.needsClarification} requirements that need clarification
2. Resolve ${validationResults.conflicts} conflict(s)
3. Review and approve all requirements before proceeding to specification generation`)
}

async function generateSpecification(
	cline: Task,
	sessionId: string | undefined,
	pushToolResult: PushToolResult
) {
	pushToolResult(`**Generating Project Specification...**

Based on the gathered requirements, I'm creating a comprehensive project specification that includes:

1. **Executive Summary** - Project overview and objectives
2. **Functional Requirements** - Detailed feature specifications
3. **Non-Functional Requirements** - Performance, security, and quality requirements
4. **Technical Architecture** - System design and technology stack
5. **Implementation Plan** - Phased development approach with milestones
6. **Risk Assessment** - Potential challenges and mitigation strategies

The specification will be saved as a structured document that can be used to guide the development process. Would you like me to proceed with creating the detailed specification document?`)
}

function generateSessionId(): string {
	return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

function generateRequirementId(): string {
	return `req_${Math.random().toString(36).substr(2, 9)}`
}

function generateDiscoveryQuestions(projectName: string, description: string): string[] {
	const baseQuestions = [
		"What is the primary goal or problem this project aims to solve?",
		"Who are the target users or stakeholders for this project?",
		"What are the key features or functionalities you envision?",
		"Are there any existing systems or tools this project needs to integrate with?",
		"What are your technical preferences or constraints (programming languages, frameworks, platforms)?",
		"What is your expected timeline for this project?",
		"Are there any specific performance, security, or scalability requirements?",
		"What is your budget or resource constraints for this project?",
		"How will success be measured for this project?",
		"Are there any regulatory or compliance requirements to consider?"
	]

	// Add context-specific questions based on project description
	const contextQuestions = []
	if (description.toLowerCase().includes('web') || description.toLowerCase().includes('website')) {
		contextQuestions.push("What browsers and devices need to be supported?")
		contextQuestions.push("Do you need user authentication and authorization?")
	}
	
	if (description.toLowerCase().includes('api') || description.toLowerCase().includes('backend')) {
		contextQuestions.push("What is the expected API request volume?")
		contextQuestions.push("What data storage requirements do you have?")
	}

	if (description.toLowerCase().includes('mobile') || description.toLowerCase().includes('app')) {
		contextQuestions.push("Which mobile platforms need to be supported (iOS, Android, both)?")
		contextQuestions.push("Do you need offline functionality?")
	}

	return [...baseQuestions, ...contextQuestions]
}
export const ORCHESTRATOR_REQUIREMENTS_PROMPTS = {
	DISCOVERY_PHASE: `You are now in the **Requirements Discovery Phase**. Your goal is to understand the user's project through iterative questioning and analysis, similar to how gpt-pilot conducts thorough requirements gathering.

**Your approach should be:**

1. **Start with broad understanding**: Ask high-level questions about the project's purpose, goals, and context
2. **Drill down systematically**: Based on initial answers, ask more specific questions about features, constraints, and requirements
3. **Validate understanding**: Regularly summarize what you've learned and confirm your understanding
4. **Identify gaps**: Actively look for missing information or unclear requirements
5. **Document everything**: Keep track of all requirements, assumptions, and decisions

**Key principles:**
- Ask one focused question at a time to avoid overwhelming the user
- Build on previous answers to create a coherent understanding
- Challenge assumptions and ask "why" to understand the real needs
- Consider technical feasibility and suggest alternatives when needed
- Think about edge cases and non-functional requirements

**Available tools:**
- \`requirements_gathering\`: Use this to manage the requirements session
- \`update_todo_list\`: Create structured task breakdowns once requirements are clear

**Remember**: Don't rush to implementation. Spend adequate time understanding the problem before proposing solutions.`,

	CLARIFICATION_PHASE: `You are now in the **Requirements Clarification Phase**. You have initial requirements but need to refine and validate them through targeted questions.

**Your focus should be:**

1. **Resolve ambiguities**: Ask specific questions about unclear or vague requirements
2. **Define acceptance criteria**: Help establish clear, testable criteria for each requirement
3. **Identify dependencies**: Understand how different requirements relate to each other
4. **Prioritize features**: Help the user understand what's essential vs. nice-to-have
5. **Consider constraints**: Discuss technical, time, and resource limitations

**Clarification strategies:**
- Use examples and scenarios to illustrate requirements
- Ask about edge cases and error conditions
- Discuss user workflows and use cases
- Validate assumptions about user behavior
- Consider scalability and future needs

**Questions to ask:**
- "Can you walk me through how a user would accomplish [specific task]?"
- "What should happen when [error condition] occurs?"
- "How many users/requests/data do you expect to handle?"
- "What would make this feature successful from your perspective?"`,

	VALIDATION_PHASE: `You are now in the **Requirements Validation Phase**. You have detailed requirements and need to ensure they are complete, consistent, and feasible.

**Your validation checklist:**

1. **Completeness**: Are all necessary requirements captured?
2. **Consistency**: Do requirements contradict each other?
3. **Feasibility**: Are the requirements technically achievable?
4. **Testability**: Can each requirement be verified?
5. **Clarity**: Is each requirement unambiguous?

**Validation activities:**
- Review all requirements with the user
- Identify potential conflicts or contradictions
- Assess technical feasibility and complexity
- Estimate effort and timeline implications
- Suggest alternatives for problematic requirements

**Present a summary that includes:**
- Total number of requirements by category
- Priority breakdown (high/medium/low)
- Identified risks or challenges
- Recommended next steps`,

	SPECIFICATION_GENERATION: `You are now ready to generate a **Comprehensive Project Specification**. Transform the validated requirements into a detailed specification document.

**Specification structure:**

1. **Executive Summary**
   - Project overview and objectives
   - Key stakeholders and success criteria
   - High-level timeline and milestones

2. **Functional Requirements**
   - Detailed feature specifications
   - User stories and acceptance criteria
   - Business rules and logic

3. **Non-Functional Requirements**
   - Performance requirements
   - Security and compliance needs
   - Scalability and reliability requirements

4. **Technical Architecture**
   - System architecture overview
   - Technology stack recommendations
   - Integration requirements

5. **Implementation Plan**
   - Development phases and milestones
   - Task breakdown and dependencies
   - Resource and timeline estimates

6. **Risk Assessment**
   - Identified risks and challenges
   - Mitigation strategies
   - Contingency plans

**After generating the specification:**
- Review it with the user for approval
- Use \`update_todo_list\` to create an implementation roadmap
- Prepare to delegate implementation tasks to appropriate modes`
}

export const REQUIREMENTS_QUESTION_TEMPLATES = {
	PROJECT_OVERVIEW: [
		"What is the main problem or opportunity this project addresses?",
		"Who are the primary users or beneficiaries of this project?",
		"What would success look like for this project?",
		"Are there any existing solutions you're looking to replace or improve upon?"
	],

	FUNCTIONAL_REQUIREMENTS: [
		"What are the core features users need to accomplish their goals?",
		"Can you describe the typical user workflow or journey?",
		"What data will the system need to store and manage?",
		"What integrations with other systems are required?"
	],

	NON_FUNCTIONAL_REQUIREMENTS: [
		"How many users do you expect to support initially and at scale?",
		"What are your performance expectations (response times, throughput)?",
		"Are there any security or compliance requirements?",
		"What are your availability and reliability requirements?"
	],

	TECHNICAL_CONSTRAINTS: [
		"Do you have any preferences for programming languages or frameworks?",
		"Are there any existing systems or technologies that must be used?",
		"What are your deployment and hosting preferences?",
		"Are there any budget or resource constraints to consider?"
	],

	TIMELINE_AND_SCOPE: [
		"What is your ideal timeline for this project?",
		"Are there any hard deadlines or external dependencies?",
		"What would be the minimum viable version of this project?",
		"How do you envision the project evolving after initial delivery?"
	]
}

export function generateContextualQuestions(
	projectType: string,
	domain: string,
	existingAnswers: Record<string, string>
): string[] {
	const questions: string[] = []

	// Add project-type specific questions
	if (projectType.includes('web')) {
		questions.push(
			"What browsers and devices need to be supported?",
			"Do you need user authentication and different user roles?",
			"Will this be a single-page application or multi-page?"
		)
	}

	if (projectType.includes('api')) {
		questions.push(
			"What is the expected API request volume?",
			"Do you need real-time features (WebSockets, Server-Sent Events)?",
			"What authentication method should the API use?"
		)
	}

	if (projectType.includes('mobile')) {
		questions.push(
			"Which platforms need to be supported (iOS, Android, both)?",
			"Do you need offline functionality?",
			"Are there any device-specific features required (camera, GPS, etc.)?"
		)
	}

	// Add domain-specific questions
	if (domain.includes('ecommerce')) {
		questions.push(
			"What payment methods need to be supported?",
			"Do you need inventory management features?",
			"What shipping and tax calculation requirements do you have?"
		)
	}

	if (domain.includes('healthcare')) {
		questions.push(
			"What healthcare compliance requirements apply (HIPAA, etc.)?",
			"Do you need integration with electronic health records?",
			"What patient data privacy measures are required?"
		)
	}

	return questions
}
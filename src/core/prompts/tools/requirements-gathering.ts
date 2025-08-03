export function getRequirementsGatheringDescription(): string {
	return `## requirements_gathering

Use this tool to conduct systematic requirements gathering and analysis, similar to gpt-pilot's iterative approach. This tool helps you understand the user's project through structured questioning and documentation.

**Usage:**
\`\`\`xml
<requirements_gathering>
<action>start_session|add_requirement|ask_clarification|validate_requirements|generate_specification</action>
<session_id>session_id_if_continuing</session_id>
<data>
{
  // Action-specific data structure
}
</data>
</requirements_gathering>
\`\`\`

**Actions:**

1. **start_session** - Begin a new requirements gathering session
   \`\`\`json
   {
     "project_name": "Project Name",
     "description": "Initial project description",
     "project_type": ["web", "api", "mobile"],
     "domain": ["ecommerce", "healthcare", "fintech"]
   }
   \`\`\`

2. **add_requirement** - Add a new requirement to the session
   \`\`\`json
   {
     "category": "functional|non-functional|technical|business",
     "title": "Requirement title",
     "description": "Detailed requirement description",
     "priority": "high|medium|low",
     "acceptance_criteria": ["Criteria 1", "Criteria 2"],
     "dependencies": ["req_id_1", "req_id_2"]
   }
   \`\`\`

3. **ask_clarification** - Request clarification on specific requirements
   \`\`\`json
   {
     "requirement_id": "req_123",
     "questions": [
       "What should happen when the user clicks submit?",
       "How should errors be displayed to the user?"
     ]
   }
   \`\`\`

4. **validate_requirements** - Check requirements for completeness and consistency
   \`\`\`json
   {
     "check_completeness": true,
     "check_conflicts": true,
     "check_feasibility": true
   }
   \`\`\`

5. **generate_specification** - Create a comprehensive project specification
   \`\`\`json
   {
     "include_architecture": true,
     "include_timeline": true,
     "include_risks": true
   }
   \`\`\`

**Best Practices:**
- Start with broad questions and gradually drill down to specifics
- Ask one focused question at a time to avoid overwhelming the user
- Validate your understanding by summarizing what you've learned
- Look for gaps, edge cases, and non-functional requirements
- Document everything systematically for future reference

**Example Workflow:**
1. Start with \`start_session\` to begin requirements gathering
2. Use discovery questions to understand the project scope
3. Add requirements using \`add_requirement\` as you learn more
4. Use \`ask_clarification\` for any unclear or incomplete requirements
5. Validate the complete set with \`validate_requirements\`
6. Generate the final specification with \`generate_specification\`

This tool is essential for the Orchestrator mode to conduct thorough project analysis before delegating implementation tasks to other modes.`
}
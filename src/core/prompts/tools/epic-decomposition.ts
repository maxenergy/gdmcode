export function getEpicDecompositionDescription(): string {
	return `## epic_decomposition

Use this tool to decompose validated requirements into hierarchical epics, tasks, and subtasks using gpt-pilot's structured approach. This tool creates detailed implementation plans with proper task sequencing and dependency management.

**Usage:**
\`\`\`xml
<epic_decomposition>
<action>decompose_requirements|create_implementation_plan|generate_todo_list|analyze_dependencies</action>
<session_id>requirements_session_id</session_id>
<data>
{
  // Action-specific data structure
}
</data>
</epic_decomposition>
\`\`\`

**Actions:**

1. **decompose_requirements** - Break down requirements into epics
   \`\`\`json
   {
     "constraints": ["timeline", "budget", "technical"],
     "preferences": {
       "development_approach": "agile",
       "testing_strategy": "tdd"
     }
   }
   \`\`\`

2. **create_implementation_plan** - Generate detailed implementation phases
   \`\`\`json
   {
     "constraints": ["6 month timeline", "2 developers"],
     "preferences": {
       "phase_size": "2-week sprints",
       "parallel_development": true
     }
   }
   \`\`\`

3. **generate_todo_list** - Convert epics and tasks to actionable todo items
   \`\`\`json
   {
     "include_subtasks": true,
     "assign_modes": true,
     "prioritize": true
   }
   \`\`\`

4. **analyze_dependencies** - Analyze task dependencies and critical path
   \`\`\`json
   {
     "show_critical_path": true,
     "identify_bottlenecks": true,
     "suggest_optimizations": true
   }
   \`\`\`

**Decomposition Hierarchy:**
- **Epic**: Large functional area (e.g., "User Management", "Payment Processing")
- **Task**: Specific implementation work (e.g., "Implement User Registration")
- **Subtask**: Granular development steps (e.g., "Create user model", "Add validation")

**Task Types:**
- **design**: Architecture and planning tasks (assigned to Architect mode)
- **development**: Code implementation tasks (assigned to Code mode)
- **testing**: Quality assurance tasks (assigned to Debug mode)
- **documentation**: Documentation tasks (assigned to Code mode)
- **research**: Investigation tasks (assigned to Ask mode)

**Best Practices:**
- Use after completing requirements gathering with \`requirements_gathering\` tool
- Start with \`decompose_requirements\` to create epic structure
- Use \`create_implementation_plan\` to sequence tasks properly
- Generate todo list to integrate with kilocode's task delegation system
- Analyze dependencies to optimize implementation order

**Example Workflow:**
1. Complete requirements gathering first
2. Decompose requirements into epics
3. Create detailed implementation plan with phases
4. Generate todo list for task delegation
5. Analyze dependencies to optimize execution order
6. Use \`new_task\` tool to delegate specific tasks to appropriate modes

This tool bridges the gap between requirements analysis and implementation, providing the structured breakdown that makes complex projects manageable.`
}
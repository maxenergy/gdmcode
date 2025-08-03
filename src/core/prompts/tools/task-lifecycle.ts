export function getTaskLifecycleDescription(): string {
	return `## task_lifecycle

Use this tool to monitor and manage task lifecycle and workflow coordination. This tool provides visibility into task execution, delegation chains, and workflow status.

**Usage:**
\`\`\`xml
<task_lifecycle>
<action>show_current_workflow|show_task_history|show_active_chains|show_task_summary</action>
<task_id>optional_task_id</task_id>
</task_lifecycle>
\`\`\`

**Actions:**

1. **show_current_workflow** - Display the current workflow status and task hierarchy
   - Shows the complete task chain from root to current task
   - Displays execution status and timing information
   - Provides workflow visualization with task relationships

2. **show_task_history** - Show detailed lifecycle events for a specific task
   - Lists all lifecycle events (created, started, paused, completed, etc.)
   - Shows timestamps, modes, and event metadata
   - Useful for debugging task execution issues

3. **show_active_chains** - Display all currently active task chains
   - Shows all ongoing workflows and their status
   - Provides overview of system-wide task activity
   - Helps identify bottlenecks or stuck tasks

4. **show_task_summary** - Generate a comprehensive summary for a task
   - Combines lifecycle events with context information
   - Shows requirements, dependencies, and results
   - Provides quick overview of task status and outcomes

**Parameters:**
- **task_id** (optional): Specific task ID to query. If omitted, uses current task.

**Use Cases:**
- **Workflow Monitoring**: Track progress of complex multi-mode workflows
- **Debugging**: Investigate task failures or unexpected behavior
- **Coordination**: Understand task dependencies and execution order
- **Reporting**: Generate status reports for ongoing work

**Example Usage:**
\`\`\`xml
<!-- Show current workflow status -->
<task_lifecycle>
<action>show_current_workflow</action>
</task_lifecycle>

<!-- Show history for specific task -->
<task_lifecycle>
<action>show_task_history</action>
<task_id>task_123</task_id>
</task_lifecycle>

<!-- Show all active workflows -->
<task_lifecycle>
<action>show_active_chains</action>
</task_lifecycle>
\`\`\`

This tool is essential for the Orchestrator mode to maintain visibility and control over complex multi-mode workflows, ensuring proper coordination and timely completion of delegated tasks.`
}
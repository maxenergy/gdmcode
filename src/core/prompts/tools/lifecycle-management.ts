export function getLifecycleManagementDescription(): string {
	return `## lifecycle_management

Use this tool to manage workflow contexts, mode states, and lifecycle events across complex multi-mode workflows. This tool provides comprehensive lifecycle management capabilities for coordinating sophisticated development workflows.

**Usage:**
\`\`\`xml
<lifecycle_management>
<action>create_workflow|update_workflow_status|get_workflow_progress|manage_shared_data|transition_mode_state|get_lifecycle_metrics|subscribe_to_events|get_event_history</action>
<data>
{
  // Action-specific data structure
}
</data>
</lifecycle_management>
\`\`\`

**Actions:**

1. **create_workflow** - Create a new workflow context for multi-mode coordination
   \`\`\`json
   {
     "name": "Feature Development Workflow",
     "description": "Complete feature development from requirements to deployment",
     "metadata": {
       "projectName": "MyProject",
       "priority": "high",
       "tags": ["feature", "development"]
     }
   }
   \`\`\`

2. **update_workflow_status** - Update the status of a mode within a workflow
   \`\`\`json
   {
     "workflowId": "wf_123",
     "taskId": "task_456",
     "status": "completed",
     "outputs": {
       "result": "Implementation completed successfully",
       "artifacts": ["src/feature.ts", "tests/feature.test.ts"]
     }
   }
   \`\`\`

3. **get_workflow_progress** - Get detailed progress information for a workflow
   \`\`\`json
   {
     "workflowId": "wf_123"
   }
   \`\`\`

4. **manage_shared_data** - Manage shared data across modes in a workflow
   \`\`\`json
   {
     "workflowId": "wf_123",
     "operation": "set|get|set_global|get_global",
     "key": "requirements",
     "value": ["req1", "req2", "req3"]
   }
   \`\`\`

5. **transition_mode_state** - Manually transition a mode to a new state
   \`\`\`json
   {
     "taskId": "task_456",
     "newState": "running|paused|completed|failed",
     "trigger": "manual_transition",
     "metadata": {
       "reason": "User requested pause",
       "timestamp": "2024-01-01T12:00:00Z"
     }
   }
   \`\`\`

6. **get_lifecycle_metrics** - Get system-wide lifecycle metrics and statistics
   \`\`\`json
   {}
   \`\`\`

7. **subscribe_to_events** - Subscribe to lifecycle events for monitoring
   \`\`\`json
   {
     "eventType": "lifecycle:state_changed",
     "filter": {
       "taskId": "task_456"
     }
   }
   \`\`\`

8. **get_event_history** - Retrieve historical lifecycle events
   \`\`\`json
   {
     "eventType": "lifecycle:task_completed",
     "source": "system",
     "limit": 10
   }
   \`\`\`

**Workflow States:**
- **created**: Workflow has been initialized
- **planning**: Requirements and planning phase
- **in_progress**: Active development in progress
- **paused**: Workflow temporarily paused
- **completed**: All modes completed successfully
- **failed**: Workflow failed due to errors
- **cancelled**: Workflow was cancelled by user

**Mode States:**
- **created**: Mode instance created
- **initializing**: Mode is being initialized
- **ready**: Mode is ready to execute
- **running**: Mode is actively executing
- **paused**: Mode execution is paused
- **waiting**: Mode is waiting for dependencies
- **completed**: Mode completed successfully
- **failed**: Mode execution failed
- **terminated**: Mode was terminated

**Shared Data Operations:**
- **set**: Set shared data accessible to all modes
- **get**: Retrieve shared data
- **set_global**: Set global context data
- **get_global**: Retrieve global context data

**Best Practices:**
- Create workflows at the beginning of complex multi-mode tasks
- Update workflow status as modes complete to maintain accurate progress tracking
- Use shared data to pass information between modes
- Monitor lifecycle events for debugging and optimization
- Transition mode states manually when automatic transitions aren't sufficient

**Example Workflow:**
1. Create workflow with \`create_workflow\`
2. Add modes to workflow as tasks are delegated
3. Update mode status as tasks complete with \`update_workflow_status\`
4. Use \`manage_shared_data\` to share results between modes
5. Monitor progress with \`get_workflow_progress\`
6. Get final metrics with \`get_lifecycle_metrics\`

This tool is essential for the Orchestrator mode to maintain comprehensive control and visibility over complex multi-mode development workflows.`
}
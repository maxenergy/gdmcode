export function getCoordinationDescription(): string {
	return `## coordination

Use this tool to manage advanced mode coordination, task chains, dependency resolution, and workflow patterns. This tool provides sophisticated coordination capabilities for complex multi-mode workflows.

**Usage:**
\`\`\`xml
<coordination>
<action>register_endpoint|send_message|create_task_chain|add_dependency|resolve_dependencies|execute_pattern|get_pattern_recommendations|get_coordination_status</action>
<data>
{
  // Action-specific data structure
}
</data>
</coordination>
\`\`\`

**Actions:**

1. **register_endpoint** - Register a mode endpoint for coordination
   \`\`\`json
   {
     "modeSlug": "architect",
     "capabilities": ["planning", "design", "analysis"]
   }
   \`\`\`

2. **send_message** - Send a message between mode endpoints
   \`\`\`json
   {
     "from": "task_123",
     "to": "task_456",
     "type": "task_request",
     "payload": {
       "message": "Please analyze these requirements",
       "data": {"requirements": ["req1", "req2"]}
     },
     "priority": "high",
     "correlationId": "workflow_789"
   }
   \`\`\`

3. **create_task_chain** - Create a coordinated task execution chain
   \`\`\`json
   {
     "name": "Feature Development Chain",
     "description": "Complete feature development workflow",
     "strategy": "sequential",
     "nodes": [
       {
         "taskId": "task_1",
         "modeSlug": "architect",
         "dependencies": [],
         "inputs": {"requirements": "..."},
         "estimatedDuration": 1800000
       },
       {
         "taskId": "task_2",
         "modeSlug": "code",
         "dependencies": ["task_1"],
         "inputs": {},
         "estimatedDuration": 3600000
       }
     ]
   }
   \`\`\`

4. **add_dependency** - Add a dependency between tasks
   \`\`\`json
   {
     "sourceTaskId": "task_1",
     "targetTaskId": "task_2",
     "type": "finish_to_start",
     "condition": "source.status === 'completed'",
     "dataTransfer": {
       "sourceOutputKey": "design",
       "targetInputKey": "specification"
     }
   }
   \`\`\`

5. **resolve_dependencies** - Resolve task dependencies and find ready tasks
   \`\`\`json
   {
     "tasks": [
       {
         "taskId": "task_1",
         "modeSlug": "architect",
         "status": "completed",
         "dependencies": []
       },
       {
         "taskId": "task_2",
         "modeSlug": "code",
         "status": "pending",
         "dependencies": ["task_1"]
       }
     ]
   }
   \`\`\`

6. **execute_pattern** - Execute a predefined workflow pattern
   \`\`\`json
   {
     "patternId": "feature-development",
     "name": "User Authentication Feature",
     "parameters": {
       "feature_name": "user-auth",
       "priority": "high"
     },
     "context": {
       "projectType": "web",
       "framework": "react"
     }
   }
   \`\`\`

7. **get_pattern_recommendations** - Get workflow pattern recommendations
   \`\`\`json
   {
     "projectType": "web",
     "requirements": ["authentication", "database", "api"],
     "constraints": ["time_limited", "small_team"],
     "preferences": {
       "testing_approach": "tdd",
       "deployment": "automated"
     }
   }
   \`\`\`

8. **get_coordination_status** - Get overall coordination system status
   \`\`\`json
   {}
   \`\`\`

**Message Types:**
- **task_request**: Request task execution
- **task_response**: Response to task request
- **status_update**: Status change notification
- **data_share**: Share data between modes
- **coordination**: Coordination messages
- **error**: Error notifications

**Dependency Types:**
- **finish_to_start**: Target starts after source finishes
- **start_to_start**: Target starts when source starts
- **data_dependency**: Target needs data from source
- **resource_dependency**: Target needs resource from source
- **conditional_dependency**: Target depends on condition

**Execution Strategies:**
- **sequential**: Execute tasks one after another
- **parallel**: Execute tasks simultaneously
- **conditional**: Execute based on conditions
- **adaptive**: Choose strategy based on context

**Built-in Workflow Patterns:**
- **feature-development**: Complete feature development workflow
- **bug-fix**: Systematic bug investigation and resolution
- **testing**: Comprehensive testing workflow
- **deployment**: Deployment and release workflow

**Best Practices:**
- Register endpoints before sending messages
- Use appropriate message priorities for different scenarios
- Create task chains for complex multi-step workflows
- Add dependencies to ensure proper execution order
- Use workflow patterns for common development scenarios
- Monitor coordination status regularly

**Example Workflow:**
1. Register mode endpoints with \`register_endpoint\`
2. Create task chain with \`create_task_chain\`
3. Add dependencies with \`add_dependency\`
4. Resolve dependencies with \`resolve_dependencies\`
5. Execute workflow pattern with \`execute_pattern\`
6. Monitor progress with \`get_coordination_status\`

This tool is essential for the Orchestrator mode to manage sophisticated multi-mode coordination and ensure efficient workflow execution.`
}
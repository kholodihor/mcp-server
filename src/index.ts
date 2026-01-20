import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { McpAgent } from "agents/mcp";
import { z } from "zod";
import { createProject, createTodo, getProjectById, getTodosByProjectId, getAllProjects, getAllTodos, deleteProject, deleteTodo, updateTodoStatus, updateTodoPriority, updateProject, updateTodoTitle, getTodosByStatus, getTodosByPriority, getTodosByProjectAndStatus, getTodosByProjectAndPriority, Env } from "./storage.js";

// Define our MCP agent with tools
export class MyMCP extends McpAgent<Env> {
	server = new McpServer({
		name: "Cold`s MCP Server",
		version: "1.0.0",
	});

	async init() {
		this.server.registerTool("project-management", {
			description: "Manage projects and their associated tasks.",
			inputSchema: z.object({
				action: z.enum(["create-project", "list-projects", "create-todo", "list-todos", "delete-project", "delete-todo", "update-todo-status", "update-todo-priority", "update-project", "update-todo-title", "list-todos-by-status", "list-todos-by-priority", "list-todos-by-project-and-status", "list-todos-by-project-and-priority"]),
				projectId: z.string().uuid().optional(),
				projectName: z.string().min(1).max(100).optional(),
				projectDescription: z.string().max(500).optional(),
				todoId: z.string().uuid().optional(),
				todoTitle: z.string().min(1).max(200).optional(),
				todoStatus: z.enum(["pending", "in-progress", "completed"]).optional(),
				todoPriority: z.enum(['low', 'medium', 'high']).optional(),
				todoDueDate: z.string().optional(),
			}),
		}, async (args) => {
			try {
				switch (args.action) {
					case "create-project": {
						if (!args.projectName) {
							return {
								content: [{
									type: "text",
									text: "Error: projectName is required for create-project action"
								}]
							};
						}
						
						const project = await createProject(this.env, args.projectName, args.projectDescription);
						return {
							content: [{
								type: "text",
								text: `Project created successfully:\n\n${JSON.stringify(project, null, 2)}`
							}]
						};
					}
					
					case "list-projects": {
						const projectList = await getAllProjects(this.env);
						if (projectList.length === 0) {
							return {
								content: [{
									type: "text",
									text: "No projects found. Create a project first!"
								}]
							};
						}
						
						const formattedList = projectList.map(project => 
							`ID: ${project.id}\nName: ${project.name}\nDescription: ${project.description || 'No description'}\nCreated: ${project.createdAt}\n`
						).join('\n');
						
						return {
							content: [{
								type: "text",
								text: `Projects (${projectList.length}):\n\n${formattedList}`
							}]
						};
					}
					
					case "create-todo": {
						if (!args.projectId || !args.todoTitle) {
							return {
								content: [{
									type: "text",
									text: "Error: projectId and todoTitle are required for create-todo action"
								}]
							};
						}
						
						const project = await getProjectById(this.env, args.projectId);
						if (!project) {
							return {
								content: [{
									type: "text",
									text: `Error: Project with ID ${args.projectId} not found`
								}]
							};
						}
						
						const todo = await createTodo(this.env, args.projectId, args.todoTitle, args.todoPriority, args.todoDueDate);
						return {
							content: [{
								type: "text",
								text: `Todo created successfully for project "${project.name}":\n\n${JSON.stringify(todo, null, 2)}`
							}]
						};
					}
					
					case "list-todos": {
						if (!args.projectId) {
							// List all todos across all projects
							const allTodos = await getAllTodos(this.env);
							if (allTodos.length === 0) {
								return {
									content: [{
										type: "text",
										text: "No todos found. Create a todo first!"
									}]
								};
							}
							
							const formattedList = await Promise.all(allTodos.map(async (todo) => {
								const project = await getProjectById(this.env, todo.projectId);
								return `ID: ${todo.id}\nProject: ${project?.name || 'Unknown'}\nTitle: ${todo.title}\nStatus: ${todo.status}\nPriority: ${todo.priority}\nDue Date: ${todo.dueDate || 'Not set'}\nCreated: ${todo.createdAt}\n`;
							}));
							
							return {
								content: [{
									type: "text",
									text: `All Todos (${allTodos.length}):\n\n${formattedList.join('\n')}`
								}]
							};
						} else {
							// List todos for specific project
							const project = await getProjectById(this.env, args.projectId);
							if (!project) {
								return {
									content: [{
										type: "text",
										text: `Error: Project with ID ${args.projectId} not found`
									}]
								};
							}
							
							const projectTodos = await getTodosByProjectId(this.env, args.projectId);
							if (projectTodos.length === 0) {
								return {
									content: [{
										type: "text",
										text: `No todos found for project "${project.name}". Create a todo first!`
									}]
								};
							}
							
							const formattedList = projectTodos.map(todo => 
								`ID: ${todo.id}\nTitle: ${todo.title}\nStatus: ${todo.status}\nPriority: ${todo.priority}\nDue Date: ${todo.dueDate || 'Not set'}\nCreated: ${todo.createdAt}\n`
							).join('\n');
							
							return {
								content: [{
									type: "text",
									text: `Todos for project "${project.name}" (${projectTodos.length}):\n\n${formattedList}`
								}]
							};
						}
					}
					
					case "delete-project": {
						if (!args.projectId) {
							return {
								content: [{
									type: "text",
									text: "Error: projectId is required for delete-project action"
								}]
							};
						}
						
						const project = await getProjectById(this.env, args.projectId);
						if (!project) {
							return {
								content: [{
									type: "text",
									text: `Error: Project with ID ${args.projectId} not found`
								}]
							};
						}
						
						await deleteProject(this.env, args.projectId);
						return {
							content: [{
								type: "text",
								text: `Project "${project.name}" and all its todos have been deleted successfully.`
							}]
						};
					}
					
					case "delete-todo": {
						if (!args.todoId) {
							return {
								content: [{
									type: "text",
									text: "Error: todoId is required for delete-todo action"
								}]
							};
						}
						
						// Get all todos to find the one to delete (for confirmation message)
						const allTodos = await getAllTodos(this.env);
						const todoToDelete = allTodos.find(todo => todo.id === args.todoId);
						
						if (!todoToDelete) {
							return {
								content: [{
									type: "text",
									text: `Error: Todo with ID ${args.todoId} not found`
								}]
							};
						}
						
						await deleteTodo(this.env, args.todoId);
						return {
							content: [{
								type: "text",
								text: `Todo "${todoToDelete.title}" has been deleted successfully.`
							}]
						};
					}
					
					case "update-todo-status": {
						if (!args.todoId || !args.todoStatus) {
							return {
								content: [{
									type: "text",
									text: "Error: todoId and todoStatus are required for update-todo-status action"
								}]
							};
						}
						
						const updatedTodo = await updateTodoStatus(this.env, args.todoId, args.todoStatus);
						if (!updatedTodo) {
							return {
								content: [{
									type: "text",
									text: `Error: Todo with ID ${args.todoId} not found`
								}]
							};
						}
						
						return {
							content: [{
								type: "text",
								text: `Todo status updated successfully:\n\n${JSON.stringify(updatedTodo, null, 2)}`
							}]
						};
					}
					
					case "update-todo-priority": {
						if (!args.todoId || !args.todoPriority) {
							return {
								content: [{
									type: "text",
									text: "Error: todoId and todoPriority are required for update-todo-priority action"
								}]
							};
						}
						
						const updatedTodo = await updateTodoPriority(this.env, args.todoId, args.todoPriority);
						if (!updatedTodo) {
							return {
								content: [{
									type: "text",
									text: `Error: Todo with ID ${args.todoId} not found`
								}]
							};
						}
						
						return {
							content: [{
								type: "text",
								text: `Todo priority updated successfully:\n\n${JSON.stringify(updatedTodo, null, 2)}`
							}]
						};
					}
					
					case "update-project": {
						if (!args.projectId) {
							return {
								content: [{
									type: "text",
									text: "Error: projectId is required for update-project action"
								}]
							};
						}
						
						if (!args.projectName && !args.projectDescription) {
							return {
								content: [{
									type: "text",
									text: "Error: At least one of projectName or projectDescription must be provided for update-project action"
								}]
							};
						}
						
						const updatedProject = await updateProject(this.env, args.projectId, args.projectName, args.projectDescription);
						if (!updatedProject) {
							return {
								content: [{
									type: "text",
									text: `Error: Project with ID ${args.projectId} not found`
								}]
							};
						}
						
						return {
							content: [{
								type: "text",
								text: `Project updated successfully:\n\n${JSON.stringify(updatedProject, null, 2)}`
							}]
						};
					}
					
					case "update-todo-title": {
						if (!args.todoId || !args.todoTitle) {
							return {
								content: [{
									type: "text",
									text: "Error: todoId and todoTitle are required for update-todo-title action"
								}]
							};
						}
						
						const updatedTodo = await updateTodoTitle(this.env, args.todoId, args.todoTitle);
						if (!updatedTodo) {
							return {
								content: [{
									type: "text",
									text: `Error: Todo with ID ${args.todoId} not found`
								}]
							};
						}
						
						return {
							content: [{
								type: "text",
								text: `Todo title updated successfully:\n\n${JSON.stringify(updatedTodo, null, 2)}`
							}]
						};
					}
					
					case "list-todos-by-status": {
						if (!args.todoStatus) {
							return {
								content: [{
									type: "text",
									text: "Error: todoStatus is required for list-todos-by-status action"
								}]
							};
						}
						
						const todos = await getTodosByStatus(this.env, args.todoStatus);
						if (todos.length === 0) {
							return {
								content: [{
									type: "text",
									text: `No todos found with status "${args.todoStatus}"`
								}]
							};
						}
						
						const formattedList = await Promise.all(todos.map(async (todo) => {
							const project = await getProjectById(this.env, todo.projectId);
							return `ID: ${todo.id}\nProject: ${project?.name || 'Unknown'}\nTitle: ${todo.title}\nStatus: ${todo.status}\nPriority: ${todo.priority}\nDue Date: ${todo.dueDate || 'Not set'}\nCreated: ${todo.createdAt}\n`;
						}));
						
						return {
							content: [{
								type: "text",
								text: `Todos with status "${args.todoStatus}" (${todos.length}):\n\n${formattedList.join('\n')}`
							}]
						};
					}
					
					case "list-todos-by-priority": {
						if (!args.todoPriority) {
							return {
								content: [{
									type: "text",
									text: "Error: todoPriority is required for list-todos-by-priority action"
								}]
							};
						}
						
						const todos = await getTodosByPriority(this.env, args.todoPriority);
						if (todos.length === 0) {
							return {
								content: [{
									type: "text",
									text: `No todos found with priority "${args.todoPriority}"`
								}]
							};
						}
						
						const formattedList = await Promise.all(todos.map(async (todo) => {
							const project = await getProjectById(this.env, todo.projectId);
							return `ID: ${todo.id}\nProject: ${project?.name || 'Unknown'}\nTitle: ${todo.title}\nStatus: ${todo.status}\nPriority: ${todo.priority}\nDue Date: ${todo.dueDate || 'Not set'}\nCreated: ${todo.createdAt}\n`;
						}));
						
						return {
							content: [{
								type: "text",
								text: `Todos with priority "${args.todoPriority}" (${todos.length}):\n\n${formattedList.join('\n')}`
							}]
						};
					}
					
					case "list-todos-by-project-and-status": {
						if (!args.projectId || !args.todoStatus) {
							return {
								content: [{
									type: "text",
									text: "Error: projectId and todoStatus are required for list-todos-by-project-and-status action"
								}]
							};
						}
						
						const project = await getProjectById(this.env, args.projectId);
						if (!project) {
							return {
								content: [{
									type: "text",
									text: `Error: Project with ID ${args.projectId} not found`
								}]
							};
						}
						
						const todos = await getTodosByProjectAndStatus(this.env, args.projectId, args.todoStatus);
						if (todos.length === 0) {
							return {
								content: [{
									type: "text",
									text: `No todos found for project "${project.name}" with status "${args.todoStatus}"`
								}]
							};
						}
						
						const formattedList = todos.map(todo => 
							`ID: ${todo.id}\nTitle: ${todo.title}\nStatus: ${todo.status}\nPriority: ${todo.priority}\nDue Date: ${todo.dueDate || 'Not set'}\nCreated: ${todo.createdAt}\n`
						).join('\n');
						
						return {
							content: [{
								type: "text",
								text: `Todos for project "${project.name}" with status "${args.todoStatus}" (${todos.length}):\n\n${formattedList}`
							}]
						};
					}
					
					case "list-todos-by-project-and-priority": {
						if (!args.projectId || !args.todoPriority) {
							return {
								content: [{
									type: "text",
									text: "Error: projectId and todoPriority are required for list-todos-by-project-and-priority action"
								}]
							};
						}
						
						const project = await getProjectById(this.env, args.projectId);
						if (!project) {
							return {
								content: [{
									type: "text",
									text: `Error: Project with ID ${args.projectId} not found`
								}]
							};
						}
						
						const todos = await getTodosByProjectAndPriority(this.env, args.projectId, args.todoPriority);
						if (todos.length === 0) {
							return {
								content: [{
									type: "text",
									text: `No todos found for project "${project.name}" with priority "${args.todoPriority}"`
								}]
							};
						}
						
						const formattedList = todos.map(todo => 
							`ID: ${todo.id}\nTitle: ${todo.title}\nStatus: ${todo.status}\nPriority: ${todo.priority}\nDue Date: ${todo.dueDate || 'Not set'}\nCreated: ${todo.createdAt}\n`
						).join('\n');
						
						return {
							content: [{
								type: "text",
								text: `Todos for project "${project.name}" with priority "${args.todoPriority}" (${todos.length}):\n\n${formattedList}`
							}]
						};
					}
					
					default:
						return {
							content: [{
								type: "text",
								text: `Error: Unknown action "${args.action}". Available actions: create-project, list-projects, create-todo, list-todos, delete-project, delete-todo, update-todo-status, update-todo-priority, update-project, update-todo-title, list-todos-by-status, list-todos-by-priority, list-todos-by-project-and-status, list-todos-by-project-and-priority`
							}]
						};
				}
			} catch (error) {
				return {
					content: [{
						type: "text",
						text: `Error: ${error instanceof Error ? error.message : 'Unknown error occurred'}`
					}]
				};
			}
		});
	}
}

export default {
			fetch(request: Request, env: Env, ctx: ExecutionContext) {
				const url = new URL(request.url);

				if (url.pathname === "/sse" || url.pathname === "/sse/message") {
					return MyMCP.serveSSE("/sse").fetch(request, env, ctx);
				}

				if (url.pathname === "/mcp") {
					return MyMCP.serve("/mcp").fetch(request, env, ctx);
				}

				return new Response("Not found", { status: 404 });
			},
		};

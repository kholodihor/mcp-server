import { randomUUID } from "crypto";

// Cloudflare KV namespace interface
interface Env extends Cloudflare.Env {
	PROJECTS_KV: KVNamespace;
	TODOS_KV: KVNamespace;
}

interface Project {
	id: string;
	name: string;
	description?: string;
	createdAt: string;
	updatedAt: string;
}

interface Todo {
	id: string;
	projectId: string;
	title: string;
	status: "pending" | "in-progress" | "completed";
	priority: 'low' | 'medium' | 'high';
	dueDate?: string;
	createdAt: string;
	updatedAt: string;
}

// KV storage helper functions
function getCurrentTimestamp(): string {
	return new Date().toISOString();
}

export async function createProject(env: Env, name: string, description?: string): Promise<Project> {
	const now = getCurrentTimestamp();
	const project: Project = {
		id: randomUUID(),
		name,
		description,
		createdAt: now,
		updatedAt: now,
	};
	
	await env.PROJECTS_KV.put(project.id, JSON.stringify(project));
	return project;
}

export async function createTodo(env: Env, projectId: string, title: string, priority: 'low' | 'medium' | 'high' = 'medium', dueDate?: string): Promise<Todo> {
	const now = getCurrentTimestamp();
	const todo: Todo = {
		id: randomUUID(),
		projectId,
		title,
		status: "pending",
		priority,
		dueDate,
		createdAt: now,
		updatedAt: now,
	};
	
	await env.TODOS_KV.put(todo.id, JSON.stringify(todo));
	return todo;
}

export async function getProjectById(env: Env, id: string): Promise<Project | undefined> {
	const projectData = await env.PROJECTS_KV.get(id);
	if (!projectData) return undefined;
	
	try {
		return JSON.parse(projectData) as Project;
	} catch {
		return undefined;
	}
}

export async function getTodosByProjectId(env: Env, projectId: string): Promise<Todo[]> {
	const list = await env.TODOS_KV.list();
	const todoPromises = list.keys.map(async (key) => {
		const todoData = await env.TODOS_KV.get(key.name);
		if (!todoData) return null;
		
		try {
			const todo = JSON.parse(todoData) as Todo;
			return todo.projectId === projectId ? todo : null;
		} catch {
			return null;
		}
	});
	
	const todos = await Promise.all(todoPromises);
	return todos.filter((todo): todo is Todo => todo !== null);
}

export async function getAllProjects(env: Env): Promise<Project[]> {
	const list = await env.PROJECTS_KV.list();
	const projectPromises = list.keys.map(async (key) => {
		const projectData = await env.PROJECTS_KV.get(key.name);
		if (!projectData) return null;
		
		try {
			return JSON.parse(projectData) as Project;
		} catch {
			return null;
		}
	});
	
	const projects = await Promise.all(projectPromises);
	return projects.filter((project): project is Project => project !== null);
}

export async function getAllTodos(env: Env): Promise<Todo[]> {
	const list = await env.TODOS_KV.list();
	const todoPromises = list.keys.map(async (key) => {
		const todoData = await env.TODOS_KV.get(key.name);
		if (!todoData) return null;
		
		try {
			return JSON.parse(todoData) as Todo;
		} catch {
			return null;
		}
	});
	
	const todos = await Promise.all(todoPromises);
	return todos.filter((todo): todo is Todo => todo !== null);
}

export async function deleteProject(env: Env, projectId: string): Promise<boolean> {
	// First, delete all todos associated with this project
	const projectTodos = await getTodosByProjectId(env, projectId);
	const deleteTodoPromises = projectTodos.map(async (todo) => {
		await env.TODOS_KV.delete(todo.id);
	});
	await Promise.all(deleteTodoPromises);
	
	// Then delete the project
	await env.PROJECTS_KV.delete(projectId);
	return true;
}

export async function deleteTodo(env: Env, todoId: string): Promise<boolean> {
	await env.TODOS_KV.delete(todoId);
	return true;
}

export async function updateTodoStatus(env: Env, todoId: string, status: "pending" | "in-progress" | "completed"): Promise<Todo | undefined> {
	const todoData = await env.TODOS_KV.get(todoId);
	if (!todoData) return undefined;
	
	try {
		const todo = JSON.parse(todoData) as Todo;
		todo.status = status;
		todo.updatedAt = getCurrentTimestamp();
		
		await env.TODOS_KV.put(todoId, JSON.stringify(todo));
		return todo;
	} catch {
		return undefined;
	}
}

export async function updateTodoPriority(env: Env, todoId: string, priority: 'low' | 'medium' | 'high'): Promise<Todo | undefined> {
	const todoData = await env.TODOS_KV.get(todoId);
	if (!todoData) return undefined;
	
	try {
		const todo = JSON.parse(todoData) as Todo;
		todo.priority = priority;
		todo.updatedAt = getCurrentTimestamp();
		
		await env.TODOS_KV.put(todoId, JSON.stringify(todo));
		return todo;
	} catch {
		return undefined;
	}
}

export async function updateProject(env: Env, projectId: string, name?: string, description?: string): Promise<Project | undefined> {
	const projectData = await env.PROJECTS_KV.get(projectId);
	if (!projectData) return undefined;
	
	try {
		const project = JSON.parse(projectData) as Project;
		if (name !== undefined) project.name = name;
		if (description !== undefined) project.description = description;
		project.updatedAt = getCurrentTimestamp();
		
		await env.PROJECTS_KV.put(projectId, JSON.stringify(project));
		return project;
	} catch {
		return undefined;
	}
}

export async function updateTodoTitle(env: Env, todoId: string, title: string): Promise<Todo | undefined> {
	const todoData = await env.TODOS_KV.get(todoId);
	if (!todoData) return undefined;
	
	try {
		const todo = JSON.parse(todoData) as Todo;
		todo.title = title;
		todo.updatedAt = getCurrentTimestamp();
		
		await env.TODOS_KV.put(todoId, JSON.stringify(todo));
		return todo;
	} catch {
		return undefined;
	}
}

export async function getTodosByStatus(env: Env, status: "pending" | "in-progress" | "completed"): Promise<Todo[]> {
	const list = await env.TODOS_KV.list();
	const todoPromises = list.keys.map(async (key) => {
		const todoData = await env.TODOS_KV.get(key.name);
		if (!todoData) return null;
		
		try {
			const todo = JSON.parse(todoData) as Todo;
			return todo.status === status ? todo : null;
		} catch {
			return null;
		}
	});
	
	const todos = await Promise.all(todoPromises);
	return todos.filter((todo): todo is Todo => todo !== null);
}

export async function getTodosByPriority(env: Env, priority: 'low' | 'medium' | 'high'): Promise<Todo[]> {
	const list = await env.TODOS_KV.list();
	const todoPromises = list.keys.map(async (key) => {
		const todoData = await env.TODOS_KV.get(key.name);
		if (!todoData) return null;
		
		try {
			const todo = JSON.parse(todoData) as Todo;
			return todo.priority === priority ? todo : null;
		} catch {
			return null;
		}
	});
	
	const todos = await Promise.all(todoPromises);
	return todos.filter((todo): todo is Todo => todo !== null);
}

export async function getTodosByProjectAndStatus(env: Env, projectId: string, status: "pending" | "in-progress" | "completed"): Promise<Todo[]> {
	const list = await env.TODOS_KV.list();
	const todoPromises = list.keys.map(async (key) => {
		const todoData = await env.TODOS_KV.get(key.name);
		if (!todoData) return null;
		
		try {
			const todo = JSON.parse(todoData) as Todo;
			return todo.projectId === projectId && todo.status === status ? todo : null;
		} catch {
			return null;
		}
	});
	
	const todos = await Promise.all(todoPromises);
	return todos.filter((todo): todo is Todo => todo !== null);
}

export async function getTodosByProjectAndPriority(env: Env, projectId: string, priority: 'low' | 'medium' | 'high'): Promise<Todo[]> {
	const list = await env.TODOS_KV.list();
	const todoPromises = list.keys.map(async (key) => {
		const todoData = await env.TODOS_KV.get(key.name);
		if (!todoData) return null;
		
		try {
			const todo = JSON.parse(todoData) as Todo;
			return todo.projectId === projectId && todo.priority === priority ? todo : null;
		} catch {
			return null;
		}
	});
	
	const todos = await Promise.all(todoPromises);
	return todos.filter((todo): todo is Todo => todo !== null);
}

export type { Env, Project, Todo };

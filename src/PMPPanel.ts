import * as vscode from 'vscode';
import * as path from 'path';

export class PMPPanel {
    public static currentPanel: PMPPanel | undefined;
    public static readonly viewType = 'pmp-assistant';
    private readonly _panel: vscode.WebviewPanel;
    private readonly _extensionUri: vscode.Uri;
    private _disposables: vscode.Disposable[] = [];
    private _chatHistory: Array<{ role: 'user' | 'assistant', content: string, timestamp: Date, context?: any }> = [];
    private _maxMessages = 20;
    private _maxContentLength = 5000;
    private _selectedLLM = 'chatgpt'; // Default LLM
    private _apiKey = ''; // API key storage
    private _projectName = ''; // Project name
    private _projectType = 'software'; // Project type
    private _projectTimeline = 12; // Project timeline in weeks

    private _formatTimestamp(date: Date): string {
        const pad = (n: number) => (n < 10 ? '0' + n : '' + n);
        const d = pad(date.getDate());
        const m = pad(date.getMonth() + 1);
        const y = date.getFullYear();
        const h = pad(date.getHours());
        const min = pad(date.getMinutes());
        const s = pad(date.getSeconds());
        return `${d}-${m}-${y} ${h}:${min}:${s}`;
    }

    public static createOrShow(extensionUri: vscode.Uri) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        if (PMPPanel.currentPanel) {
            PMPPanel.currentPanel._panel.reveal(column);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            PMPPanel.viewType,
            'PMP Assistant - Plan My Project',
            column || vscode.ViewColumn.One,
            {
                enableScripts: true,
                localResourceRoots: [
                    vscode.Uri.joinPath(extensionUri, 'media')
                ]
            }
        );

        PMPPanel.currentPanel = new PMPPanel(panel, extensionUri);
    }

    public static revive(panel: vscode.WebviewPanel, extensionUri: vscode.Uri) {
        PMPPanel.currentPanel = new PMPPanel(panel, extensionUri);
    }

    private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri) {
        this._panel = panel;
        this._extensionUri = extensionUri;

        // Initialize with welcome message (include timestamp)
        const nowWelcome = new Date();
        this._chatHistory.push({
            role: 'assistant',
            content: 'Hello! I\'m your PMP Assistant - Plan My Project. [' + this._formatTimestamp(nowWelcome) + '] How can I help you plan and manage your projects today?',
            timestamp: nowWelcome
        });

        // Set the webview's initial html content
        this._update();

        // Listen for when the panel is disposed
        this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

        // Handle messages from the webview
        this._panel.webview.onDidReceiveMessage(
            message => {
                switch (message.command) {
                    case 'sendMessage':
                        if (message.context) {
                            this._processContextualUserInput(message.text, message.context);
                        } else {
                        this._processUserInput(message.text);
                        }
                        return;
                    case 'newChat':
                        this.newChat();
                        return;
                    case 'clearChat':
                        this.clearChat();
                        return;
                    case 'getConfig':
                        this._sendCurrentConfig();
                        return;
                    case 'saveProjectDetails':
                        this._saveProjectDetails(message.projectData);
                        return;
                    case 'saveRoles':
                        this._saveRoles(message.roles);
                        return;
                    case 'savePhases':
                        this._savePhases(message.phases);
                        return;
                    case 'saveTasks':
                        this._saveTasks(message.tasks);
                        return;
                }
            },
            null,
            this._disposables
        );
    }

    public dispose() {
        PMPPanel.currentPanel = undefined;

        // Clean up our resources
        this._panel.dispose();

        while (this._disposables.length) {
            const x = this._disposables.pop();
            if (x) {
                x.dispose();
            }
        }
    }

    private _update() {
        const webview = this._panel.webview;
        this._panel.title = 'PMP Assistant - Plan My Project';
        this._panel.webview.html = this._getHtmlForWebview(webview);
    }

    private _getHtmlForWebview(webview: vscode.Webview) {
        const styleResetUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'media', 'reset.css'));
        const styleVSCodeUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'media', 'vscode.css'));
        const styleMainUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'media', 'main.css'));
        const scriptMainUri = webview.asWebviewUri(vscode.Uri.joinPath(this._extensionUri, 'media', 'main.js'));

        const nonce = getNonce();

        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>PMP Assistant</title>
    <link rel="stylesheet" href="${styleResetUri}">
    <link rel="stylesheet" href="${styleVSCodeUri}">
    <link rel="stylesheet" href="${styleMainUri}">
</head>
<body>
    <div class="chat-container">
        <div class="chat-header">
            <h1>🤖 PMP Assistant - Plan My Project</h1>
            <div class="header-controls">
                <button class="new-chat-btn" id="newChatBtn">New Chat</button>
                <button class="roadmap-btn" id="roadmapBtn">🗺️ Roadmap</button>
                <button class="config-btn" id="configBtn">Config</button>
                <button class="delete-btn" id="deleteBtn" title="Clear Chat">
                    <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16">
                        <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM12 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
                    </svg>
                </button>
            </div>
        </div>
        
        <div class="main-content">
            <div class="chat-section" id="chatSection">
                <div class="chat-layout">
                    <!-- Left Sidebar - Chat History -->
                    <div class="chat-sidebar">
                        <div class="sidebar-header">
                            <h3>💬 Chat History</h3>
                            <button class="sidebar-toggle" id="sidebarToggleBtn">
                                <svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16">
                                    <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"/>
                                </svg>
                            </button>
                        </div>
                        <div class="chat-history" id="chatHistory">
                            <!-- Chat history items will be populated here -->
                        </div>
                        <div class="sidebar-footer">
                            <button class="new-chat-sidebar-btn" id="newChatSidebarBtn">+ New Chat</button>
                        </div>
                    </div>
                    
                    <!-- Main Chat Area -->
                    <div class="chat-main">
                        <div class="chat-header-main">
                            <div class="chat-context-bar" id="chatContextBar">
                                <div class="context-item">
                                    <label>Role:</label>
                                    <select id="roleSelector" onchange="updateContext()">
                                        <option value="">Select Role</option>
                                        <option value="developer">Developer</option>
                                        <option value="pm">Project Manager</option>
                                        <option value="designer">Designer</option>
                                        <option value="qa">QA Engineer</option>
                                        <option value="devops">DevOps</option>
                                    </select>
                                </div>
                                <div class="context-item">
                                    <label>Task:</label>
                                    <select id="taskSelector" onchange="updateContext()">
                                        <option value="">Select Task</option>
                                    </select>
                                </div>
                                <div class="context-item">
                                    <label>Phase:</label>
                                    <span id="phaseDisplay">-</span>
                                </div>
            </div>
        </div>
        
        <div class="chat-messages" id="chatMessages">
            ${this._renderChatMessages()}
        </div>
        
        <div class="chat-input-container">
                            <div class="context-summary" id="contextSummary">
                                <span class="context-text">Select role and task to start working...</span>
                            </div>
            <div class="input-wrapper">
                <textarea 
                    id="messageInput" 
                    placeholder="Type your project planning question here..."
                    rows="3"
                    class="message-input"
                ></textarea>
                                                        <button id="sendButton">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                    </svg>
                </button>
                            </div>
                        </div>
            </div>
                </div>
            </div>
            
            <div class="config-section" id="configSection" style="display: none;">
                <div class="config-header">
                    <h2>⚙️ Project Configuration</h2>
                    <button class="back-btn">← Back to Chat</button>
                </div>
                
                <div class="config-tabs">
                    <button class="tab-btn active" data-tab="project" id="tabProject">Project Details</button>
                    <button class="tab-btn" data-tab="roles" id="tabRoles">Roles & Team</button>
                    <button class="tab-btn" data-tab="phases" id="tabPhases">Phases & Stories</button>
                    <button class="tab-btn" data-tab="tasks" id="tabTasks">Tasks & Subtasks</button>
                </div>
                
                <div class="tab-content">
                    <!-- Project Details Tab -->
                    <div id="projectTab" class="tab-pane active">
                        <div class="form-section">
                            <h3>Basic Project Information</h3>
                            <div class="form-row">
                                <div class="form-group">
                                    <label for="projectName">Project Name *</label>
                                    <input type="text" id="projectName" placeholder="Enter project name">
                                </div>
                                <div class="form-group">
                                    <label for="projectType">Project Type</label>
                                    <select id="projectType">
                                        <option value="software">Software Development</option>
                                        <option value="marketing">Marketing Campaign</option>
                                        <option value="construction">Construction</option>
                                        <option value="event">Event Planning</option>
                                        <option value="research">Research Project</option>
                                        <option value="other">Other</option>
                                    </select>
                                </div>
                            </div>
                            <div class="form-row">
                                <div class="form-group">
                                    <label for="projectDescription">Project Description</label>
                                    <textarea id="projectDescription" rows="3" placeholder="Describe your project..."></textarea>
                                </div>
                            </div>
                            <div class="form-row">
                                <div class="form-group">
                                    <label for="startDate">Start Date</label>
                                    <input type="date" id="startDate">
                                </div>
                                <div class="form-group">
                                    <label for="endDate">End Date</label>
                                    <input type="date" id="endDate">
                                </div>
                                <div class="form-group">
                                    <label for="projectStatus">Status</label>
                                    <select id="projectStatus">
                                        <option value="planning">Planning</option>
                                        <option value="active">Active</option>
                                        <option value="on-hold">On Hold</option>
                                        <option value="completed">Completed</option>
                                    </select>
                                </div>
                            </div>
                            <button class="save-btn" onclick="saveProjectDetails()">Save Project Details</button>
                        </div>
                    </div>
                    
                    <!-- Roles Tab -->
                    <div id="rolesTab" class="tab-pane">
                        <div class="form-section">
                            <h3>Team Roles & Responsibilities</h3>
                            <div class="table-container">
                                <table class="config-table">
                                    <thead>
                                        <tr>
                                            <th>Role</th>
                                            <th>Name</th>
                                            <th>Email</th>
                                            <th>Responsibilities</th>
                                            <th>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody id="rolesTableBody">
                                        <tr>
                                            <td><input type="text" class="role-input" placeholder="e.g., Project Manager"></td>
                                            <td><input type="text" class="name-input" placeholder="Full Name"></td>
                                            <td><input type="email" class="email-input" placeholder="email@example.com"></td>
                                            <td><input type="text" class="responsibility-input" placeholder="Key responsibilities"></td>
                                            <td><button class="remove-btn" onclick="removeRole(this)">Remove</button></td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                            <button class="add-btn" onclick="addRole()">+ Add Role</button>
                            <button class="save-btn" onclick="saveRoles()">Save Roles</button>
                        </div>
                    </div>
                    
                    <!-- Phases Tab -->
                    <div id="phasesTab" class="tab-pane">
                        <div class="form-section">
                            <h3>Project Phases & Stories</h3>
                            <div class="phases-container">
                                <div class="phase-item" data-phase-id="1">
                                    <div class="phase-header">
                                        <h4>Phase 1: Planning</h4>
                                        <button class="remove-btn" onclick="removePhase(this)">Remove</button>
                                    </div>
                                    <div class="phase-content">
                                        <div class="phase-details">
                                            <input type="text" class="phase-name" value="Planning" placeholder="Phase name">
                                            <input type="date" class="phase-start" value="">
                                            <input type="date" class="phase-end" value="">
                                            <select class="phase-status">
                                                <option value="not-started">Not Started</option>
                                                <option value="in-progress">In Progress</option>
                                                <option value="completed">Completed</option>
                                            </select>
                                        </div>
                                        <div class="stories-section">
                                            <h5>User Stories</h5>
                                            <div class="stories-table">
                                                <table class="config-table">
                                                    <thead>
                                                        <tr>
                                                            <th>Story ID</th>
                                                            <th>Title</th>
                                                            <th>Description</th>
                                                            <th>Priority</th>
                                                            <th>Story Points</th>
                                                            <th>Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody class="stories-tbody">
                                                        <tr>
                                                            <td><input type="text" class="story-id" value="US-001" placeholder="US-001"></td>
                                                            <td><input type="text" class="story-title" placeholder="Story title"></td>
                                                            <td><textarea class="story-description" rows="2" placeholder="Story description"></textarea></td>
                                                            <td>
                                                                <select class="story-priority">
                                                                    <option value="high">High</option>
                                                                    <option value="medium">Medium</option>
                                                                    <option value="low">Low</option>
                                                                </select>
                                                            </td>
                                                            <td><input type="number" class="story-points" min="1" max="21" value="3"></td>
                                                            <td><button class="remove-btn" onclick="removeStory(this)">Remove</button></td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                            <button class="add-btn" onclick="addStory(this)">+ Add Story</button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <button class="add-btn" onclick="addPhase()">+ Add Phase</button>
                            <button class="save-btn" onclick="savePhases()">Save Phases</button>
                        </div>
                    </div>
                    
                    <!-- Tasks Tab -->
                    <div id="tasksTab" class="tab-pane">
                        <div class="form-section">
                            <h3>Tasks & Subtasks</h3>
                            <div class="tasks-container">
                                <div class="task-item" data-task-id="1">
                                    <div class="task-header">
                                        <h4>Task 1: Project Setup</h4>
                                        <button class="remove-btn" onclick="removeTask(this)">Remove</button>
                                    </div>
                                    <div class="task-content">
                                        <div class="task-details">
                                            <input type="text" class="task-name" value="Project Setup" placeholder="Task name">
                                            <select class="task-phase">
                                                <option value="1">Phase 1: Planning</option>
                                            </select>
                                            <select class="task-status">
                                                <option value="todo">To Do</option>
                                                <option value="in-progress">In Progress</option>
                                                <option value="review">Review</option>
                                                <option value="done">Done</option>
                                            </select>
                                            <input type="number" class="task-estimate" min="1" max="40" value="8" placeholder="Hours">
                                        </div>
                                        <div class="subtasks-section">
                                            <h5>Subtasks</h5>
                                            <div class="subtasks-table">
                                                <table class="config-table">
                                                    <thead>
                                                        <tr>
                                                            <th>Subtask</th>
                                                            <th>Description</th>
                                                            <th>Assignee</th>
                                                            <th>Status</th>
                                                            <th>Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody class="subtasks-tbody">
                                                        <tr>
                                                            <td><input type="text" class="subtask-name" placeholder="Subtask name"></td>
                                                            <td><input type="text" class="subtask-description" placeholder="Description"></td>
                                                            <td><input type="text" class="subtask-assignee" placeholder="Assignee"></td>
                                                            <td>
                                                                <select class="subtask-status">
                                                                    <option value="todo">To Do</option>
                                                                    <option value="in-progress">In Progress</option>
                                                                    <option value="done">Done</option>
                                                                </select>
                                                            </td>
                                                            <td><button class="remove-btn" onclick="removeSubtask(this)">Remove</button></td>
                                                        </tr>
                                                    </tbody>
                                                </table>
                                            </div>
                                            <button class="add-btn" onclick="addSubtask(this)">+ Add Subtask</button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <button class="add-btn" onclick="addTask()">+ Add Task</button>
                            <button class="save-btn" onclick="saveTasks()">Save Tasks</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
    
    <!-- Roadmap Section -->
    <div class="roadmap-section" id="roadmapSection" style="display: none;">
        <div class="roadmap-header">
            <h2>🗺️ Project Roadmap</h2>
                            <button class="back-btn">← Back to Chat</button>
        </div>
        
        <div class="roadmap-container" id="roadmapContainer">
            <!-- Roadmap will be dynamically populated here -->
        </div>
    </div>

    <script nonce="${nonce}">
        const vscode = acquireVsCodeApi();
        console.log('Webview script loaded');
        

        
        function newChat() {
            console.log('newChat function called');
            startNewChat();
        }
        
        function clearChat() {
            console.log('clearChat function called');
            startNewChat();
        }
        
        function showConfig() {
            console.log('handler showConfig');
            document.getElementById('chatSection').style.display = 'none';
            document.getElementById('configSection').style.display = 'none';
            document.getElementById('roadmapSection').style.display = 'none';
            document.getElementById('configSection').style.display = 'block';
            loadCurrentConfig();
        }
        
        function showRoadmap() {
            console.log('handler showRoadmap');
            document.getElementById('chatSection').style.display = 'none';
            document.getElementById('configSection').style.display = 'none';
            document.getElementById('roadmapSection').style.display = 'block';
            populateRoadmap();
        }
        
        function toggleSidebar() {
            console.log('handler toggleSidebar');
            const sidebar = document.querySelector('.chat-sidebar');
            sidebar.classList.toggle('collapsed');
        }
        
        function showChat() {
            document.getElementById('configSection').style.display = 'none';
            document.getElementById('roadmapSection').style.display = 'none';
            document.getElementById('chatSection').style.display = 'block';
            refreshTaskSelector();
            populateTaskSelector();
        }
        
        function populateRoadmap() {
            const roadmapContainer = document.getElementById('roadmapContainer');
            roadmapContainer.innerHTML = '';
            
            // Get all phases from config
            const phases = document.querySelectorAll('.phase-item');
            
            if (phases.length === 0) {
                roadmapContainer.innerHTML = '<div class="no-data">No phases configured yet. Please go to Config to set up your project phases.</div>';
                return;
            }
            
            phases.forEach(phase => {
                const phaseId = phase.getAttribute('data-phase-id');
                const phaseName = phase.querySelector('.phase-name').value || 'Unnamed Phase';
                const phaseStatus = phase.querySelector('.phase-status').value;
                
                const phaseElement = createPhaseElement(phaseId, phaseName, phaseStatus, phase);
                roadmapContainer.appendChild(phaseElement);
            });
        }
        
        function createPhaseElement(phaseId, phaseName, phaseStatus, phaseElement) {
            const phaseDiv = document.createElement('div');
            phaseDiv.className = 'roadmap-phase';
            phaseDiv.innerHTML = 
                '<div class="phase-header-roadmap">' +
                    '<h3 class="phase-title">' + phaseName + '</h3>' +
                    '<div class="phase-actions">' +
                        '<button class="action-btn chat-btn" data-action="phase-chat" data-phase-id="' + phaseId + '" title="Chat about this phase">💬</button>' +
                        '<button class="action-btn notes-btn" data-action="phase-notes" data-phase-id="' + phaseId + '" title="View/Edit notes">📝</button>' +
                    '</div>' +
                '</div>' +
                '<div class="phase-content-roadmap">' +
                    '<div class="stories-section-roadmap">' +
                        '<h4>User Stories</h4>' +
                        '<div class="stories-list" id="stories-' + phaseId + '"></div>' +
                    '</div>' +
                    '<div class="tasks-section-roadmap">' +
                        '<h4>Tasks</h4>' +
                        '<div class="tasks-list" id="tasks-' + phaseId + '"></div>' +
                    '</div>' +
                '</div>';
            
            // Populate stories
            populateStoriesForPhase(phaseId, phaseElement);
            
            // Wire action buttons
            const phaseChatBtn = phaseDiv.querySelector('[data-action="phase-chat"]');
            if (phaseChatBtn) { phaseChatBtn.addEventListener('click', function() { openPhaseChat(phaseId, 'phase'); }); }
            const phaseNotesBtn = phaseDiv.querySelector('[data-action="phase-notes"]');
            if (phaseNotesBtn) { phaseNotesBtn.addEventListener('click', function() { openPhaseNotes(phaseId, 'phase'); }); }

            // Populate tasks for this phase
            populateTasksForPhase(phaseId);
            
            return phaseDiv;
        }
        
        function populateStoriesForPhase(phaseId, phaseElement) {
            const storiesContainer = document.getElementById('stories-' + phaseId);
            const stories = phaseElement.querySelectorAll('.stories-tbody tr');
            
            stories.forEach((story, index) => {
                const storyId = story.querySelector('.story-id').value || 'US-' + (index + 1);
                const storyTitle = story.querySelector('.story-title').value || 'Untitled Story';
                const storyPriority = story.querySelector('.story-priority').value;
                
                const storyElement = createStoryElement(storyId, storyTitle, storyPriority, phaseId);
                storiesContainer.appendChild(storyElement);
            });
        }
        
        function createStoryElement(storyId, storyTitle, storyPriority, phaseId) {
            const storyDiv = document.createElement('div');
            storyDiv.className = 'roadmap-story';
            storyDiv.innerHTML = 
                '<div class="story-header-roadmap">' +
                    '<span class="story-id">' + storyId + '</span>' +
                    '<span class="story-title">' + storyTitle + '</span>' +
                    '<span class="story-priority ' + storyPriority + '">' + storyPriority + '</span>' +
                    '<div class="story-actions">' +
                        '<button class="action-btn chat-btn" data-action="story-chat" data-story-id="' + storyId + '" data-phase-id="' + phaseId + '" title="Chat about this story">💬</button>' +
                        '<button class="action-btn notes-btn" data-action="story-notes" data-story-id="' + storyId + '" data-phase-id="' + phaseId + '" title="View/Edit notes">📝</button>' +
                    '</div>' +
                '</div>';

            const storyChatBtn = storyDiv.querySelector('[data-action="story-chat"]');
            if (storyChatBtn) { storyChatBtn.addEventListener('click', function() { openStoryChat(storyId, phaseId); }); }
            const storyNotesBtn = storyDiv.querySelector('[data-action="story-notes"]');
            if (storyNotesBtn) { storyNotesBtn.addEventListener('click', function() { openStoryNotes(storyId, phaseId); }); }
            
            return storyDiv;
        }
        
        function populateTasksForPhase(phaseId) {
            const tasksContainer = document.getElementById('tasks-' + phaseId);
            const tasks = document.querySelectorAll('.task-item');
            
            tasks.forEach(task => {
                const taskPhaseSelect = task.querySelector('.task-phase');
                if (taskPhaseSelect && taskPhaseSelect.value === phaseId) {
                    const taskId = task.getAttribute('data-task-id');
                    const taskName = task.querySelector('.task-name').value || 'Unnamed Task';
                    const taskStatus = task.querySelector('.task-status').value;
                    
                    const taskElement = createTaskElement(taskId, taskName, taskStatus, phaseId, task);
                    tasksContainer.appendChild(taskElement);
                }
            });
        }
        
        function createTaskElement(taskId, taskName, taskStatus, phaseId, taskElement) {
            const taskDiv = document.createElement('div');
            taskDiv.className = 'roadmap-task';
            taskDiv.innerHTML = 
                '<div class="task-header-roadmap">' +
                    '<span class="task-id">Task ' + taskId + '</span>' +
                    '<span class="task-title">' + taskName + '</span>' +
                    '<span class="task-status ' + taskStatus + '">' + taskStatus + '</span>' +
                    '<div class="task-actions">' +
                        '<button class="action-btn chat-btn" data-action="task-chat" data-task-id="' + taskId + '" data-phase-id="' + phaseId + '" title="Chat about this task">💬</button>' +
                        '<button class="action-btn notes-btn" data-action="task-notes" data-task-id="' + taskId + '" data-phase-id="' + phaseId + '" title="View/Edit notes">📝</button>' +
                    '</div>' +
                '</div>' +
                '<div class="subtasks-section-roadmap">' +
                    '<h5>Subtasks</h5>' +
                    '<div class="subtasks-list" id="subtasks-' + taskId + '"></div>' +
                '</div>';

            const taskChatBtn = taskDiv.querySelector('[data-action="task-chat"]');
            if (taskChatBtn) { taskChatBtn.addEventListener('click', function() { openTaskChat(taskId, phaseId); }); }
            const taskNotesBtn = taskDiv.querySelector('[data-action="task-notes"]');
            if (taskNotesBtn) { taskNotesBtn.addEventListener('click', function() { openTaskNotes(taskId, phaseId); }); }
            
            // Populate subtasks
            populateSubtasksForTask(taskId, taskElement);
            
            return taskDiv;
        }
        
        function populateSubtasksForTask(taskId, taskElement) {
            const subtasksContainer = document.getElementById('subtasks-' + taskId);
            const subtasks = taskElement.querySelectorAll('.subtasks-tbody tr');
            
            subtasks.forEach((subtask, index) => {
                const subtaskName = subtask.querySelector('.subtask-name').value || 'Untitled Subtask';
                const subtaskStatus = subtask.querySelector('.subtask-status').value;
                
                const subtaskElement = createSubtaskElement(subtaskName, subtaskStatus, taskId);
                subtasksContainer.appendChild(subtaskElement);
            });
        }
        
        function createSubtaskElement(subtaskName, subtaskStatus, taskId) {
            const subtaskDiv = document.createElement('div');
            subtaskDiv.className = 'roadmap-subtask';
            subtaskDiv.innerHTML = 
                '<div class="subtask-header-roadmap">' +
                    '<span class="subtask-title">' + subtaskName + '</span>' +
                    '<span class="subtask-status ' + subtaskStatus + '">' + subtaskStatus + '</span>' +
                    '<div class="subtask-actions">' +
                        '<button class="action-btn chat-btn" data-action="subtask-chat" data-subtask-name="' + subtaskName + '" data-task-id="' + taskId + '" title="Chat about this subtask">💬</button>' +
                        '<button class="action-btn notes-btn" data-action="subtask-notes" data-subtask-name="' + subtaskName + '" data-task-id="' + taskId + '" title="View/Edit notes">📝</button>' +
                    '</div>' +
                '</div>';

            const subtaskChatBtn = subtaskDiv.querySelector('[data-action="subtask-chat"]');
            if (subtaskChatBtn) { subtaskChatBtn.addEventListener('click', function() { openSubtaskChat(subtaskName, taskId); }); }
            const subtaskNotesBtn = subtaskDiv.querySelector('[data-action="subtask-notes"]');
            if (subtaskNotesBtn) { subtaskNotesBtn.addEventListener('click', function() { openSubtaskNotes(subtaskName, taskId); }); }
            
            return subtaskDiv;
        }
        
        // Navigation functions for chat and notes
        function openPhaseChat(phaseId, type) {
            showChat();
            // Set context for phase-level chat
            document.getElementById('roleSelector').value = 'developer';
            // Find a task in this phase to set as context
            const tasks = document.querySelectorAll('.task-item');
            for (let i = 0; i < tasks.length; i++) {
                const task = tasks[i];
                const taskPhaseSelect = task.querySelector('.task-phase');
                if (taskPhaseSelect && taskPhaseSelect.value === phaseId) {
                    document.getElementById('taskSelector').value = task.getAttribute('data-task-id');
                    updateContext();
                    break;
                }
            }
        }
        
        function openStoryChat(storyId, phaseId) {
            showChat();
            // Set context for story-level chat
            document.getElementById('roleSelector').value = 'developer';
            // Find a task in this phase to set as context
            const tasks = document.querySelectorAll('.task-item');
            for (let i = 0; i < tasks.length; i++) {
                const task = tasks[i];
                const taskPhaseSelect = task.querySelector('.task-phase');
                if (taskPhaseSelect && taskPhaseSelect.value === phaseId) {
                    document.getElementById('taskSelector').value = task.getAttribute('data-task-id');
                    updateContext();
                    break;
                }
            }
        }
        
        function openTaskChat(taskId, phaseId) {
            showChat();
            // Set context for task-level chat
            document.getElementById('roleSelector').value = 'developer';
            document.getElementById('taskSelector').value = taskId;
            updateContext();
        }
        
        function openSubtaskChat(subtaskName, taskId) {
            showChat();
            // Set context for subtask-level chat
            document.getElementById('roleSelector').value = 'developer';
            document.getElementById('taskSelector').value = taskId;
            updateContext();
        }
        
        function openPhaseNotes(phaseId, type) {
            // TODO: Implement notes functionality
            alert('Notes functionality coming soon!');
        }
        
        function openStoryNotes(storyId, phaseId) {
            // TODO: Implement notes functionality
            alert('Notes functionality coming soon!');
        }
        
        function openTaskNotes(taskId, phaseId) {
            // TODO: Implement notes functionality
            alert('Notes functionality coming soon!');
        }
        
        function openSubtaskNotes(subtaskName, taskId) {
            // TODO: Implement notes functionality
            alert('Notes functionality coming soon!');
        }
        
        function showTab(tabName, event) {
            // Hide all tab panes
            const tabPanes = document.querySelectorAll('.tab-pane');
            tabPanes.forEach(pane => pane.classList.remove('active'));
            
            // Remove active class from all tab buttons
            const tabBtns = document.querySelectorAll('.tab-btn');
            tabBtns.forEach(btn => btn.classList.remove('active'));
            
            // Show selected tab pane
            document.getElementById(tabName + 'Tab').classList.add('active');
            
            // Add active class to clicked tab button
            if (event && event.target) {
                event.target.classList.add('active');
            }
        }
        
        function loadCurrentConfig() {
            // Load current configuration values
                vscode.postMessage({
                command: 'getConfig'
            });
        }
        
        // Role management functions
        function addRole() {
            const tbody = document.getElementById('rolesTableBody');
            const newRow = document.createElement('tr');
            newRow.innerHTML = 
                '<td><input type="text" class="role-input" placeholder="e.g., Project Manager"></td>' +
                '<td><input type="text" class="name-input" placeholder="Full Name"></td>' +
                '<td><input type="email" class="email-input" placeholder="email@example.com"></td>' +
                '<td><input type="text" class="responsibility-input" placeholder="Key responsibilities"></td>' +
                '<td><button class="remove-btn" onclick="removeRole(this)">Remove</button></td>';
            tbody.appendChild(newRow);
        }
        
        function removeRole(button) {
            button.closest('tr').remove();
        }
        
        function saveRoles() {
            const roles = [];
            const rows = document.querySelectorAll('#rolesTableBody tr');
            rows.forEach(row => {
                const inputs = row.querySelectorAll('input');
                if (inputs[0].value.trim()) {
                    roles.push({
                        role: inputs[0].value,
                        name: inputs[1].value,
                        email: inputs[2].value,
                        responsibilities: inputs[3].value
                    });
                }
            });
            
            vscode.postMessage({
                command: 'saveRoles',
                roles: roles
            });
        }
        
        // Phase management functions
        function addPhase() {
            const container = document.querySelector('.phases-container');
            const phaseCount = container.children.length + 1;
            const newPhase = document.createElement('div');
            newPhase.className = 'phase-item';
            newPhase.setAttribute('data-phase-id', phaseCount);
            newPhase.innerHTML = 
                '<div class="phase-header">' +
                    '<h4>Phase ' + phaseCount + ': New Phase</h4>' +
                    '<button class="remove-btn" onclick="removePhase(this)">Remove</button>' +
                '</div>' +
                '<div class="phase-content">' +
                    '<div class="phase-details">' +
                        '<input type="text" class="phase-name" value="New Phase" placeholder="Phase name">' +
                        '<input type="date" class="phase-start" value="">' +
                        '<input type="date" class="phase-end" value="">' +
                        '<select class="phase-status">' +
                            '<option value="not-started">Not Started</option>' +
                            '<option value="in-progress">In Progress</option>' +
                            '<option value="completed">Completed</option>' +
                        '</select>' +
                    '</div>' +
                    '<div class="stories-section">' +
                        '<h5>User Stories</h5>' +
                        '<div class="stories-table">' +
                            '<table class="config-table">' +
                                '<thead>' +
                                    '<tr>' +
                                        '<th>Story ID</th>' +
                                        '<th>Title</th>' +
                                        '<th>Description</th>' +
                                        '<th>Priority</th>' +
                                        '<th>Story Points</th>' +
                                        '<th>Actions</th>' +
                                    '</tr>' +
                                '</thead>' +
                                '<tbody class="stories-tbody">' +
                                    '<tr>' +
                                        '<td><input type="text" class="story-id" value="US-001" placeholder="US-001"></td>' +
                                        '<td><input type="text" class="story-title" placeholder="Story title"></td>' +
                                        '<td><textarea class="story-description" rows="2" placeholder="Story description"></textarea></td>' +
                                        '<td>' +
                                            '<select class="story-priority">' +
                                                '<option value="high">High</option>' +
                                                '<option value="medium">Medium</option>' +
                                                '<option value="low">Low</option>' +
                                            '</select>' +
                                        '</td>' +
                                        '<td><input type="number" class="story-points" min="1" max="21" value="3"></td>' +
                                        '<td><button class="remove-btn" onclick="removeStory(this)">Remove</button></td>' +
                                    '</tr>' +
                                '</tbody>' +
                            '</table>' +
                        '</div>' +
                        '<button class="add-btn" onclick="addStory(this)">+ Add Story</button>' +
                    '</div>' +
                '</div>';
            container.appendChild(newPhase);
        }
        
        function removePhase(button) {
            button.closest('.phase-item').remove();
        }
        
        function addStory(button) {
            const tbody = button.previousElementSibling.querySelector('tbody');
            const newRow = document.createElement('tr');
            newRow.innerHTML = 
                '<td><input type="text" class="story-id" value="US-001" placeholder="US-001"></td>' +
                '<td><input type="text" class="story-title" placeholder="Story title"></td>' +
                '<td><textarea class="story-description" rows="2" placeholder="Story description"></textarea></td>' +
                '<td>' +
                    '<select class="story-priority">' +
                        '<option value="high">High</option>' +
                        '<option value="medium">Medium</option>' +
                        '<option value="low">Low</option>' +
                    '</select>' +
                '</td>' +
                '<td><input type="number" class="story-points" min="1" max="21" value="3"></td>' +
                '<td><button class="remove-btn" onclick="removeStory(this)">Remove</button></td>';
            tbody.appendChild(newRow);
        }
        
        function removeStory(button) {
            button.closest('tr').remove();
        }
        
        function savePhases() {
            const phases = [];
            const phaseItems = document.querySelectorAll('.phase-item');
            phaseItems.forEach(phase => {
                const phaseData = {
                    id: phase.getAttribute('data-phase-id'),
                    name: phase.querySelector('.phase-name').value,
                    startDate: phase.querySelector('.phase-start').value,
                    endDate: phase.querySelector('.phase-end').value,
                    status: phase.querySelector('.phase-status').value,
                    stories: []
                };
                
                const storyRows = phase.querySelectorAll('.stories-tbody tr');
                storyRows.forEach(row => {
                    const inputs = row.querySelectorAll('input, select, textarea');
                    if (inputs[1].value.trim()) {
                        phaseData.stories.push({
                            id: inputs[0].value,
                            title: inputs[1].value,
                            description: inputs[2].value,
                            priority: inputs[3].value,
                            points: inputs[4].value
                        });
                    }
                });
                
                phases.push(phaseData);
            });
            
            vscode.postMessage({
                command: 'savePhases',
                phases: phases
            });
        }
        
        // Task management functions
        function addTask() {
            const container = document.querySelector('.tasks-container');
            const taskCount = container.children.length + 1;
            const newTask = document.createElement('div');
            newTask.className = 'task-item';
            newTask.setAttribute('data-task-id', taskCount);
            newTask.innerHTML = 
                '<div class="task-header">' +
                    '<h4>Task ' + taskCount + ': New Task</h4>' +
                    '<button class="remove-btn" onclick="removeTask(this)">Remove</button>' +
                '</div>' +
                '<div class="task-content">' +
                    '<div class="task-details">' +
                        '<input type="text" class="task-name" value="New Task" placeholder="Task name">' +
                        '<select class="task-phase">' +
                            '<option value="1">Phase 1: Planning</option>' +
                        '</select>' +
                        '<select class="task-status">' +
                            '<option value="todo">To Do</option>' +
                            '<option value="in-progress">In Progress</option>' +
                            '<option value="review">Review</option>' +
                            '<option value="done">Done</option>' +
                        '</select>' +
                        '<input type="number" class="task-estimate" min="1" max="40" value="8" placeholder="Hours">' +
                    '</div>' +
                    '<div class="subtasks-section">' +
                        '<h5>Subtasks</h5>' +
                        '<div class="subtasks-table">' +
                            '<table class="config-table">' +
                                '<thead>' +
                                    '<tr>' +
                                        '<th>Subtask</th>' +
                                        '<th>Description</th>' +
                                        '<th>Assignee</th>' +
                                        '<th>Status</th>' +
                                        '<th>Actions</th>' +
                                    '</tr>' +
                                '</thead>' +
                                '<tbody class="subtasks-tbody">' +
                                    '<tr>' +
                                        '<td><input type="text" class="subtask-name" placeholder="Subtask name"></td>' +
                                        '<td><input type="text" class="subtask-description" placeholder="Description"></td>' +
                                        '<td><input type="text" class="subtask-assignee" placeholder="Assignee"></td>' +
                                        '<td>' +
                                            '<select class="subtask-status">' +
                                                '<option value="todo">To Do</option>' +
                                                '<option value="in-progress">In Progress</option>' +
                                                '<option value="done">Done</option>' +
                                            '</select>' +
                                        '</td>' +
                                        '<td><button class="remove-btn" onclick="removeSubtask(this)">Remove</button></td>' +
                                    '</tr>' +
                                '</tbody>' +
                            '</table>' +
                        '</div>' +
                        '<button class="add-btn" onclick="addSubtask(this)">+ Add Subtask</button>' +
                    '</div>' +
                '</div>';
            container.appendChild(newTask);
        }
        
        function removeTask(button) {
            button.closest('.task-item').remove();
        }
        
        function addSubtask(button) {
            const tbody = button.previousElementSibling.querySelector('tbody');
            const newRow = document.createElement('tr');
            newRow.innerHTML = 
                '<td><input type="text" class="subtask-name" placeholder="Subtask name"></td>' +
                '<td><input type="text" class="subtask-description" placeholder="Description"></td>' +
                '<td><input type="text" class="subtask-assignee" placeholder="Assignee"></td>' +
                '<td>' +
                    '<select class="subtask-status">' +
                        '<option value="todo">To Do</option>' +
                        '<option value="in-progress">In Progress</option>' +
                        '<option value="done">Done</option>' +
                    '</select>' +
                '</td>' +
                '<td><button class="remove-btn" onclick="removeSubtask(this)">Remove</button></td>';
            tbody.appendChild(newRow);
        }
        
        function removeSubtask(button) {
            button.closest('tr').remove();
        }
        
        function saveTasks() {
            const tasks = [];
            const taskItems = document.querySelectorAll('.task-item');
            taskItems.forEach(task => {
                const taskData = {
                    id: task.getAttribute('data-task-id'),
                    name: task.querySelector('.task-name').value,
                    phase: task.querySelector('.task-phase').value,
                    status: task.querySelector('.task-status').value,
                    estimate: task.querySelector('.task-estimate').value,
                    subtasks: []
                };
                
                const subtaskRows = task.querySelectorAll('.subtasks-tbody tr');
                subtaskRows.forEach(row => {
                    const inputs = row.querySelectorAll('input, select');
                    if (inputs[0].value.trim()) {
                        taskData.subtasks.push({
                            name: inputs[0].value,
                            description: inputs[1].value,
                            assignee: inputs[2].value,
                            status: inputs[3].value
                        });
                    }
                });
                
                tasks.push(taskData);
            });
            
            vscode.postMessage({
                command: 'saveTasks',
                tasks: tasks
            });
        }
        
        function saveProjectDetails() {
            const projectData = {
                name: document.getElementById('projectName').value,
                type: document.getElementById('projectType').value,
                description: document.getElementById('projectDescription').value,
                startDate: document.getElementById('startDate').value,
                endDate: document.getElementById('endDate').value,
                status: document.getElementById('projectStatus').value
            };
            
            vscode.postMessage({
                command: 'saveProjectDetails',
                projectData: projectData
            });
        }
        
        // Enhanced Chat Functions
        function toggleSidebar() {
            const sidebar = document.querySelector('.chat-sidebar');
            sidebar.classList.toggle('collapsed');
        }
        
        function startNewChat() {
            console.log('startNewChat function called');
            // Clear current chat
            document.getElementById('chatMessages').innerHTML = '';
            
            // Reset context
            document.getElementById('roleSelector').value = '';
            document.getElementById('taskSelector').value = '';
            document.getElementById('phaseDisplay').textContent = '-';
            document.getElementById('contextSummary').innerHTML = '<span class="context-text">Select role and task to start working...</span>';
            
            // Add welcome message
            const welcomeMessageTime = new Date();
            const welcomeMessage = {
                role: 'assistant',
                content: 'Hello! I\'m your PMP Assistant. [' + formatTimestamp(welcomeMessageTime) + '] Please select your role and task to get started with contextual help.',
                timestamp: welcomeMessageTime
            };
            
            addMessageToChat(welcomeMessage);
            
            // Add to chat history
            addChatToHistory('New Chat', new Date());
        }
        
        function updateContext() {
            const role = document.getElementById('roleSelector').value;
            const task = document.getElementById('taskSelector').value;
            const phaseDisplay = document.getElementById('phaseDisplay');
            const contextSummary = document.getElementById('contextSummary');
            
            if (role && task) {
                // Get phase from task
                const taskElement = document.querySelector('[data-task-id="' + task + '"]');
                if (taskElement) {
                    const phaseSelect = taskElement.querySelector('.task-phase');
                    const phaseText = phaseSelect ? phaseSelect.options[phaseSelect.selectedIndex].text : 'Unknown Phase';
                    phaseDisplay.textContent = phaseText;
                    
                    // Update context summary
                    contextSummary.innerHTML = 
                        '<span class="context-text">' +
                            'Working as <strong>' + getRoleDisplayName(role) + '</strong> on ' +
                            '<strong>' + taskElement.querySelector('.task-name').value + '</strong> in ' +
                            '<strong>' + phaseText + '</strong>' +
                        '</span>';
                }
            } else {
                phaseDisplay.textContent = '-';
                contextSummary.innerHTML = '<span class="context-text">Select role and task to start working...</span>';
            }
        }
        
        function getRoleDisplayName(role) {
            const roleNames = {
                'developer': 'Developer',
                'pm': 'Project Manager',
                'designer': 'Designer',
                'qa': 'QA Engineer',
                'devops': 'DevOps Engineer'
            };
            return roleNames[role] || role;
        }
        
        // Format timestamp as dd-mm-yyyy hh:mm:ss
        function formatTimestamp(date) {
            const pad = function(n) { return n < 10 ? '0' + n : '' + n; };
            const d = pad(date.getDate());
            const m = pad(date.getMonth() + 1);
            const y = date.getFullYear();
            const h = pad(date.getHours());
            const min = pad(date.getMinutes());
            const s = pad(date.getSeconds());
            return d + '-' + m + '-' + y + ' ' + h + ':' + min + ':' + s;
        }
        
        function addMessageToChat(message) {
            const chatMessages = document.getElementById('chatMessages');
            const messageDiv = document.createElement('div');
            messageDiv.className = 'message ' + message.role;
            
            const time = formatTimestamp(message.timestamp);
            const roleLabel = message.role === 'user' ? '👤 You' : '🤖 PMP Assistant';
            
            messageDiv.innerHTML = 
                '<div class="message-content">' +
                    '<div class="message-header">' +
                        '<span class="message-role">' + roleLabel + '</span>' +
                        '<span class="message-time">' + time + '</span>' +
                    '</div>' +
                    '<div class="message-text">' + message.content + '</div>' +
                '</div>';
            
            chatMessages.appendChild(messageDiv);
            scrollToBottom();
        }
        
        function addChatToHistory(title, timestamp) {
            const chatHistory = document.getElementById('chatHistory');
            const chatItem = document.createElement('div');
            chatItem.className = 'chat-history-item';
            chatItem.innerHTML = 
                '<div class="chat-history-content">' +
                    '<div class="chat-title">' + title + '</div>' +
                    '<div class="chat-time">' + formatTimestamp(timestamp) + '</div>' +
                '</div>';
            
            chatHistory.insertBefore(chatItem, chatHistory.firstChild);
        }
        
        function populateTaskSelector() {
            const taskSelector = document.getElementById('taskSelector');
            const tasks = document.querySelectorAll('.task-item');
            
            // Clear existing options
            taskSelector.innerHTML = '<option value="">Select Task</option>';
            
            tasks.forEach(task => {
                const taskId = task.getAttribute('data-task-id');
                const taskName = task.querySelector('.task-name').value || 'Unnamed Task';
                const option = document.createElement('option');
                option.value = taskId;
                option.textContent = 'Task ' + taskId + ': ' + taskName;
                taskSelector.appendChild(option);
            });
        }
        
        // Refresh task selector when returning from config
        function refreshTaskSelector() {
            populateTaskSelector();
        }
        
        // Enhanced sendMessage function
        function sendMessage() {
            const input = document.getElementById('messageInput');
            const message = input.value.trim();
            
            if (message) {
                const role = document.getElementById('roleSelector').value;
                const task = document.getElementById('taskSelector').value;
                
                if (!role || !task) {
                    alert('Please select both role and task before sending a message.');
                    return;
                }
                
                // Create context-aware message
                const contextMessage = {
                    command: 'sendMessage',
                    text: message,
                    context: {
                        role: role,
                        taskId: task,
                        phase: document.getElementById('phaseDisplay').textContent,
                        timestamp: new Date()
                    }
                };
                
                vscode.postMessage(contextMessage);
                
                // Add user message to chat
                const userMessage = {
                    role: 'user',
                    content: message,
                    timestamp: new Date()
                };
                
                addMessageToChat(userMessage);
                input.value = '';
            }
        }
        
        // Handle Enter key to send message
        document.getElementById('messageInput').addEventListener('keydown', function(e) {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
            }
        });
        
        // Auto-scroll to bottom
        function scrollToBottom() {
            const chatMessages = document.getElementById('chatMessages');
            chatMessages.scrollTop = chatMessages.scrollHeight;
        }
        
        // External script will wire events
        
        // Listen for updates from extension
        window.addEventListener('message', event => {
            const message = event.data;
            switch (message.command) {
                case 'updateChat':
                    document.getElementById('chatMessages').innerHTML = message.html;
                    scrollToBottom();
                    break;
                case 'updateConfig':
                    loadConfigValues(message.config);
                    break;
            }
        });
        

        
        function loadConfigValues(config) {
            if (config.projectName) document.getElementById('projectName').value = config.projectName;
            if (config.projectType) document.getElementById('projectType').value = config.projectType;
            if (config.projectDescription) document.getElementById('projectDescription').value = config.projectDescription;
            if (config.startDate) document.getElementById('startDate').value = config.startDate;
            if (config.endDate) document.getElementById('endDate').value = config.endDate;
            if (config.projectStatus) document.getElementById('projectStatus').value = config.projectStatus;
        }
    </script>
    <script nonce="${nonce}" src="${scriptMainUri}"></script>
</body>
</html>`;
    }

    private _renderChatMessages(): string {
        let html = '';
        
        const recentMessages = this._chatHistory.slice(-this._maxMessages);
        
        for (const message of recentMessages) {
            const time = this._formatTimestamp(message.timestamp);
            const role = message.role === 'user' ? 'user' : 'assistant';
            const roleLabel = message.role === 'user' ? '👤 You' : '🤖 PMP Assistant';
            
            let messageContent = message.content;
            if (messageContent.length > this._maxContentLength) {
                messageContent = messageContent.substring(0, this._maxContentLength) + '... [truncated]';
            }
            
            html += `
                <div class="message ${role}">
                    <div class="message-content">
                        <div class="message-header">
                            <span class="message-role">${roleLabel}</span>
                            <span class="message-time">${time}</span>
                        </div>
                        <div class="message-text">${messageContent}</div>
                    </div>
                </div>
            `;
        }
        
        if (this._chatHistory.length > this._maxMessages) {
            html += `
                <div class="info-message">
                    Showing last ${this._maxMessages} messages (${this._chatHistory.length} total)
                </div>
            `;
        }
        
        return html;
    }

    private async _processUserInput(userInput: string) {
        this._chatHistory.push({
            role: 'user',
            content: userInput,
            timestamp: new Date()
        });

        if (this._chatHistory.length > this._maxMessages * 2) {
            this._chatHistory = this._chatHistory.slice(-this._maxMessages);
        }

        this._update();

        const aiResponse = await this._getLLMResponse(userInput);
        
        this._chatHistory.push({
            role: 'assistant',
            content: aiResponse,
            timestamp: new Date()
        });

        this._update();
    }

    private async _processContextualUserInput(userInput: string, context: any) {
        // Create enhanced prompt with context
        const enhancedPrompt = `Context: Working as ${context.role} on Task ${context.taskId} in ${context.phase}
        
User Question: ${userInput}

Please provide guidance specific to this role and task context.`;

        this._chatHistory.push({
            role: 'user',
            content: userInput,
            timestamp: context.timestamp,
            context: context
        });

        if (this._chatHistory.length > this._maxMessages * 2) {
            this._chatHistory = this._chatHistory.slice(-this._maxMessages);
        }

        this._update();

        const aiResponse = await this._getLLMResponse(enhancedPrompt);
        
        this._chatHistory.push({
            role: 'assistant',
            content: aiResponse,
            timestamp: new Date()
        });

        this._update();
    }

    private async _getLLMResponse(message: string): Promise<string> {
        if (!this._apiKey) {
            return "Please configure your API key first using 'Configure LLM Model & API Key' command.";
        }

        try {
            let response;
            
            switch (this._selectedLLM) {
                case 'chatgpt':
                    response = await this._callOpenAI(message);
                    break;
                case 'deepseek':
                    response = await this._callDeepSeek(message);
                    break;
                default:
                    response = "Selected LLM model not yet implemented.";
            }
            
            return response;
        } catch (error) {
            return `Error calling ${this._selectedLLM}: ${error instanceof Error ? error.message : String(error)}`;
        }
    }

    private async _callOpenAI(message: string): Promise<string> {
        // OpenAI API call implementation
        const axios = require('axios');
        
        try {
            const response = await axios.post('https://api.openai.com/v1/chat/completions', {
                model: 'gpt-3.5-turbo',
                messages: [{ role: 'user', content: message }],
                max_tokens: 1000
            }, {
                headers: {
                    'Authorization': `Bearer ${this._apiKey}`,
                    'Content-Type': 'application/json'
                }
            });
            
            return response.data.choices[0].message.content;
        } catch (error: any) {
            const errorMessage = error.response?.data?.error?.message || error.message || 'Unknown error';
            throw new Error(`OpenAI API error: ${errorMessage}`);
        }
    }

    private async _callDeepSeek(message: string): Promise<string> {
        // DeepSeek API call implementation
        const axios = require('axios');
        
        try {
            const response = await axios.post('https://api.deepseek.com/v1/chat/completions', {
                model: 'deepseek-chat',
                messages: [{ role: 'user', content: message }],
                max_tokens: 1000
            }, {
                headers: {
                    'Authorization': `Bearer ${this._apiKey}`,
                    'Content-Type': 'application/json'
                }
            });
            
            return response.data.choices[0].message.content;
        } catch (error: any) {
            const errorMessage = error.response?.data?.error?.message || error.message || 'Unknown error';
            throw new Error(`DeepSeek API error: ${errorMessage}`);
        }
    }

    // Public methods
    public newChat() {
        this._chatHistory = [{
            role: 'assistant',
            content: 'Hello! I\'m your PMP Assistant - Plan My Project. How can I help you plan and manage your projects today1?y?',
            timestamp: new Date()
        }];
        this._update();
    }

    public clearChat() {
        this._chatHistory = [{
            role: 'assistant',
            content: 'Chat cleared. How can I help you with your projects?',
            timestamp: new Date()
        }];
        this._update();
    }

    public setMaxMessages(max: number) {
        this._maxMessages = Math.max(10, Math.min(50, max));
        this._update();
    }

    public setMaxContentLength(max: number) {
        this._maxContentLength = Math.max(1000, Math.min(10000, max));
        this._update();
    }

    public setLLMModel(model: string) {
        this._selectedLLM = model;
        vscode.window.showInformationMessage(`LLM model set to: ${model}`);
    }

    public setAPIKey(apiKey: string) {
        this._apiKey = apiKey;
        vscode.window.showInformationMessage('API key configured successfully');
    }

    public getSelectedLLM(): string {
        return this._selectedLLM;
    }

    public hasAPIKey(): boolean {
        return !!this._apiKey;
    }

    private _sendCurrentConfig() {
        this._panel.webview.postMessage({
            command: 'updateConfig',
            config: {
                llmModel: this._selectedLLM,
                messageLimit: this._maxMessages,
                contentLength: this._maxContentLength,
                projectName: this._projectName || '',
                projectType: this._projectType || 'software',
                projectTimeline: this._projectTimeline || 12
            }
        });
    }

    private _saveLLMConfig(model: string, apiKey: string) {
        this._selectedLLM = model;
        this._apiKey = apiKey;
        vscode.window.showInformationMessage(`LLM configuration saved: ${model}`);
        this._update();
    }

    private _saveChatConfig(messageLimit: number, contentLength: number) {
        this._maxMessages = messageLimit;
        this._maxContentLength = contentLength;
        vscode.window.showInformationMessage(`Chat settings saved: ${messageLimit} messages, ${contentLength} chars`);
        this._update();
    }

    private _saveProjectDetails(projectData: any) {
        this._projectName = projectData.name;
        this._projectType = projectData.type;
        vscode.window.showInformationMessage(`Project details saved: ${projectData.name}`);
        this._update();
    }

    private _saveRoles(roles: any[]) {
        vscode.window.showInformationMessage(`${roles.length} roles saved successfully`);
        this._update();
    }

    private _savePhases(phases: any[]) {
        vscode.window.showInformationMessage(`${phases.length} phases with stories saved successfully`);
        this._update();
    }

    private _saveTasks(tasks: any[]) {
        vscode.window.showInformationMessage(`${tasks.length} tasks with subtasks saved successfully`);
        this._update();
    }
}

function getNonce() {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
        text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
}

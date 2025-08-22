(function () {
    try {
        const vscode = acquireVsCodeApi && acquireVsCodeApi();
        console.log('main.js loaded');

        function byId(id) { return document.getElementById(id); }
        function safeOn(id, evt, fn) {
            const el = byId(id);
            if (el) {
                el.addEventListener(evt, fn);
            } else {
                console.warn('Missing element for listener:', id);
            }
        }

        function switchView(view) {
            try {
                var chat = document.getElementById('chatSection');
                var config = document.getElementById('configSection');
                var roadmap = document.getElementById('roadmapSection');
                if (!chat || !config || !roadmap) {
                    console.warn('One or more sections missing:', { chat: !!chat, config: !!config, roadmap: !!roadmap });
                    return;
                }
                chat.style.display = (view === 'chat') ? 'block' : 'none';
                config.style.display = (view === 'config') ? 'block' : 'none';
                roadmap.style.display = (view === 'roadmap') ? 'block' : 'none';
                if (view === 'roadmap' && typeof window.populateRoadmap === 'function') {
                    window.populateRoadmap();
                }
            } catch (e) {
                console.error('switchView error:', e);
            }
        }

        function init() {
            // Initial UI state
            if (typeof scrollToBottom === 'function') scrollToBottom();
            if (typeof populateTaskSelector === 'function') populateTaskSelector();
            if (typeof addChatToHistory === 'function') addChatToHistory('Welcome Chat', new Date());

            // Seed demo data once to make UI look working
            seedDemoData();

            // Header buttons
            safeOn('newChatBtn', 'click', function () {
                console.log('CLICK newChatBtn');
                if (typeof startNewChat === 'function') startNewChat();
                if (typeof showChat === 'function') {
                    showChat();
                } else {
                    switchView('chat');
                }
            });
            safeOn('roadmapBtn', 'click', function () {
                console.log('CLICK roadmapBtn');
                if (typeof showRoadmap === 'function') {
                    showRoadmap();
                } else {
                    console.warn('showRoadmap not found, using switchView fallback');
                    switchView('roadmap');
                }
            });
            safeOn('configBtn', 'click', function () {
                console.log('CLICK configBtn');
                if (typeof showConfig === 'function') {
                    showConfig();
                } else {
                    console.warn('showConfig not found, using switchView fallback');
                    switchView('config');
                    if (typeof window.loadCurrentConfig === 'function') {
                        window.loadCurrentConfig();
                    } else if (typeof vscode !== 'undefined' && vscode && typeof vscode.postMessage === 'function') {
                        vscode.postMessage({ command: 'getConfig' });
                    }
                }
            });
            safeOn('deleteBtn', 'click', function () {
                console.log('CLICK deleteBtn');
                if (typeof startNewChat === 'function') startNewChat();
                if (typeof showChat === 'function') {
                    showChat();
                } else {
                    switchView('chat');
                }
            });

            // Sidebar + send
            safeOn('sidebarToggleBtn', 'click', function () { console.log('CLICK sidebarToggleBtn'); if (typeof toggleSidebar === 'function') toggleSidebar(); });
            safeOn('newChatSidebarBtn', 'click', function () {
                console.log('CLICK newChatSidebarBtn');
                if (typeof startNewChat === 'function') startNewChat();
                if (typeof showChat === 'function') {
                    showChat();
                } else {
                    switchView('chat');
                }
            });
            safeOn('sendButton', 'click', function () { console.log('CLICK sendButton'); if (typeof sendMessage === 'function') sendMessage(); });

            // Tabs
            [
                { id: 'tabProject', tab: 'project' },
                { id: 'tabRoles', tab: 'roles' },
                { id: 'tabPhases', tab: 'phases' },
                { id: 'tabTasks', tab: 'tasks' }
            ].forEach(function (t) {
                safeOn(t.id, 'click', function (e) {
                    console.log('CLICK tab', t.tab);
                    if (typeof showTab === 'function') {
                        showTab(t.tab, e);
                    } else {
                        // Fallback tab switch
                        try {
                            document.querySelectorAll('.tab-pane').forEach(function (p) { p.classList.remove('active'); });
                            var pane = document.getElementById(t.tab + 'Tab');
                            if (pane) pane.classList.add('active');
                            document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); });
                            var btn = document.getElementById(t.id);
                            if (btn) btn.classList.add('active');
                        } catch (err) {
                            console.error('Fallback tab switch error:', err);
                        }
                    }
                });
            });

            // Back buttons
            document.querySelectorAll('.back-btn').forEach(function (btn) {
                btn.addEventListener('click', function () {
                    console.log('CLICK back-btn');
                    if (typeof showChat === 'function') {
                        showChat();
                    } else {
                        switchView('chat');
                    }
                });
            });

            console.log('Event listeners wired (main.js)');
        }

        function seedDemoData() {
            try {
                if (window.__pmpSeeded) return;
                window.__pmpSeeded = true;

                // Seed roles
                var rolesBody = document.getElementById('rolesTableBody');
                if (rolesBody) {
                    var roleRows = rolesBody.querySelectorAll('tr');
                    if (roleRows.length > 0) {
                        var r0 = roleRows[0].querySelectorAll('input');
                        if (r0 && r0.length >= 4) {
                            r0[0].value = 'Developer';
                            r0[1].value = 'Alex Dev';
                            r0[2].value = 'alex@example.com';
                            r0[3].value = 'Build features, fix bugs';
                        }
                    }
                    if (typeof addRole === 'function') {
                        addRole();
                        var roleRows2 = rolesBody.querySelectorAll('tr');
                        if (roleRows2.length > 1) {
                            var r1 = roleRows2[1].querySelectorAll('input');
                            if (r1 && r1.length >= 4) {
                                r1[0].value = 'Project Manager';
                                r1[1].value = 'Sam PM';
                                r1[2].value = 'sam@example.com';
                                r1[3].value = 'Plan, track, coordinate';
                            }
                        }
                    }
                }

                // Seed phases & stories
                var phasesContainer = document.querySelector('.phases-container');
                if (phasesContainer) {
                    var existingPhases = phasesContainer.querySelectorAll('.phase-item');
                    if (existingPhases.length < 2 && typeof addPhase === 'function') {
                        addPhase();
                    }
                    var phases = phasesContainer.querySelectorAll('.phase-item');
                    phases.forEach(function (phase, idx) {
                        var name = phase.querySelector('.phase-name');
                        var status = phase.querySelector('.phase-status');
                        if (name) name.value = idx === 0 ? 'Planning' : 'Implementation';
                        if (status) status.value = idx === 0 ? 'in-progress' : 'not-started';

                        // Ensure at least one story
                        var storiesTbody = phase.querySelector('.stories-tbody');
                        if (storiesTbody) {
                            var srow = storiesTbody.querySelector('tr');
                            if (!srow && typeof addStory === 'function') {
                                // addStory expects the button element; use the add button
                                var addBtn = phase.querySelector('.stories-section .add-btn');
                                if (addBtn) addStory(addBtn);
                                srow = storiesTbody.querySelector('tr');
                            }
                            if (srow) {
                                var inputs = srow.querySelectorAll('input, textarea, select');
                                if (inputs.length >= 5) {
                                    inputs[0].value = idx === 0 ? 'US-101' : 'US-201';
                                    inputs[1].value = idx === 0 ? 'Define Requirements' : 'Build Feature A';
                                    inputs[2].value = idx === 0 ? 'Collect and document requirements.' : 'Implement core functionality.';
                                    inputs[3].value = idx === 0 ? 'high' : 'medium';
                                    inputs[4].value = idx === 0 ? '5' : '8';
                                }
                            }
                        }
                    });
                }

                // Seed tasks & subtasks
                var tasksContainer = document.querySelector('.tasks-container');
                if (tasksContainer) {
                    // Ensure at least two tasks
                    var existingTasks = tasksContainer.querySelectorAll('.task-item');
                    while (existingTasks.length < 2 && typeof addTask === 'function') {
                        addTask();
                        existingTasks = tasksContainer.querySelectorAll('.task-item');
                    }
                    existingTasks.forEach(function (task, idx) {
                        var tname = task.querySelector('.task-name');
                        var tphase = task.querySelector('.task-phase');
                        var tstatus = task.querySelector('.task-status');
                        if (tname) tname.value = idx === 0 ? 'Project Setup' : 'API Integration';
                        if (tphase) tphase.value = idx === 0 ? '1' : '2';
                        if (tstatus) tstatus.value = idx === 0 ? 'in-progress' : 'todo';

                        var subtTbody = task.querySelector('.subtasks-tbody');
                        if (subtTbody) {
                            var srows = subtTbody.querySelectorAll('tr');
                            if (srows.length === 0 && typeof addSubtask === 'function') {
                                var addSubBtn = task.querySelector('.subtasks-section .add-btn');
                                if (addSubBtn) addSubtask(addSubBtn);
                                srows = subtTbody.querySelectorAll('tr');
                            }
                            if (srows.length > 0) {
                                var s0 = srows[0].querySelectorAll('input, select');
                                if (s0.length >= 4) {
                                    s0[0].value = idx === 0 ? 'Init Repo' : 'Auth Wiring';
                                    s0[1].value = idx === 0 ? 'Initialize repository and tooling' : 'Connect auth endpoints';
                                    s0[2].value = idx === 0 ? 'Alex Dev' : 'Alex Dev';
                                    s0[3].value = idx === 0 ? 'done' : 'in-progress';
                                }
                            }
                        }
                    });
                }

                // Refresh task selector after seeding
                if (typeof populateTaskSelector === 'function') populateTaskSelector();

                // Seed a couple of chat messages
                if (typeof addMessageToChat === 'function') {
                    addMessageToChat({ role: 'assistant', content: 'Demo loaded. How can I help?', timestamp: new Date() });
                    addMessageToChat({ role: 'user', content: 'Show me the roadmap for Phase 1.', timestamp: new Date() });
                }
                if (typeof addChatToHistory === 'function') {
                    addChatToHistory('Roadmap Review', new Date());
                }
            } catch (e) {
                console.error('seedDemoData error:', e);
            }
        }

        if (document.readyState === 'loading') {
            window.addEventListener('load', init);
        } else {
            init();
        }
    } catch (e) {
        console.error('Error in main.js init:', e);
    }
})();



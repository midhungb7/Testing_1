// ============================================================
// modules.js — Pluggable Module Renderer
// ============================================================
// This is the heart of Campus Flow's modularity.
// Each event can enable different "modules" (features):
//   - registration   → Register button, count, deadline
//   - schedule       → Timeline of sessions
//   - announcements  → Latest news for this event
//   - team_formation → Create/Join team buttons
//   - voting         → Poll with vote counts
//   - leaderboard    → Ranked table of participants
//   - qr_checkin     → QR code for attendance
//
// HOW IT WORKS:
//   1. The event detail page calls loadModules(eventId, container)
//   2. We fetch all active modules for that event from the database
//   3. For each module, we call the appropriate render function
//   4. Each render function creates HTML and inserts it into the container
//
// WHY THIS DESIGN?
//   By separating modules into independent render functions,
//   organizers can enable/disable features per event without
//   any code changes. Each event becomes a customizable microsite.
// ============================================================


/**
 * Main entry point — load and render all active modules for an event.
 * 
 * @param {string}      eventId   - UUID of the event
 * @param {HTMLElement}  container - DOM element to render modules into
 * @param {object}       event    - The full event object (for context)
 * 
 * HOW TO USE:
 *   In event.html, after fetching the event:
 *     const container = document.getElementById('modules-container');
 *     await loadModules(event.id, container, event);
 */
async function loadModules(eventId, container, event) {
    // Clear existing content
    container.innerHTML = '<div class="text-center py-4"><div class="spinner-border text-primary" role="status"><span class="visually-hidden">Loading modules...</span></div></div>';

    // Fetch all active modules from the database
    const modules = await fetchEventModules(eventId);

    if (modules.length === 0) {
        container.innerHTML = '<p class="text-muted text-center py-4">No modules are active for this event.</p>';
        return;
    }

    // Clear loading spinner
    container.innerHTML = '';

    // Render each module in order
    // We use a defined order so modules appear consistently
    const moduleOrder = [
        'registration', 'schedule', 'announcements',
        'team_formation', 'voting', 'leaderboard', 'qr_checkin'
    ];

    // Sort modules by our preferred order
    const sortedModules = modules.sort((a, b) => {
        return moduleOrder.indexOf(a.module_type) - moduleOrder.indexOf(b.module_type);
    });

    for (const mod of sortedModules) {
        const section = document.createElement('div');
        section.className = 'module-section mb-4';
        section.id = `module-${mod.module_type}`;
        container.appendChild(section);

        // Call the appropriate render function based on module type
        switch (mod.module_type) {
            case 'registration':
                await renderRegistrationModule(section, mod, event);
                break;
            case 'schedule':
                renderScheduleModule(section, mod, event);
                break;
            case 'announcements':
                await renderAnnouncementsModule(section, mod, event);
                break;
            case 'team_formation':
                await renderTeamFormationModule(section, mod, event);
                break;
            case 'voting':
                await renderVotingModule(section, mod, event);
                break;
            case 'leaderboard':
                await renderLeaderboardModule(section, mod, event);
                break;
            case 'qr_checkin':
                await renderQRCheckinModule(section, mod, event);
                break;
            default:
                section.innerHTML = `<div class="alert alert-warning">Unknown module: ${mod.module_type}</div>`;
        }
    }
}


// ============================================================
// INDIVIDUAL MODULE RENDERERS
// ============================================================
// Each function below renders one type of module.
// They all follow the same pattern:
//   1. Create a card container
//   2. Fetch any needed data from Supabase
//   3. Build the HTML
//   4. Attach event listeners for interactivity
// ============================================================


/**
 * Registration Module
 * Shows: Register button, registration count, deadline
 */
async function renderRegistrationModule(container, mod, event) {
    const user = await getUser();
    const count = await getRegistrationCount(event.id);
    const config = mod.config || {};
    const deadline = config.deadline ? new Date(config.deadline) : null;
    const maxSeats = config.max_seats || null;
    const isDeadlinePassed = deadline && new Date() > deadline;
    const isFull = maxSeats && count >= maxSeats;

    // Check if user is already registered
    let myRegistration = null;
    if (user) {
        myRegistration = await getMyRegistration(event.id, user.id);
    }

    const deadlineStr = deadline
        ? `<p class="text-muted mb-2"><i class="bi bi-clock"></i> Deadline: ${deadline.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>`
        : '';

    const seatsStr = maxSeats
        ? `<p class="text-muted mb-2"><i class="bi bi-people"></i> ${count} / ${maxSeats} registered</p>`
        : `<p class="text-muted mb-2"><i class="bi bi-people"></i> ${count} registered</p>`;

    let buttonHtml = '';
    if (myRegistration && myRegistration.status !== 'cancelled') {
        buttonHtml = `<button class="btn btn-success btn-lg w-100" disabled><i class="bi bi-check-circle"></i> You're Registered!</button>`;
    } else if (!user) {
        buttonHtml = `<a href="/login.html" class="btn btn-primary btn-lg w-100"><i class="bi bi-box-arrow-in-right"></i> Login to Register</a>`;
    } else if (isDeadlinePassed) {
        buttonHtml = `<button class="btn btn-secondary btn-lg w-100" disabled><i class="bi bi-x-circle"></i> Registration Closed</button>`;
    } else if (isFull) {
        buttonHtml = `<button class="btn btn-secondary btn-lg w-100" disabled><i class="bi bi-x-circle"></i> Event Full</button>`;
    } else {
        buttonHtml = `<button class="btn btn-primary btn-lg w-100" id="btn-register" onclick="handleRegister('${event.id}')"><i class="bi bi-pencil-square"></i> Register Now</button>`;
    }

    container.innerHTML = `
        <div class="card border-0 shadow-sm">
            <div class="card-body p-4">
                <h5 class="card-title mb-3"><i class="bi bi-clipboard-check text-primary"></i> Registration</h5>
                ${deadlineStr}
                ${seatsStr}
                <div id="register-btn-container">
                    ${buttonHtml}
                </div>
                <div id="register-message" class="mt-3"></div>
            </div>
        </div>
    `;
}


/**
 * Handle the Register Now button click.
 * Inserts a registration and updates the UI.
 */
async function handleRegister(eventId) {
    const user = await getUser();
    if (!user) {
        window.location.href = '/login.html';
        return;
    }

    const btn = document.getElementById('btn-register');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Registering...';

    const { data, error } = await registerForEvent(eventId, user.id);
    const msgDiv = document.getElementById('register-message');

    if (error) {
        msgDiv.innerHTML = `<div class="alert alert-danger">${error.message}</div>`;
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-pencil-square"></i> Register Now';
        return;
    }

    // Success!
    document.getElementById('register-btn-container').innerHTML = `
        <button class="btn btn-success btn-lg w-100" disabled>
            <i class="bi bi-check-circle"></i> You're Registered!
        </button>
    `;
    msgDiv.innerHTML = `
        <div class="alert alert-success">
            <strong>Registration confirmed!</strong><br>
            Your QR token: <code>${data.qr_token}</code><br>
            <small>Save this token for check-in.</small>
        </div>
    `;
}


/**
 * Schedule Module
 * Shows: Timeline of sessions with time, title, speaker
 */
function renderScheduleModule(container, mod, event) {
    const config = mod.config || {};
    const sessions = config.sessions || [];

    if (sessions.length === 0) {
        container.innerHTML = `
            <div class="card border-0 shadow-sm">
                <div class="card-body p-4">
                    <h5 class="card-title mb-3"><i class="bi bi-calendar-event text-primary"></i> Schedule</h5>
                    <p class="text-muted">Schedule will be announced soon.</p>
                </div>
            </div>
        `;
        return;
    }

    const sessionsHtml = sessions.map((s, i) => `
        <div class="d-flex align-items-start mb-3 ${i < sessions.length - 1 ? 'pb-3 border-bottom' : ''}">
            <div class="schedule-time text-primary fw-bold me-3" style="min-width: 60px;">
                ${s.time || ''}
            </div>
            <div>
                <h6 class="mb-1">${s.title || 'Untitled Session'}</h6>
                ${s.speaker ? `<small class="text-muted"><i class="bi bi-person"></i> ${s.speaker}</small>` : ''}
            </div>
        </div>
    `).join('');

    container.innerHTML = `
        <div class="card border-0 shadow-sm">
            <div class="card-body p-4">
                <h5 class="card-title mb-3"><i class="bi bi-calendar-event text-primary"></i> Schedule</h5>
                ${sessionsHtml}
            </div>
        </div>
    `;
}


/**
 * Announcements Module
 * Shows: Latest announcements for this event
 */
async function renderAnnouncementsModule(container, mod, event) {
    const announcements = await fetchEventAnnouncements(event.id);

    if (announcements.length === 0) {
        container.innerHTML = `
            <div class="card border-0 shadow-sm">
                <div class="card-body p-4">
                    <h5 class="card-title mb-3"><i class="bi bi-megaphone text-primary"></i> Announcements</h5>
                    <p class="text-muted">No announcements yet. Check back later!</p>
                </div>
            </div>
        `;
        return;
    }

    const announcementsHtml = announcements.map(a => `
        <div class="announcement-item mb-3 pb-3 border-bottom">
            <h6 class="mb-1">${a.title}</h6>
            <p class="mb-1">${a.body || ''}</p>
            <small class="text-muted">
                ${a.profiles?.name ? `By ${a.profiles.name} • ` : ''}
                ${new Date(a.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </small>
        </div>
    `).join('');

    container.innerHTML = `
        <div class="card border-0 shadow-sm">
            <div class="card-body p-4">
                <h5 class="card-title mb-3"><i class="bi bi-megaphone text-primary"></i> Announcements</h5>
                ${announcementsHtml}
            </div>
        </div>
    `;
}


/**
 * Team Formation Module
 * Shows: Create Team / Join Team buttons, list of teams
 */
async function renderTeamFormationModule(container, mod, event) {
    const user = await getUser();

    // Fetch existing teams for this event
    const { data: teams, error } = await supabaseClient
        .from('teams')
        .select('*, profiles(name)')
        .eq('event_id', event.id)
        .order('created_at', { ascending: true });

    const teamsList = (teams || []).map(t => `
        <div class="d-flex justify-content-between align-items-center mb-2 p-2 rounded bg-light">
            <div>
                <strong>${t.name}</strong>
                <br><small class="text-muted">${(t.members || []).length} member(s)</small>
            </div>
            ${user ? `<button class="btn btn-sm btn-outline-primary" onclick="joinTeam('${t.id}', '${event.id}')">Join</button>` : ''}
        </div>
    `).join('');

    container.innerHTML = `
        <div class="card border-0 shadow-sm">
            <div class="card-body p-4">
                <h5 class="card-title mb-3"><i class="bi bi-people text-primary"></i> Teams</h5>
                ${user ? `
                    <div class="mb-3">
                        <div class="input-group">
                            <input type="text" class="form-control" id="team-name-input" placeholder="Enter team name...">
                            <button class="btn btn-primary" onclick="handleCreateTeam('${event.id}')">Create Team</button>
                        </div>
                    </div>
                ` : '<p class="text-muted mb-3"><a href="/login.html">Login</a> to create or join a team.</p>'}
                <div id="teams-list">
                    ${teamsList || '<p class="text-muted">No teams yet. Be the first to create one!</p>'}
                </div>
                <div id="team-message"></div>
            </div>
        </div>
    `;
}


/**
 * Handle creating a new team.
 */
async function handleCreateTeam(eventId) {
    const user = await getUser();
    if (!user) return;

    const nameInput = document.getElementById('team-name-input');
    const name = nameInput.value.trim();
    if (!name) {
        document.getElementById('team-message').innerHTML = '<div class="alert alert-warning mt-2">Please enter a team name.</div>';
        return;
    }

    const { data, error } = await supabaseClient
        .from('teams')
        .insert({
            event_id: eventId,
            name: name,
            created_by: user.id,
            members: [user.id]
        })
        .select()
        .single();

    if (error) {
        document.getElementById('team-message').innerHTML = `<div class="alert alert-danger mt-2">${error.message}</div>`;
        return;
    }

    document.getElementById('team-message').innerHTML = `<div class="alert alert-success mt-2">Team "${name}" created!</div>`;
    nameInput.value = '';

    // Refresh the module to show the new team
    const section = document.getElementById('module-team_formation');
    if (section) {
        const mod = { config: {} };
        await renderTeamFormationModule(section, mod, { id: eventId });
    }
}


/**
 * Handle joining a team.
 */
async function joinTeam(teamId, eventId) {
    const user = await getUser();
    if (!user) return;

    // Fetch current team data
    const { data: team } = await supabaseClient
        .from('teams')
        .select('*')
        .eq('id', teamId)
        .single();

    if (!team) return;

    // Add user to members array
    const members = team.members || [];
    if (members.includes(user.id)) {
        document.getElementById('team-message').innerHTML = '<div class="alert alert-info mt-2">You\'re already in this team!</div>';
        return;
    }

    members.push(user.id);

    const { error } = await supabaseClient
        .from('teams')
        .update({ members })
        .eq('id', teamId);

    if (error) {
        document.getElementById('team-message').innerHTML = `<div class="alert alert-danger mt-2">${error.message}</div>`;
        return;
    }

    document.getElementById('team-message').innerHTML = '<div class="alert alert-success mt-2">Joined team!</div>';
}


/**
 * Voting Module
 * Shows: Vote options with current counts
 */
async function renderVotingModule(container, mod, event) {
    const user = await getUser();
    const config = mod.config || {};
    const question = config.question || 'Cast your vote';
    const options = config.options || [];
    const voteCounts = await getVoteCounts(event.id);

    // Check if user already voted
    let userVote = null;
    if (user) {
        const { data } = await supabaseClient
            .from('votes')
            .select('option_id')
            .eq('event_id', event.id)
            .eq('user_id', user.id)
            .maybeSingle();
        userVote = data?.option_id;
    }

    const totalVotes = Object.values(voteCounts).reduce((a, b) => a + b, 0);

    const optionsHtml = options.map(opt => {
        const count = voteCounts[opt.id] || 0;
        const percentage = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
        const isSelected = userVote === opt.id;

        return `
            <div class="vote-option mb-3 p-3 rounded border ${isSelected ? 'border-primary bg-primary bg-opacity-10' : ''}" 
                 style="cursor: ${user ? 'pointer' : 'default'}"
                 onclick="${user ? `handleVote('${event.id}', '${opt.id}')` : ''}">
                <div class="d-flex justify-content-between mb-1">
                    <span>${isSelected ? '<i class="bi bi-check-circle-fill text-primary"></i> ' : ''}${opt.label}</span>
                    <span class="text-muted">${count} vote${count !== 1 ? 's' : ''} (${percentage}%)</span>
                </div>
                <div class="progress" style="height: 8px;">
                    <div class="progress-bar" style="width: ${percentage}%"></div>
                </div>
            </div>
        `;
    }).join('');

    container.innerHTML = `
        <div class="card border-0 shadow-sm">
            <div class="card-body p-4">
                <h5 class="card-title mb-3"><i class="bi bi-bar-chart text-primary"></i> ${question}</h5>
                ${!user ? '<p class="text-muted mb-3"><a href="/login.html">Login</a> to cast your vote.</p>' : ''}
                ${optionsHtml}
                <small class="text-muted">${totalVotes} total vote${totalVotes !== 1 ? 's' : ''}</small>
            </div>
        </div>
    `;
}


/**
 * Handle a vote click.
 */
async function handleVote(eventId, optionId) {
    const user = await getUser();
    if (!user) return;

    await castVote(eventId, user.id, optionId);

    // Re-render the voting module
    const section = document.getElementById('module-voting');
    if (section) {
        const modules = await fetchEventModules(eventId);
        const votingMod = modules.find(m => m.module_type === 'voting');
        if (votingMod) {
            await renderVotingModule(section, votingMod, { id: eventId });
        }
    }
}


/**
 * Leaderboard Module
 * Shows: Ranked table of participants
 */
async function renderLeaderboardModule(container, mod, event) {
    const config = mod.config || {};
    const metric = config.metric || 'points';
    const entries = config.entries || [];

    // If no pre-configured entries, show registration-based leaderboard
    if (entries.length === 0) {
        // Use registrations as a simple leaderboard (by attendance)
        const regs = await fetchEventRegistrations(event.id);
        const attendees = regs.filter(r => r.status === 'attended');

        if (attendees.length === 0) {
            container.innerHTML = `
                <div class="card border-0 shadow-sm">
                    <div class="card-body p-4">
                        <h5 class="card-title mb-3"><i class="bi bi-trophy text-primary"></i> Leaderboard</h5>
                        <p class="text-muted">No leaderboard data yet.</p>
                    </div>
                </div>
            `;
            return;
        }

        const rowsHtml = attendees.map((r, i) => `
            <tr>
                <td>${i + 1}</td>
                <td>${r.profiles?.name || 'Unknown'}</td>
                <td><span class="badge bg-success">Attended</span></td>
            </tr>
        `).join('');

        container.innerHTML = `
            <div class="card border-0 shadow-sm">
                <div class="card-body p-4">
                    <h5 class="card-title mb-3"><i class="bi bi-trophy text-primary"></i> Leaderboard</h5>
                    <div class="table-responsive">
                        <table class="table table-hover">
                            <thead><tr><th>#</th><th>Name</th><th>Status</th></tr></thead>
                            <tbody>${rowsHtml}</tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        return;
    }

    // Render pre-configured leaderboard entries
    const rowsHtml = entries
        .sort((a, b) => (b.score || 0) - (a.score || 0))
        .map((entry, i) => `
            <tr>
                <td>${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</td>
                <td>${entry.name || 'Unknown'}</td>
                <td>${entry.score || 0} ${metric}</td>
            </tr>
        `).join('');

    container.innerHTML = `
        <div class="card border-0 shadow-sm">
            <div class="card-body p-4">
                <h5 class="card-title mb-3"><i class="bi bi-trophy text-primary"></i> Leaderboard</h5>
                <div class="table-responsive">
                    <table class="table table-hover">
                        <thead><tr><th>#</th><th>Name</th><th>${metric.charAt(0).toUpperCase() + metric.slice(1)}</th></tr></thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            </div>
        </div>
    `;
}


/**
 * QR Check-in Module
 * Shows: User's QR token after registration
 */
async function renderQRCheckinModule(container, mod, event) {
    const user = await getUser();

    if (!user) {
        container.innerHTML = `
            <div class="card border-0 shadow-sm">
                <div class="card-body p-4">
                    <h5 class="card-title mb-3"><i class="bi bi-qr-code text-primary"></i> QR Check-in</h5>
                    <p class="text-muted"><a href="/login.html">Login</a> and register to get your QR check-in code.</p>
                </div>
            </div>
        `;
        return;
    }

    const registration = await getMyRegistration(event.id, user.id);

    if (!registration || registration.status === 'cancelled') {
        container.innerHTML = `
            <div class="card border-0 shadow-sm">
                <div class="card-body p-4">
                    <h5 class="card-title mb-3"><i class="bi bi-qr-code text-primary"></i> QR Check-in</h5>
                    <p class="text-muted">Register for this event to get your QR check-in code.</p>
                </div>
            </div>
        `;
        return;
    }

    // Generate a QR code using a free API
    const qrToken = registration.qr_token;
    const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrToken)}`;

    container.innerHTML = `
        <div class="card border-0 shadow-sm">
            <div class="card-body p-4 text-center">
                <h5 class="card-title mb-3"><i class="bi bi-qr-code text-primary"></i> QR Check-in</h5>
                <img src="${qrImageUrl}" alt="QR Code" class="mb-3 rounded" style="max-width: 200px;">
                <p class="mb-1"><strong>Your Token:</strong></p>
                <p class="font-monospace bg-light p-2 rounded user-select-all">${qrToken}</p>
                <small class="text-muted">Show this QR code at the venue for check-in.</small>
                ${registration.status === 'attended' ? '<div class="alert alert-success mt-3"><i class="bi bi-check-circle"></i> You\'ve been checked in!</div>' : ''}
            </div>
        </div>
    `;
}

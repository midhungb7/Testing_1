// ============================================================
// events.js — Event CRUD & Filtering
// ============================================================
// This file handles all event-related database operations:
//   - Fetching published events (for the student discovery page)
//   - Fetching a single event by slug (for the event detail page)
//   - Creating new events (for organizers)
//   - Updating events (for organizers)
//   - Client-side filtering (search, date, type, group)
//
// IMPORTANT CONCEPT — QUERYING WITH SUPABASE:
//   supabaseClient.from('events') gives us a query builder.
//   We chain methods like .select(), .eq(), .order() etc.
//   The query runs when we await it, and returns { data, error }.
//   RLS policies automatically filter results based on who's logged in.
// ============================================================


/**
 * Fetch all published/ongoing events for the student discovery page.
 * 
 * This query:
 *   1. Selects events with status 'published' or 'ongoing'
 *   2. Joins the groups table to get group name & logo
 *   3. Orders by start_date (nearest events first)
 * 
 * @returns {Array} Array of event objects with group info
 * 
 * WHY .select('*, groups(*)') ?
 *   This is Supabase's way of doing a JOIN.
 *   It says: "Give me all event columns, AND also embed
 *   the related groups row as a nested object."
 *   So each event in the result will have event.groups.name, etc.
 */
async function fetchPublishedEvents() {
    const { data, error } = await supabaseClient
        .from('events')
        .select('*, groups(*)')
        .in('status', ['published', 'ongoing'])
        .order('start_date', { ascending: true });

    if (error) {
        console.error('Error fetching events:', error.message);
        return [];
    }

    return data || [];
}


/**
 * Fetch a single event by its slug.
 * Used on the event detail page (event.html?event=techfest-2026).
 * 
 * @param {string} slug - The event's URL-friendly identifier
 * @returns {object|null} The event with group info, or null
 * 
 * .single() tells Supabase we expect exactly one result.
 * If zero or multiple rows match, it returns an error.
 */
async function fetchEventBySlug(slug) {
    const { data, error } = await supabaseClient
        .from('events')
        .select('*, groups(*)')
        .eq('slug', slug)
        .single();

    if (error) {
        console.error('Error fetching event:', error.message);
        return null;
    }

    return data;
}


/**
 * Fetch all events for a specific group (used in organizer dashboard).
 * 
 * @param {string} groupId - The group's UUID
 * @returns {Array} Array of events
 * 
 * Unlike fetchPublishedEvents, this returns ALL statuses
 * (draft, published, ongoing, archived) because organizers
 * need to see and manage everything.
 * RLS policies ensure organizers only see their own group's events.
 */
async function fetchEventsByGroup(groupId) {
    const { data, error } = await supabaseClient
        .from('events')
        .select('*, groups(*)')
        .eq('group_id', groupId)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching group events:', error.message);
        return [];
    }

    return data || [];
}


/**
 * Fetch all events created by a specific user.
 * Useful for the organizer dashboard's "My Events" section.
 * 
 * @param {string} userId - The organizer's profile UUID
 * @returns {Array} Array of events
 */
async function fetchMyEvents(userId) {
    const { data, error } = await supabaseClient
        .from('events')
        .select('*, groups(*)')
        .eq('created_by', userId)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching my events:', error.message);
        return [];
    }

    return data || [];
}


/**
 * Create a new event.
 * 
 * @param {object} eventData - Object containing all event fields:
 *   {
 *     group_id:     UUID of the organizing group,
 *     title:        "TechFest 2026",
 *     slug:         "techfest-2026",
 *     description:  "The biggest tech event...",
 *     banner_url:   "https://...",
 *     event_type:   "technical",
 *     status:       "draft" or "published",
 *     start_date:   "2026-07-01T09:00:00Z",
 *     end_date:     "2026-07-03T18:00:00Z",
 *     location:     "Main Auditorium",
 *     theme_config: { primary_color: "#7F77DD", font: "Inter", layout: "centered" },
 *     modules:      ["registration", "schedule"],
 *     created_by:   UUID of the logged-in organizer
 *   }
 * @returns {object} { data, error }
 * 
 * .select() at the end tells Supabase to return the created row
 * (so we can get the auto-generated id).
 * .single() because we're inserting exactly one row.
 */
async function createEvent(eventData) {
    const { data, error } = await supabaseClient
        .from('events')
        .insert(eventData)
        .select()
        .single();

    if (error) {
        console.error('Error creating event:', error.message);
        return { data: null, error };
    }

    return { data, error: null };
}


/**
 * Update an existing event.
 * 
 * @param {string} eventId    - UUID of the event to update
 * @param {object} updateData - Object with fields to update
 *                               (only include changed fields)
 * @returns {object} { data, error }
 */
async function updateEvent(eventId, updateData) {
    const { data, error } = await supabaseClient
        .from('events')
        .update(updateData)
        .eq('id', eventId)
        .select()
        .single();

    if (error) {
        console.error('Error updating event:', error.message);
        return { data: null, error };
    }

    return { data, error: null };
}


/**
 * Register the current user for an event.
 * 
 * @param {string} eventId - UUID of the event
 * @param {string} userId  - UUID of the user
 * @returns {object} { data, error } — data includes the qr_token
 * 
 * The qr_token is auto-generated by the database
 * (see the DEFAULT in the schema). We return it so the
 * UI can show the user their unique check-in code.
 */
async function registerForEvent(eventId, userId) {
    const { data, error } = await supabaseClient
        .from('registrations')
        .insert({
            event_id: eventId,
            user_id: userId
        })
        .select()
        .single();

    if (error) {
        // Check if it's a duplicate registration
        if (error.code === '23505') {
            return { data: null, error: { message: 'You are already registered for this event.' } };
        }
        console.error('Error registering:', error.message);
        return { data: null, error };
    }

    return { data, error: null };
}


/**
 * Get the current user's registration for a specific event.
 * 
 * @param {string} eventId - UUID of the event
 * @param {string} userId  - UUID of the user
 * @returns {object|null} The registration row, or null if not registered
 */
async function getMyRegistration(eventId, userId) {
    const { data, error } = await supabaseClient
        .from('registrations')
        .select('*')
        .eq('event_id', eventId)
        .eq('user_id', userId)
        .maybeSingle();

    if (error) {
        console.error('Error checking registration:', error.message);
        return null;
    }

    return data;
}


/**
 * Get the total registration count for an event.
 * 
 * @param {string} eventId - UUID of the event
 * @returns {number} The count of non-cancelled registrations
 * 
 * .neq('status', 'cancelled') excludes cancelled registrations
 * so the count is accurate.
 * 
 * We use { count: 'exact', head: true } to get JUST the count
 * without downloading all the rows — much faster.
 */
async function getRegistrationCount(eventId) {
    const { count, error } = await supabaseClient
        .from('registrations')
        .select('*', { count: 'exact', head: true })
        .eq('event_id', eventId)
        .neq('status', 'cancelled');

    if (error) {
        console.error('Error counting registrations:', error.message);
        return 0;
    }

    return count || 0;
}


/**
 * Fetch all registrations for an event (organizer view).
 * Includes profile info for each registered user.
 * 
 * @param {string} eventId - UUID of the event
 * @returns {Array} Array of registrations with user profiles
 */
async function fetchEventRegistrations(eventId) {
    const { data, error } = await supabaseClient
        .from('registrations')
        .select('*, profiles(*)')
        .eq('event_id', eventId)
        .order('registered_at', { ascending: false });

    if (error) {
        console.error('Error fetching registrations:', error.message);
        return [];
    }

    return data || [];
}


/**
 * Mark a registration as attended (check-in).
 * Sets the status to 'attended' and records the check-in time.
 * 
 * @param {string} registrationId - UUID of the registration
 * @returns {object} { data, error }
 */
async function markAttended(registrationId) {
    const { data, error } = await supabaseClient
        .from('registrations')
        .update({
            status: 'attended',
            check_in_time: new Date().toISOString()
        })
        .eq('id', registrationId)
        .select()
        .single();

    if (error) {
        console.error('Error marking attended:', error.message);
        return { data: null, error };
    }

    return { data, error: null };
}


/**
 * Fetch modules for an event.
 * 
 * @param {string} eventId - UUID of the event
 * @returns {Array} Array of active module configurations
 */
async function fetchEventModules(eventId) {
    const { data, error } = await supabaseClient
        .from('modules')
        .select('*')
        .eq('event_id', eventId)
        .eq('is_active', true);

    if (error) {
        console.error('Error fetching modules:', error.message);
        return [];
    }

    return data || [];
}


/**
 * Create a module for an event.
 * 
 * @param {object} moduleData - { event_id, module_type, config, is_active }
 * @returns {object} { data, error }
 */
async function createModule(moduleData) {
    const { data, error } = await supabaseClient
        .from('modules')
        .insert(moduleData)
        .select()
        .single();

    if (error) {
        console.error('Error creating module:', error.message);
        return { data: null, error };
    }

    return { data, error: null };
}


/**
 * Fetch all groups (for dropdowns, filters, etc.)
 * 
 * @returns {Array} Array of group objects
 */
async function fetchAllGroups() {
    const { data, error } = await supabaseClient
        .from('groups')
        .select('*')
        .order('name', { ascending: true });

    if (error) {
        console.error('Error fetching groups:', error.message);
        return [];
    }

    return data || [];
}


/**
 * Fetch the group(s) created by a specific user.
 * Used in the organizer dashboard.
 * 
 * @param {string} userId - UUID of the organizer
 * @returns {Array} Array of group objects
 */
async function fetchMyGroups(userId) {
    const { data, error } = await supabaseClient
        .from('groups')
        .select('*')
        .eq('created_by', userId);

    if (error) {
        console.error('Error fetching my groups:', error.message);
        return [];
    }

    return data || [];
}


/**
 * Create a new group.
 * 
 * @param {object} groupData - { name, slug, description, logo_url, created_by }
 * @returns {object} { data, error }
 */
async function createGroup(groupData) {
    const { data, error } = await supabaseClient
        .from('groups')
        .insert(groupData)
        .select()
        .single();

    if (error) {
        console.error('Error creating group:', error.message);
        return { data: null, error };
    }

    return { data, error: null };
}


/**
 * Post an announcement.
 * 
 * @param {object} announcementData - { event_id, group_id, title, body, created_by }
 * @returns {object} { data, error }
 */
async function createAnnouncement(announcementData) {
    const { data, error } = await supabaseClient
        .from('announcements')
        .insert(announcementData)
        .select()
        .single();

    if (error) {
        console.error('Error creating announcement:', error.message);
        return { data: null, error };
    }

    return { data, error: null };
}


/**
 * Fetch announcements for an event.
 * 
 * @param {string} eventId - UUID of the event
 * @returns {Array} Array of announcement objects
 */
async function fetchEventAnnouncements(eventId) {
    const { data, error } = await supabaseClient
        .from('announcements')
        .select('*, profiles(name)')
        .eq('event_id', eventId)
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching announcements:', error.message);
        return [];
    }

    return data || [];
}


/**
 * Cast a vote.
 * 
 * @param {string} eventId  - UUID of the event
 * @param {string} userId   - UUID of the voter
 * @param {string} optionId - The option key being voted for
 * @returns {object} { data, error }
 */
async function castVote(eventId, userId, optionId) {
    const { data, error } = await supabaseClient
        .from('votes')
        .upsert({
            event_id: eventId,
            user_id: userId,
            option_id: optionId
        }, {
            onConflict: 'event_id,user_id'
        })
        .select()
        .single();

    if (error) {
        console.error('Error casting vote:', error.message);
        return { data: null, error };
    }

    return { data, error: null };
}


/**
 * Get vote counts for an event (grouped by option).
 * 
 * @param {string} eventId - UUID of the event
 * @returns {object} Map of optionId → count, e.g. { "opt1": 12, "opt2": 8 }
 */
async function getVoteCounts(eventId) {
    const { data, error } = await supabaseClient
        .from('votes')
        .select('option_id')
        .eq('event_id', eventId);

    if (error) {
        console.error('Error fetching votes:', error.message);
        return {};
    }

    // Count votes per option client-side
    const counts = {};
    (data || []).forEach(vote => {
        counts[vote.option_id] = (counts[vote.option_id] || 0) + 1;
    });

    return counts;
}


// ============================================================
// CLIENT-SIDE FILTERING UTILITIES
// ============================================================
// These functions filter an already-loaded array of events
// in memory. This is faster than making new database queries
// for each filter change.
// ============================================================

/**
 * Filter events by search query.
 * Searches in title, description, group name, and location.
 * 
 * @param {Array} events - Array of event objects
 * @param {string} query - Search string
 * @returns {Array} Filtered events
 */
function filterBySearch(events, query) {
    if (!query || query.trim() === '') return events;

    const q = query.toLowerCase().trim();
    return events.filter(event => {
        return (
            (event.title && event.title.toLowerCase().includes(q)) ||
            (event.description && event.description.toLowerCase().includes(q)) ||
            (event.location && event.location.toLowerCase().includes(q)) ||
            (event.groups?.name && event.groups.name.toLowerCase().includes(q))
        );
    });
}


/**
 * Filter events by date range.
 * 
 * @param {Array} events - Array of event objects
 * @param {string} range - 'all' | 'today' | 'week' | 'upcoming'
 * @returns {Array} Filtered events
 */
function filterByDate(events, range) {
    if (!range || range === 'all') return events;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const weekEnd = new Date(today);
    weekEnd.setDate(weekEnd.getDate() + 7);

    return events.filter(event => {
        const start = new Date(event.start_date);

        switch (range) {
            case 'today':
                return start >= today && start < tomorrow;
            case 'week':
                return start >= today && start < weekEnd;
            case 'upcoming':
                return start >= today;
            default:
                return true;
        }
    });
}


/**
 * Filter events by event type.
 * 
 * @param {Array} events - Array of event objects
 * @param {string} type  - Event type string, or 'all'
 * @returns {Array} Filtered events
 */
function filterByType(events, type) {
    if (!type || type === 'all') return events;
    return events.filter(event => event.event_type === type);
}


/**
 * Filter events by group.
 * 
 * @param {Array} events  - Array of event objects
 * @param {string} groupId - Group UUID, or 'all'
 * @returns {Array} Filtered events
 */
function filterByGroup(events, groupId) {
    if (!groupId || groupId === 'all') return events;
    return events.filter(event => event.group_id === groupId);
}


/**
 * Apply all filters at once.
 * This is the main function called by the discovery page
 * whenever any filter changes.
 * 
 * @param {Array}  events  - Full array of events (unfiltered)
 * @param {object} filters - { search, dateRange, type, groupId }
 * @returns {Array} Events that match ALL filters
 */
function applyAllFilters(events, filters) {
    let result = events;

    if (filters.search) {
        result = filterBySearch(result, filters.search);
    }
    if (filters.dateRange) {
        result = filterByDate(result, filters.dateRange);
    }
    if (filters.type) {
        result = filterByType(result, filters.type);
    }
    if (filters.groupId) {
        result = filterByGroup(result, filters.groupId);
    }

    return result;
}

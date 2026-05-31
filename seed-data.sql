-- ============================================================
-- CAMPUS FLOW — Quick Test Seed Data
-- ============================================================
-- RUN THIS after you've signed up your first user through
-- the login.html page. It creates sample groups and events
-- so you can immediately see the app working.
--
-- INSTRUCTIONS:
--   1. Sign up a user through login.html (as an organizer)
--   2. Go to Supabase → Authentication → Users
--   3. Copy that user's UUID
--   4. Find the TWO lines below marked ← PASTE YOUR USER UUID
--   5. Replace 'REPLACE-WITH-YOUR-USER-UUID' with your actual UUID
--   6. Run this entire script in the Supabase SQL Editor
-- ============================================================

-- Step 1: Set your user UUID here
DO $$
DECLARE
    organizer_id UUID := 'REPLACE-WITH-YOUR-USER-UUID';  -- ← PASTE YOUR USER UUID HERE
    group1_id UUID;
    group2_id UUID;
    group3_id UUID;
    event1_id UUID;
    event2_id UUID;
    event3_id UUID;
    event4_id UUID;
    event5_id UUID;
BEGIN

-- Step 2: Also make this user an admin (so you can test the admin panel)
UPDATE profiles SET role = 'admin' WHERE id = organizer_id;

-- ============================================================
-- GROUPS
-- ============================================================
INSERT INTO groups (id, name, slug, description, created_by) VALUES
    (gen_random_uuid(), 'Coding Club', 'coding-club', 'Building the future, one line of code at a time. We organize hackathons, coding workshops, and tech talks.', organizer_id)
RETURNING id INTO group1_id;

INSERT INTO groups (id, name, slug, description, created_by) VALUES
    (gen_random_uuid(), 'Cultural Committee', 'cultural-committee', 'Celebrating art, music, dance, and drama. We bring culture alive on campus.', organizer_id)
RETURNING id INTO group2_id;

INSERT INTO groups (id, name, slug, description, created_by) VALUES
    (gen_random_uuid(), 'CSE Department', 'cse-department', 'Department of Computer Science and Engineering. Academic events, seminars, and guest lectures.', organizer_id)
RETURNING id INTO group3_id;


-- ============================================================
-- EVENT 1: TechFest 2026 (Technical, Published, Purple theme)
-- ============================================================
INSERT INTO events (id, group_id, title, slug, description, event_type, status, start_date, end_date, location, theme_config, modules, created_by) VALUES
    (gen_random_uuid(), group1_id,
     'TechFest 2026',
     'techfest-2026',
     'The biggest tech extravaganza on campus! Three days of hackathons, workshops, tech talks, and innovation showcases. Whether you''re a beginner or a pro, there''s something for everyone.

Highlights:
• 24-hour Hackathon with exciting prizes
• Workshops on AI, Web3, and Cloud Computing
• Guest talks from industry leaders
• Project exhibition and demo day
• Networking sessions with alumni',
     'technical', 'published',
     NOW() + INTERVAL '5 days',
     NOW() + INTERVAL '7 days',
     'Main Auditorium & CS Labs, Block A',
     '{"primary_color": "#6C5CE7", "font": "Space Grotesk", "layout": "wide"}',
     '["registration", "schedule", "announcements", "team_formation", "leaderboard", "qr_checkin"]',
     organizer_id)
RETURNING id INTO event1_id;

-- Modules for TechFest
INSERT INTO modules (event_id, module_type, config, is_active) VALUES
    (event1_id, 'registration', '{"deadline": "' || (NOW() + INTERVAL '4 days')::TEXT || '", "max_seats": 200}', true),
    (event1_id, 'schedule', '{"sessions": [
        {"time": "09:00", "title": "Opening Ceremony & Keynote", "speaker": "Dr. Rajesh Kumar, Dean of Engineering"},
        {"time": "10:30", "title": "Workshop: Building AI Agents", "speaker": "Priya Sharma, Google DeepMind"},
        {"time": "12:00", "title": "Lunch Break + Networking", "speaker": ""},
        {"time": "13:30", "title": "Hackathon Kickoff", "speaker": "Coding Club Core Team"},
        {"time": "15:00", "title": "Panel: Future of Tech Careers", "speaker": "Alumni Panel"},
        {"time": "17:00", "title": "Day 1 Wrap-up & Snacks", "speaker": ""}
    ]}', true),
    (event1_id, 'announcements', '{}', true),
    (event1_id, 'team_formation', '{}', true),
    (event1_id, 'leaderboard', '{"metric": "points", "entries": []}', true),
    (event1_id, 'qr_checkin', '{}', true);


-- ============================================================
-- EVENT 2: Cultural Night (Cultural, Published, Red/Orange theme)
-- ============================================================
INSERT INTO events (id, group_id, title, slug, description, event_type, status, start_date, end_date, location, theme_config, modules, created_by) VALUES
    (gen_random_uuid(), group2_id,
     'Cultural Night 2026',
     'cultural-night-2026',
     'An unforgettable evening of music, dance, and drama! Cultural Night brings together the most talented performers on campus for a spectacular show.

Performances include:
• Classical and contemporary dance
• Band performances and solo acts
• Stand-up comedy
• Theatrical drama
• Fashion showcase',
     'cultural', 'published',
     NOW() + INTERVAL '10 days',
     NOW() + INTERVAL '10 days' + INTERVAL '5 hours',
     'Open Air Theatre',
     '{"primary_color": "#E17055", "font": "Playfair Display", "layout": "centered"}',
     '["registration", "schedule", "announcements", "voting"]',
     organizer_id)
RETURNING id INTO event2_id;

INSERT INTO modules (event_id, module_type, config, is_active) VALUES
    (event2_id, 'registration', '{"deadline": "' || (NOW() + INTERVAL '9 days')::TEXT || '", "max_seats": 500}', true),
    (event2_id, 'schedule', '{"sessions": [
        {"time": "18:00", "title": "Gates Open & Red Carpet", "speaker": ""},
        {"time": "18:30", "title": "Welcome Dance Performance", "speaker": "Nritya Dance Club"},
        {"time": "19:00", "title": "Band Performance: The Resonators", "speaker": "Campus Band"},
        {"time": "19:45", "title": "Stand-up Comedy", "speaker": "Arjun Mehta"},
        {"time": "20:30", "title": "Drama: Echoes of Tomorrow", "speaker": "Theatre Society"},
        {"time": "21:30", "title": "Fashion Show & Finale", "speaker": "Design Club"}
    ]}', true),
    (event2_id, 'announcements', '{}', true),
    (event2_id, 'voting', '{"question": "🏆 Best Performance of the Night?", "options": [
        {"id": "dance", "label": "Nritya Dance Club"},
        {"id": "band", "label": "The Resonators (Band)"},
        {"id": "comedy", "label": "Arjun Mehta (Comedy)"},
        {"id": "drama", "label": "Theatre Society (Drama)"},
        {"id": "fashion", "label": "Design Club (Fashion)"}
    ]}', true);


-- ============================================================
-- EVENT 3: Python Workshop (Workshop, Published, Green theme)
-- ============================================================
INSERT INTO events (id, group_id, title, slug, description, event_type, status, start_date, end_date, location, theme_config, modules, created_by) VALUES
    (gen_random_uuid(), group1_id,
     'Python for Data Science Workshop',
     'python-data-science-workshop',
     'A hands-on workshop for beginners who want to learn Python for data analysis and machine learning. No prior programming experience needed!

What you''ll learn:
• Python basics & syntax
• NumPy, Pandas, and data manipulation
• Data visualization with Matplotlib
• Intro to scikit-learn for ML
• Hands-on mini-project

Requirements:
• Bring your own laptop
• Install Python 3.10+ before the workshop
• Basic math knowledge helpful but not required',
     'workshop', 'published',
     NOW() + INTERVAL '3 days',
     NOW() + INTERVAL '3 days' + INTERVAL '6 hours',
     'Computer Lab 2, Block C',
     '{"primary_color": "#00B894", "font": "Roboto", "layout": "centered"}',
     '["registration", "schedule", "announcements", "qr_checkin"]',
     organizer_id)
RETURNING id INTO event3_id;

INSERT INTO modules (event_id, module_type, config, is_active) VALUES
    (event3_id, 'registration', '{"deadline": "' || (NOW() + INTERVAL '2 days')::TEXT || '", "max_seats": 40}', true),
    (event3_id, 'schedule', '{"sessions": [
        {"time": "09:00", "title": "Setup & Introductions", "speaker": "Workshop Team"},
        {"time": "09:30", "title": "Python Basics", "speaker": "Kavitha R."},
        {"time": "11:00", "title": "Tea Break", "speaker": ""},
        {"time": "11:15", "title": "Data Analysis with Pandas", "speaker": "Arun S."},
        {"time": "13:00", "title": "Lunch", "speaker": ""},
        {"time": "14:00", "title": "Visualization & ML Intro", "speaker": "Dr. Meena V."},
        {"time": "15:30", "title": "Mini Project & Q&A", "speaker": "All Mentors"}
    ]}', true),
    (event3_id, 'announcements', '{}', true),
    (event3_id, 'qr_checkin', '{}', true);


-- ============================================================
-- EVENT 4: Inter-Department Quiz (Competition, Ongoing)
-- ============================================================
INSERT INTO events (id, group_id, title, slug, description, event_type, status, start_date, end_date, location, theme_config, modules, created_by) VALUES
    (gen_random_uuid(), group3_id,
     'Inter-Department Quiz Championship',
     'inter-dept-quiz-2026',
     'Test your knowledge across science, technology, current affairs, sports, and pop culture! Teams of 3 compete in this fast-paced quiz championship.

Format:
• Round 1: Written Prelims (all teams)
• Round 2: Rapid Fire (top 10 teams)
• Round 3: Buzzer Finals (top 4 teams)

Prizes:
🥇 ₹10,000 + Trophy
🥈 ₹5,000
🥉 ₹2,500',
     'competition', 'ongoing',
     NOW() - INTERVAL '1 hour',
     NOW() + INTERVAL '4 hours',
     'Seminar Hall 1, Admin Block',
     '{"primary_color": "#FDCB6E", "font": "Montserrat", "layout": "wide"}',
     '["registration", "team_formation", "leaderboard", "announcements"]',
     organizer_id)
RETURNING id INTO event4_id;

INSERT INTO modules (event_id, module_type, config, is_active) VALUES
    (event4_id, 'registration', '{"max_seats": 60}', true),
    (event4_id, 'team_formation', '{}', true),
    (event4_id, 'leaderboard', '{"metric": "points", "entries": [
        {"name": "Team Quantum (CSE)", "score": 85},
        {"name": "The Einsteins (Physics)", "score": 78},
        {"name": "Bit Busters (IT)", "score": 72},
        {"name": "Circuit Breakers (ECE)", "score": 65},
        {"name": "Chem Wizards (Chemistry)", "score": 60}
    ]}', true),
    (event4_id, 'announcements', '{}', true);


-- ============================================================
-- EVENT 5: Guest Lecture (Seminar, Published, Blue theme)
-- ============================================================
INSERT INTO events (id, group_id, title, slug, description, event_type, status, start_date, end_date, location, theme_config, modules, created_by) VALUES
    (gen_random_uuid(), group3_id,
     'Guest Lecture: The Future of AI',
     'guest-lecture-ai-future',
     'Join us for an insightful guest lecture by Dr. Sarah Chen, AI Research Lead at DeepMind, on the future of artificial intelligence and its impact on society.

Topics covered:
• Current state of AI capabilities
• Large Language Models and reasoning
• AI safety and alignment
• Career paths in AI research
• Q&A with the speaker

Open to all students and faculty.',
     'seminar', 'published',
     NOW() + INTERVAL '14 days',
     NOW() + INTERVAL '14 days' + INTERVAL '2 hours',
     'Lecture Hall 1, Main Building',
     '{"primary_color": "#0984E3", "font": "Inter", "layout": "centered"}',
     '["registration", "announcements", "qr_checkin"]',
     organizer_id)
RETURNING id INTO event5_id;

INSERT INTO modules (event_id, module_type, config, is_active) VALUES
    (event5_id, 'registration', '{"deadline": "' || (NOW() + INTERVAL '13 days')::TEXT || '", "max_seats": 150}', true),
    (event5_id, 'announcements', '{}', true),
    (event5_id, 'qr_checkin', '{}', true);


-- ============================================================
-- SAMPLE ANNOUNCEMENTS
-- ============================================================
INSERT INTO announcements (event_id, group_id, title, body, created_by) VALUES
    (event1_id, group1_id, '🎉 Registrations Open!', 'TechFest 2026 registrations are now live! Early bird registrations close in 3 days. Don''t miss out on the biggest tech event of the year.', organizer_id),
    (event1_id, group1_id, '💻 Hackathon Theme Revealed', 'This year''s hackathon theme is "AI for Good" — build solutions that make a positive social impact. Teams of 2-4 members.', organizer_id),
    (event2_id, group2_id, '🎶 Performer Lineup Announced', 'We''re thrilled to announce this year''s Cultural Night lineup! Check the schedule for full details.', organizer_id),
    (event4_id, group3_id, '📢 Round 1 Starting Now', 'All teams please proceed to Seminar Hall 1. Written prelims begin in 15 minutes. Good luck!', organizer_id);

RAISE NOTICE 'Seed data inserted successfully!';
RAISE NOTICE 'Created 3 groups, 5 events, and 4 announcements.';
RAISE NOTICE 'Your user has been upgraded to admin role.';

END $$;

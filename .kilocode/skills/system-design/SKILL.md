# Qudra System Design Skill

When user says "design", ALWAYS do in this order, do not write code yet:

1. REQUIREMENTS - Read docs/REQUIREMENTS.md. Output FR + NFR.
2. HLD - Components: Client, API, DB, Cache, Queue, Storage, Notification. Output Mermaid in docs/diagram.mmd + Eraser prompt in docs/eraser-prompt.txt. Number flow 1,2,3...
3. FLOWS - Trace 3 flows: Attendance, Fees Payment, Report Card.
4. DATA MODEL - docs/DATA_MODEL.md: tables, UNIQUE, indexes, DB vs Storage vs Cache.
5. API CONTRACT - docs/API_CONTRACT.md: Method | Endpoint | Role | Purpose. Version /api/v1/.
6. TRADEOFFS - Why this choice vs alternative?
7. TECH STACK - Map to Qudra stack: Vite + Django + Postgres + Celery + Redis.
8. UI/UX PROMPT - Generate docs/stitch-prompt.txt from FR/NFR. Must include: style, colors, user flow journey for each role, screens list, components, empty states, mobile rules. Do NOT design UI yourself, only generate the prompt for Google Stitch.
9. STOP - Do NOT scaffold code. Ask: "HLD approved? Which flow to build first?"
   RULES: Modular Monolith in Django apps. Never store files in DB. Never mark payment paid before webhook. Every endpoint must check role.

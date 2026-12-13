# TicketHub: Event Ticket Booking System

A full-stack event ticket booking app built for the TDD kata.

- Backend: Node.js, TypeScript, Express, Prisma, SQLite (file database), JWT auth, Zod
- Frontend: React (Vite), TypeScript, Tailwind CSS
- Tests: Jest + Supertest, 55 tests, about 96% statement coverage

## Features

- Register and log in (JWT, bcrypt password hashing)
- Admin only: add, update, delete events, add seats
- Upcoming events list; search by name, venue, category, date range, price range
- Book tickets (choose quantity). Seats are claimed with one conditional update inside a transaction, so overbooking is not possible
- Booking stores user, event, tickets, total price (price at booking time x tickets), booking time, status
- Cancel: only the owner, only before the event starts, only once; tickets go back to the seats
- Rules: unique event code, tickets must be a whole number >= 1 and <= seats available, past events cannot be booked

## Project structure

    backend/       Express API, Prisma schema, tests
    frontend/      React + Tailwind app
    screenshots/

## Setup

Needs Node.js 18+.

Backend:

    cd backend
    npm install
    copy .env.example .env
    npx prisma migrate deploy
    npm run dev

API: http://localhost:4000

Frontend:

    cd frontend
    npm install
    npm run dev

App: http://localhost:5173 (proxies /api to the backend)

Create an admin: register in the app, then

    cd backend
    npx ts-node src/makeAdmin.ts your@email.com

Log out and log in again.

## API

| Method | Endpoint | Access |
|---|---|---|
| POST | /api/auth/register | public |
| POST | /api/auth/login | public |
| GET | /api/events | user |
| GET | /api/events/search | user |
| POST | /api/events | admin |
| PUT | /api/events/:id | admin |
| DELETE | /api/events/:id | admin |
| POST | /api/events/:id/book | user |
| POST | /api/events/:id/add-seats | admin |
| GET | /api/bookings/me | user |
| POST | /api/bookings/:id/cancel | owner |

## Tests

    cd backend
    npm test
    npm run test:cov

Tests use a separate SQLite file (test.db), reset before every run.
Result: 5 suites, 55 tests passed. Full output: backend/test-report.txt

## Screenshots

![Login](screenshots/login.png)
![Events](screenshots/events.png)
![Book modal](screenshots/book-modal.png)
![My bookings](screenshots/my-bookings.png)
![Cancelled](screenshots/cancelled.png)
![Admin](screenshots/admin.png)

## A note on git history

I wrote the backend feature by feature (tests first, then code) on my machine, but I only started committing at the end, so the git history does not show Red-Green-Refactor cycles. I did not fake or backdate any commits.

## My AI Usage

Tools used: Claude (Anthropic). No other AI tools were used.

How I used it:
- Planning the project structure and the order of work (auth, events, search, booking)
- Drafting test cases and then the implementation for each feature
- Generating the React components and Tailwind styling
- Debugging setup problems (low disk space, Prisma/TypeScript version conflicts, a stray node_modules in my home folder, git staging node_modules)

What I did myself: I set up the environment, ran every test and fixed the errors, tested the whole app in the browser, created the admin user and sample events, took the screenshots, and prepared the repository for submission.

Reflection: AI sped up the boilerplate, the test drafts and the React UI a lot. It also made mistakes that I had to catch, such as conflicting package versions, wrong file locations and code pasted with markdown fences. Working through these taught me to check outputs instead of trusting them blindly. I learned why seat updates must be atomic to avoid overbooking, how JWT auth and role checks protect admin routes, and why writing tests first helps. Next time I will commit in small Red-Green steps as I go.

Every AI-assisted commit has a Co-authored-by trailer.
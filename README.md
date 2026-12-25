# Yalla: Transport Booking App

A booking web app for train, bus and louage travel.

## Features
- Sign up and log in
- Search trips by date and station
- Choose a seat and payment method (payment simulated)
- QR code tickets and trip cancellation
- Vehicle location on a map
- Admin and staff dashboards

## Tech stack
React, TanStack Start, TypeScript, Node.js, Express, PostgreSQL

## Project structure
- `backend/`: API server.
- `project-revival-main/`: React frontend (user interface).

## Run locally
You need Node.js and a PostgreSQL database. The database schema is not included.

1. In `backend/`, create a `.env` file with `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` and `JWT_SECRET`
2. In `backend/`, run `npm install`, then `node server.js`
3. In `project-revival-main/`, run `npm install`, then `npm run dev`

## About
School project. AI tools used: Lovable for web design. 

## Screenshots
<p>
  <img width="250" alt="trip booking 1" src="https://github.com/user-attachments/assets/607c0911-e1a5-4df3-8108-eb51ce9fce13" />
  <img width="250" alt="trip booking 2" src="https://github.com/user-attachments/assets/ea91e356-81c9-4728-9216-8d4438f3cd63" />
  <img width="250" alt="seat selection" src="https://github.com/user-attachments/assets/0ec35c0a-5f54-439d-a63d-59664f000755" />
  <img width="250" alt="QR code" src="https://github.com/user-attachments/assets/4e017c6d-41b4-4894-a8e1-46ce20c3e465" />
  <img width="250" alt="map" src="https://github.com/user-attachments/assets/4ae97916-4396-4b5a-927d-24c21af6d612" />
</p>



# Ink & Ideas — Blog Platform with Comments

A complete full-stack blogging application built with React, Express, SQLite and JWT authentication.

## Requirements
- Node.js 18 or newer (Node.js 20/22 recommended)
- npm

## Run locally (Windows PowerShell or terminal)

1. Extract the ZIP and open the `blog-platform` folder in VS Code.
2. Open a terminal in this folder.
3. Install all dependencies:

   ```bash
   npm install
   ```

4. Start both frontend and backend:

   ```bash
   npm run dev
   ```

5. Open **http://localhost:5173** in your browser.

The API runs at **http://localhost:5000**. The SQLite database is created automatically at `server/data/blog.sqlite` the first time the backend starts. No MongoDB account or database setup is required.

## First use
1. Choose **Get started** and register a new account.
2. Publish a story using **Write a story**.
3. Open a story and add a response.
4. Sign in as another user in a separate browser profile to test comments and permissions.
5. Authors can edit/delete their own posts. Comment authors can delete their own comments.

## Features
- Register, sign in, sign out, and persistent JWT sessions
- Password hashing with bcrypt
- Browse and search published posts
- Create, edit and delete your own posts
- Read individual posts and add comments
- Delete your own comments
- Responsive desktop and mobile interface
- REST API with SQLite persistence

## REST API
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me` (JWT)
- `GET /api/posts?q=search`
- `GET /api/posts/:id`
- `POST /api/posts` (JWT)
- `PUT /api/posts/:id` (JWT, owner only)
- `DELETE /api/posts/:id` (JWT, owner only)
- `POST /api/posts/:id/comments` (JWT)
- `DELETE /api/comments/:id` (JWT, comment owner only)
- `GET /api/health`

## Environment configuration
The app works locally with development defaults. For deployment, copy `server/.env.example` to `server/.env`, set a long random `JWT_SECRET`, and configure `CLIENT_URL` to your frontend origin. Do not publish `.env` or production secrets to GitHub.

## Production note
This is a learning project starter. Before public production use, configure HTTPS, a strong JWT secret, rate limiting, stricter CORS, backups and moderation/abuse controls. The default SQLite file is local to the server and should be stored on a persistent disk when deployed.

# Deploying LaunchPad

LaunchPad ships as a single Node.js service: Express serves the API under `/api` and the built Vite React app from `client/dist` when `NODE_ENV=production`.

## 1. MongoDB Atlas Setup

1. Create a free M0 cluster in MongoDB Atlas.
2. Create a database user with read/write permissions on a **separate production database name** (for example `launchpad_prod`, not the local `launchpad` database used for development/seeding).
3. Configure Network Access (allow Render's outbound IPs or `0.0.0.0/0` with strong credentials).
4. Copy the connection string:
   ```text
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/launchpad_prod?retryWrites=true&w=majority
   ```

## 2. Render Deployment (Blueprint or Manual)

This repository includes `render.yaml`:
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- **Health Check Path**: `/health`

Set the environment variables in the Render dashboard (never commit secrets):
- `NODE_ENV`: `production`
- `PORT`: `10000` (or Render's default)
- `TRUST_PROXY`: `1` (required on Render so rate-limiting and `req.ip` use `X-Forwarded-For`)
- `MONGODB_URI`: your Atlas connection string with the production database name
- `JWT_SECRET`: a random secret at least 32 characters long (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)

## 3. Free Instance Behavior

- Render free web services sleep after ~15 minutes of inactivity. The first request after sleep can take 30–60 seconds while the Node process boots and reconnects to MongoDB Atlas.
- `GET /health` checks `mongoose.connection.readyState === 1` and returns `503` if MongoDB is disconnected.
- Because `NODE_ENV=production` enables `Secure` cookies, always access your deployed app over HTTPS.
- LaunchPad does not send email-based password resets; users can change their password while logged in under **Settings -> Security**.

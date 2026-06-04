# VPN Demo Server

A simple demo web app to verify Dokploy deployment on a Hostinger VPS.

## Stack
- Node.js 20 + Express
- Docker / docker-compose
- Deployed via Dokploy

---

## Deploy on Hostinger VPS with Dokploy

### 1. Install Dokploy on your VPS
SSH into your Hostinger VPS and run:
```bash
curl -sSL https://dokploy.com/install.sh | sh
```
Dokploy UI will be available at `http://<your-vps-ip>:3000`

### 2. Push this project to GitHub
```bash
git init
git add .
git commit -m "initial commit"
git remote add origin https://github.com/YOUR_USERNAME/vpn-demo.git
git push -u origin main
```

### 3. Create a new App in Dokploy
1. Open Dokploy → **New Project** → **New Service** → **Application**
2. Connect your GitHub repo
3. Set **Build Type** to `Dockerfile` (or `docker-compose`)
4. Set **Port** to `3000`
5. Click **Deploy**

### 4. Add a domain (optional)
In Dokploy → your app → **Domains** tab:
- Add your domain or use the free Dokploy subdomain
- Enable **HTTPS** with Let's Encrypt (one click)

---

## Run locally (for testing)
```bash
# With Docker Compose
docker compose up --build

# Without Docker
npm install
npm start
```
Open `http://localhost:3000`

---

## Project Structure
```
vpn-demo/
├── Dockerfile          # Container build instructions
├── docker-compose.yml  # For Dokploy / local compose
├── server.js           # Express server + /api/status endpoint
├── package.json
└── public/
    └── index.html      # Landing page with live server stats
```

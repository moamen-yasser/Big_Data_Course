# Section 9 — Running a Node.js App with Docker

This guide explains every file in this project, then explains Docker from the ground up: what it is, how the `Dockerfile` and `docker-compose.yml` work line by line, and which commands to run.

---

## Table of Contents

1. [What This Project Does](#1-what-this-project-does)
2. [Project Structure](#2-project-structure)
3. [The Application Code](#3-the-application-code)
4. [What Is Docker and Why Use It?](#4-what-is-docker-and-why-use-it)
5. [Core Docker Concepts](#5-core-docker-concepts)
6. [The Dockerfile, Line by Line](#6-the-dockerfile-line-by-line)
7. [Layer Caching: Why `package.json` Is Copied First](#7-layer-caching-why-packagejson-is-copied-first)
8. [The `.dockerignore` File](#8-the-dockerignore-file)
9. [Running with Plain Docker Commands](#9-running-with-plain-docker-commands)
10. [Docker Compose, Line by Line](#10-docker-compose-line-by-line)
11. [Volumes and Hot Reload](#11-volumes-and-hot-reload)
12. [The Full Flow: From Code to Browser](#12-the-full-flow-from-code-to-browser)
13. [Command Cheat Sheet](#13-command-cheat-sheet)

---

## 1. What This Project Does

The project is a **tiny web server** written in Node.js with Express. When you open `http://localhost:4000` in the browser it returns:

```html
<h1>Hello, World!</h1>
```

The app itself is deliberately simple. The point of the section is **not** the app. It's learning how to **package and run the app inside a Docker container**, so it runs the same way on any machine without installing Node.js locally.

---

## 2. Project Structure

```
Section 9/
├── src/
│   └── index.js          ← The Express server (application code)
├── package.json          ← Project metadata, scripts, dependencies
├── package-lock.json     ← Exact locked versions of every dependency
├── Dockerfile            ← Recipe for building the Docker image
├── docker-compose.yml    ← Config for running the container easily
├── .dockerignore         ← Files Docker should NOT copy into the image
└── .gitignore            ← Files Git should NOT track
```

| File | Used by | Purpose |
|------|---------|---------|
| `src/index.js` | Node.js | The web server |
| `package.json` | npm | Lists dependencies (`express`, `nodemon`) and scripts (`start`, `dev`) |
| `package-lock.json` | npm | Locks exact versions so every install is identical |
| `Dockerfile` | `docker build` | Step-by-step instructions to build an **image** |
| `docker-compose.yml` | `docker compose` | Describes **how to run** the container (ports, volumes, env vars) |
| `.dockerignore` | `docker build` | Excludes files from the build context |
| `.gitignore` | Git | Keeps `node_modules` and `.env` out of Git |

---

## 3. The Application Code

### `src/index.js`

```js
const express = require("express");   // 1. Import the Express library

const app = express();                 // 2. Create an Express application
const PORT = 4000;                     // 3. The port the server listens on

app.get("/", (req, res) => {           // 4. When someone requests GET /
  res.send("<h1>Hello, World!</h1>");  //    reply with this HTML
});

app.listen(PORT, () => {               // 5. Start the server on port 4000
  console.log(`Server is running on http://localhost:${PORT}`);
});
```

- **`require("express")`** loads Express, a minimal framework for building web servers in Node.js.
- **`app.get("/", ...)`** defines a *route*. It handles HTTP `GET` requests to the root path `/`.
  - `req` is the incoming request (URL, headers, and so on).
  - `res` is the response you send back.
- **`app.listen(PORT)`** makes the server listen for connections on port **4000**.

> **Important:** inside the container the app listens on port 4000. The container's port 4000 is not reachable from your machine until you **publish** it (`-p 4000:4000` or `ports:` in Compose). See §9 and §10.

### `package.json`

```json
"scripts": {
  "start": "node src/index.js",
  "dev": "nodemon -L src/index.js"
},
"dependencies": {
  "express": "^5.1.0"
},
"devDependencies": {
  "nodemon": "^3.1.14"
}
```

| Script | Command | When to use |
|--------|---------|-------------|
| `npm start` | `node src/index.js` | Production. Runs once and does not watch for changes. |
| `npm run dev` | `nodemon -L src/index.js` | Development. **nodemon** watches your files and **restarts the server automatically** when you save a change. |

The Dockerfile runs `npm run dev`, so the container uses **nodemon**. Combined with the volume in `docker-compose.yml`, this gives you **hot reload**: edit code on your machine and the server inside the container restarts by itself (see §11).

- **`-L` (legacy watch)** makes nodemon *poll* the files for changes instead of waiting for change events. This is needed on Windows, because file-change events from a Windows folder usually don't reach the Linux container (see §11).
- **`nodemon` is in `devDependencies`** because it's only a development tool. `npm install` still installs it, so it's available in the dev container. A production install (`npm ci --omit=dev`) would skip it.

`"type": "commonjs" means the code uses `require(...)` instead of `import ... from ...`.

---

## 4. What Is Docker and Why Use It?

### The problem

"It works on my machine!" Your app depends on:

- a specific **Node.js version** (this project uses Node 24),
- specific **npm packages** and their versions,
- the **operating system** and its libraries,
- **environment variables** and configuration.

If a classmate has Node 18, or a different OS, the app may break.

### The solution

**Docker** packages your app **together with everything it needs** (runtime, libraries, config) into one unit called an **image**. You run that image as a **container**, and it behaves the same everywhere: on your laptop, a classmate's laptop, or a cloud server.

### Containers vs virtual machines

```
     Virtual Machines                      Containers
┌─────────┐ ┌─────────┐            ┌─────────┐ ┌─────────┐
│  App A  │ │  App B  │            │  App A  │ │  App B  │
├─────────┤ ├─────────┤            ├─────────┤ ├─────────┤
│ Libs    │ │ Libs    │            │ Libs    │ │ Libs    │
├─────────┤ ├─────────┤            └─────────┘ └─────────┘
│Guest OS │ │Guest OS │            ┌───────────────────────┐
└─────────┘ └─────────┘            │    Docker Engine      │
┌───────────────────────┐          ├───────────────────────┤
│      Hypervisor       │          │   Host OS (kernel)    │
├───────────────────────┤          ├───────────────────────┤
│       Host OS         │          │      Hardware         │
├───────────────────────┤          └───────────────────────┘
│       Hardware        │
└───────────────────────┘
```

| | Virtual Machine | Container |
|---|---|---|
| Includes a full OS? | Yes (GBs) | No, shares the host kernel (MBs) |
| Startup time | Minutes | Seconds or less |
| Resource usage | Heavy | Light |
| Isolation | Very strong | Strong (process-level) |

> On **Windows and macOS**, Docker Desktop runs a small Linux VM in the background (on Windows, through WSL 2), because containers need a Linux kernel.

---

## 5. Core Docker Concepts

| Concept | Analogy | Meaning |
|---------|---------|---------|
| **Dockerfile** | A recipe | A text file of instructions for building an image |
| **Image** | A cake mold or a class in OOP | A read-only snapshot of the app, its dependencies and the OS files. Built from a Dockerfile. |
| **Container** | A cake made from the mold, or an object | A **running instance** of an image. You can run many containers from one image. |
| **Layer** | A step in the recipe | Each Dockerfile instruction creates a cached layer. Images are stacks of layers. |
| **Registry** | An app store | A place to store and share images. **Docker Hub** is the default (that's where `node:24` comes from). |
| **Volume / bind mount** | A shared folder | Connects storage on your machine to a path inside the container |
| **Port mapping** | A door | Forwards a port on your machine to a port inside the container |
| **Docker Compose** | A config file in place of long commands | Defines and runs containers from a YAML file |

The lifecycle:

```
 Dockerfile  ──docker build──▶  Image  ──docker run──▶  Container
 (recipe)                      (template)              (running app)
```

---

## 6. The Dockerfile, Line by Line

```dockerfile
FROM node:24

WORKDIR /app

COPY package*.json .

RUN npm install

COPY . .

EXPOSE 4000

CMD ["npm", "run", "dev"]
```

### `FROM node:24`

Every image starts **from a base image**. `node:24` is an official image on Docker Hub that already contains:

- a Linux OS (Debian),
- **Node.js version 24**,
- **npm**.

So you don't need to install Node yourself. `node` is the image name and `24` is the **tag** (version).

> Tip: there are smaller variants such as `node:24-alpine` (around 50 MB instead of around 1 GB), which build faster and take less disk space.

### `WORKDIR /app`

Sets the **working directory** inside the image to `/app`. It's like running `mkdir /app && cd /app`. Every later instruction (`COPY`, `RUN`, `CMD`) runs relative to `/app`.

### `COPY package*.json .`

Copies `package.json` **and** `package-lock.json` (the `*` is a wildcard) from your machine (the **build context**) into the image's current directory (`.` = `/app`).

- Left side: the source on your machine.
- Right side: the destination inside the image.

**Why copy only the package files first instead of everything?** Caching. See §7.

### `RUN npm install`

**Runs a command while the image is being built.** Here it downloads `express` and `nodemon` into `/app/node_modules` **inside the image**.

> `RUN` runs at **build time**. `CMD` runs at **container start time**. Don't mix them up.

### `COPY . .`

Copies **everything else** from the project folder (the build context) into `/app`, except what `.dockerignore` excludes. This brings in `src/index.js` and the other files.

### `EXPOSE 4000`

**Documents** that the app inside listens on port 4000.

> **Common misunderstanding:** `EXPOSE` does **not** open or publish the port. It's only metadata and documentation. To reach the app from your browser you still need `-p 4000:4000` (or `ports:` in Compose).

### `CMD ["npm", "run", "dev"]`

The **default command** that runs when a container **starts**. It runs `npm run dev`, which runs `nodemon -L src/index.js`.

- This is the **exec form** (a JSON array). It's preferred because the process receives signals such as Ctrl+C or `docker stop` directly, so it shuts down cleanly.
- There can be only **one** `CMD`. If you write several, the last one wins.
- You can override it at run time: `docker run my-image npm start`.

### Summary table

| Instruction | When it runs | What it does here |
|-------------|--------------|-------------------|
| `FROM` | Build | Start from Node 24 on Linux |
| `WORKDIR` | Build | Use `/app` as the working folder |
| `COPY package*.json .` | Build | Bring in the dependency list and lock file |
| `RUN npm install` | Build | Install dependencies into the image |
| `COPY . .` | Build | Bring in the source code |
| `EXPOSE` | Build (metadata only) | Document port 4000 |
| `CMD` | **Container start** | Launch the server with nodemon |

---

## 7. Layer Caching: Why `package.json` Is Copied First

Each Dockerfile instruction creates a **layer**, and Docker **caches** layers. On a rebuild, Docker reuses every cached layer **until it reaches the first instruction whose input changed**. From that point on, everything is rebuilt.

**This project's (good) order:**

```dockerfile
COPY package*.json .    # changes rarely
RUN npm install         # slow, but cached while the package files are unchanged
COPY . .                # changes often (your code)
```

**Scenario:** you edit `src/index.js` and rebuild.

```
FROM node:24            ✅ cached
WORKDIR /app            ✅ cached
COPY package*.json .    ✅ cached (package files didn't change)
RUN npm install         ✅ cached (seconds instead of minutes)
COPY . .                🔄 rebuilt (your code changed)
```

**Bad order, for comparison:**

```dockerfile
COPY . .                # any code change invalidates this layer...
RUN npm install         # ...so npm install reruns every time (slow!)
```

> **Rule of thumb:** put things that change **rarely** at the top and things that change **often** at the bottom.

> Copying `package-lock.json` along with `package.json` means the install uses the exact locked versions. For fully reproducible builds you can use `RUN npm ci` in place of `RUN npm install`.

---

## 8. The `.dockerignore` File

```
node_modules
Dockerfile
.dockerignore
.git
.env
docker-compose.yml
```

When you run `docker build .`, Docker sends the whole folder (the **build context**) to the Docker engine. `.dockerignore` works like `.gitignore`, but for Docker. It lists files that should **not** be sent or copied by `COPY . .`.

| Entry | Why it's ignored |
|-------|------------------|
| `node_modules` | **Most important.** It's huge, and the image already runs `npm install` itself. A local `node_modules` (built on Windows) can also contain binaries that don't work on Linux and would overwrite the correct ones. |
| `.git` | Git history isn't needed to run the app and can be large |
| `.env` | **Security.** Secrets such as passwords and API keys must never be baked into an image |
| `Dockerfile`, `.dockerignore`, `docker-compose.yml` | Docker configuration that the running app doesn't need |

Benefits: **faster builds, smaller images, and no leaked secrets.**

---

## 9. Running with Plain Docker Commands

Before Compose, here is how you would do it by hand. Run these from the `Section 9` folder.

### Step 1: Build the image

```bash
docker build -t node-app-image .
```

- `-t node-app-image` **tags** (names) the image.
- `.` is the **build context**: use the current folder and its `Dockerfile`.

Check it:

```bash
docker images
```

### Step 2: Run a container

```bash
docker run -d -p 4000:4000 --name my-container node-app-image
```

| Flag | Meaning |
|------|---------|
| `-d` | **Detached**: run in the background and give the terminal back |
| `-p 4000:4000` | **Port mapping** `HOST:CONTAINER`. Traffic to your machine's port 4000 goes to the container's port 4000. |
| `--name my-container` | Give the container a readable name |
| `node-app-image` | The image to run |

Open **http://localhost:4000** and you should see **Hello, World!**

#### Port mapping explained

```
 Your browser ──▶ localhost:4000 ──(-p 4000:4000)──▶ container:4000 ──▶ Express
                  (HOST port)                        (CONTAINER port)
```

The two numbers can be different. For example, `-p 3000:4000` means you open `localhost:3000` and it reaches the app on port 4000 inside the container.

### Step 3: Run with hot reload (bind mount)

```bash
# PowerShell (Windows)
docker run -d -p 4000:4000 -v ${PWD}/src:/app/src:ro --name my-container node-app-image

# Git Bash / Linux / macOS
docker run -d -p 4000:4000 -v "$(pwd)/src:/app/src:ro" --name my-container node-app-image
```

`-v HOST_PATH:CONTAINER_PATH:ro` links your local `src` folder to `/app/src` in the container (read-only). See §11.

### Other useful commands

```bash
docker ps                       # list running containers
docker ps -a                    # list all containers, including stopped ones
docker logs my-container        # show the container's output
docker logs -f my-container     # follow the logs live
docker exec -it my-container bash   # open a shell inside the container
docker stop my-container        # stop it
docker rm my-container          # delete it
docker rm -f my-container       # stop and delete in one step
docker rmi node-app-image       # delete the image
```

As you can see, the `docker run` command gets **long and easy to get wrong**. That's why we use **Docker Compose**.

---

## 10. Docker Compose, Line by Line

Docker Compose lets you write all of the run options **once, in a file**, and start everything with one short command.

```yaml
services:
  node-app:
    build: .
    ports:
      - "4000:4000"
    volumes:
      - ./src:/app/src:ro
      # - /app/node_modules
    container_name: my-container
    environment:
      - NODE_ENV=development
```

| Line | Meaning | Equivalent `docker run` flag |
|------|---------|------------------------------|
| `services:` | The list of containers (services) in this app. Here there's only one. | — |
| `node-app:` | The **service name**. You choose it. In multi-container apps, services reach each other by this name. | — |
| `build: .` | Build the image from the `Dockerfile` in the current folder | `docker build .` |
| `ports: - "4000:4000"` | Map host port 4000 to container port 4000 | `-p 4000:4000` |
| `volumes: - ./src:/app/src:ro` | Bind-mount local `./src` into `/app/src`, read-only | `-v ./src:/app/src:ro` |
| `# - /app/node_modules` | Commented-out **anonymous volume**, explained in §11 | `-v /app/node_modules` |
| `container_name: my-container` | Fixed container name | `--name my-container` |
| `environment: - NODE_ENV=development` | Sets an environment variable inside the container. Node apps read it as `process.env.NODE_ENV`. | `-e NODE_ENV=development` |

> Always quote port mappings (`"4000:4000"`). YAML can misread some unquoted `xx:yy` values as numbers in base 60.

### Compose commands

```bash
docker compose up             # build if needed, create and start; logs in the terminal
docker compose up -d          # same, but in the background
docker compose up -d --build  # force a rebuild of the image first (use after changing package.json or the Dockerfile)
docker compose logs -f        # follow logs
docker compose ps             # list this project's containers
docker compose down           # stop AND remove the containers (and the default network)
docker compose down -v        # also remove volumes
```

> `docker compose` (with a space) is Compose v2, built into Docker. The older `docker-compose` (with a hyphen) is the legacy v1 tool, but the file format is the same.

---

## 11. Volumes and Hot Reload

### The problem without a volume

The image contains a **copy** of your code made at **build time** (`COPY . .`). If you edit `src/index.js` afterwards, the container **doesn't see the change**. You would have to rebuild and restart every time, which is slow.

### The solution: a bind mount

```yaml
volumes:
  - ./src:/app/src:ro
```

This creates a **live link** between your folder and the container's folder:

```
  Your PC                                  Container
┌──────────────────┐                   ┌──────────────────────┐
│ ./src/index.js   │ ◀═══ same files ═▶│ /app/src/index.js    │
└──────────────────┘                   │                      │
                                       │ nodemon watches it,  │
   you edit & save ───────────────────▶│ sees the change and  │
                                       │ restarts the server  │
                                       └──────────────────────┘
```

1. You save a change in `src/index.js` on your PC.
2. Because of the bind mount, the container sees the new file right away.
3. **nodemon** (started by `CMD ["npm","run","dev"]`) detects the change and restarts Express.
4. Refresh the browser to see the update, with **no rebuild**.

### Why `:ro` (read-only)?

`:ro` means the container can **read** your files but **can't change or create** files in your `src` folder. It's a safety measure: a bug or a compromised container can't damage your source code.

### Why only `./src` and not the whole project (`.`)?

If you mounted the whole project (`- .:/app`), your local folder would **cover** the container's `/app` folder, **including `/app/node_modules`**. Your local folder might have no `node_modules` at all, or a Windows version of it, so the app would crash with `Cannot find module 'express'`.

Mounting only `./src` avoids the problem, because `/app/node_modules` stays untouched.

### What is the commented line `# - /app/node_modules` for?

It's the classic fix for the problem above, when you **do** mount the whole project:

```yaml
volumes:
  - .:/app                 # mount the whole project
  - /app/node_modules      # but keep the container's own node_modules
```

`/app/node_modules` with no host path is an **anonymous volume**. Docker gives that path its own storage, so the bind mount of `.` doesn't hide it. The container keeps the `node_modules` that `npm install` created in the image.

In this project it's commented out because only `./src` is mounted, so it isn't needed.

### Types of storage in Docker

| Type | Syntax example | Use case |
|------|----------------|----------|
| **Bind mount** | `./src:/app/src` | Development: live-sync your code |
| **Anonymous volume** | `/app/node_modules` | Protect a folder from being hidden by a bind mount |
| **Named volume** | `db-data:/var/lib/mysql` | Keep data (for example a database) after the container is deleted |

> **Remember:** containers are **disposable**. Anything written inside a container (outside a volume) is **lost** when the container is removed.

---

## 12. The Full Flow: From Code to Browser

When you run `docker compose up -d`:

```
1. Compose reads docker-compose.yml
        │
2. "build: ." → runs the Dockerfile
        │   FROM node:24            (download base image the first time)
        │   WORKDIR /app
        │   COPY package*.json .
        │   RUN npm install         (install express + nodemon)
        │   COPY . .                (copy code, respecting .dockerignore)
        ▼
3. An IMAGE is created (e.g. "section9-node-app")
        │
4. A CONTAINER named "my-container" is created from that image, with:
        │   - port 4000 on host → 4000 in container
        │   - ./src bind-mounted to /app/src (read-only)
        │   - NODE_ENV=development
        ▼
5. CMD runs: npm run dev → nodemon -L src/index.js → Express listens on 4000
        │
6. You open http://localhost:4000 → "Hello, World!"
        │
7. You edit src/index.js → nodemon restarts → refresh to see the change
```

---

## 13. Command Cheat Sheet

### Images

| Command | Purpose |
|---------|---------|
| `docker build -t NAME .` | Build an image from the Dockerfile |
| `docker images` | List images |
| `docker rmi NAME` | Remove an image |
| `docker pull node:24` | Download an image from Docker Hub |
| `docker image prune` | Remove unused (dangling) images |

### Containers

| Command | Purpose |
|---------|---------|
| `docker run -d -p H:C --name N IMAGE` | Create and start a container |
| `docker ps` / `docker ps -a` | List running / all containers |
| `docker logs -f N` | Follow logs |
| `docker exec -it N bash` | Open a shell inside the container |
| `docker stop N` / `docker start N` | Stop / start |
| `docker rm -f N` | Force-remove |

### Compose

| Command | Purpose |
|---------|---------|
| `docker compose up -d` | Start everything in the background |
| `docker compose up -d --build` | Rebuild the image, then start |
| `docker compose down` | Stop and remove the containers |
| `docker compose logs -f` | Follow logs |
| `docker compose ps` | List this project's containers |

### Cleanup

| Command | Purpose |
|---------|---------|
| `docker system prune` | Remove stopped containers, unused networks, and dangling images |
| `docker system prune -a --volumes` | ⚠️ Remove **everything** unused, including all unused images and volumes |

---

### Quick start

```bash
cd "Section 9"
docker compose up -d --build
# open http://localhost:4000
# edit src/index.js, save, refresh the browser
docker compose down
```

# Students Dashboard — Express.js + MongoDB + EJS

A small web dashboard for managing **students**. It supports the four CRUD operations (Create, Read, Update, Delete) and searching by name. The server is built with **Express.js**, data is stored in **MongoDB** through **Mongoose**, and pages are rendered on the server with **EJS** templates styled with **Bootstrap 5**.

---

## 1. Tech Stack

| Layer | Technology | Role in this project |
|---|---|---|
| Runtime | **Node.js** | Runs the JavaScript server |
| Web framework | **Express 4** | Routing, middleware, serving static files |
| Database | **MongoDB** (local) | Stores student documents in the `MET` database |
| ODM | **Mongoose 7** | Defines the `Student` schema and talks to MongoDB |
| Template engine | **EJS 3** | Builds HTML on the server and inserts data into it |
| Forms helper | **method-override** | Lets an HTML form send a `DELETE` request |
| UI | **Bootstrap 5 + Bootstrap Icons** | Layout, tables, forms, buttons, icons, dark/light theme |
| Dev tool | **nodemon** | Restarts the server automatically when files change |

---

## 2. Folder Structure

```
Dashboard_ExpressJS/
│
├── app.js                     ← Entry point: server setup, DB connection, all routes
├── package.json               ← Project info, scripts, dependencies
├── package-lock.json          ← Exact versions of installed packages (auto-generated)
├── .gitignore                 ← Tells git to ignore node_modules
│
├── models/
│   └── mydataSchema.js        ← Mongoose schema + "Student" model
│
├── views/                     ← EJS templates (rendered by the server)
│   ├── index.ejs              ← Home page: table of all students
│   ├── 404.ejs                ← "Page Not Found" page (unknown URLs / student not found)
│   ├── components/            ← Reusable partials included in pages
│   │   ├── sidebar.ejs        ← Left sidebar (Home, Add Students, profile)
│   │   ├── navbar.ejs         ← Top bar with "MET" title + search form
│   │   ├── dark-light.ejs     ← Floating Light / Dark / Auto theme switcher
│   │   └── deletemodal.ejs    ← "Are you sure?" modal shown before deleting
│   └── user/
│       ├── add.ejs            ← Form to create a new student
│       ├── edit.ejs           ← Form pre-filled with a student's data, to update it
│       ├── view.ejs           ← Details page for one student
│       └── search.ejs         ← Search results table
│
└── public/                    ← Static files served as-is to the browser
    ├── css/
    │   ├── bootstrap.min.css (+ .map)   ← Bootstrap framework styles
    │   ├── dark-light.css               ← Styles for the theme toggle button & layout helpers
    │   ├── sidebars.css                 ← Sidebar styles (from Bootstrap examples)
    │   └── myStyle.css                  ← Custom styles: collapsible sidebar, logo animation
    ├── js/
    │   ├── bootstrap.bundle.min.js (+ .map) ← Bootstrap JS (dropdowns, tooltips, modals)
    │   ├── color-modes.js               ← Dark/Light/Auto theme logic
    │   ├── sidebars.js                  ← Activates Bootstrap tooltips
    │   └── main.js                      ← Collapse/expand sidebar + remember state
    ├── img/
    │   └── moamen.png                   ← Profile picture & favicon
    └── bootstrap-icons-1.10.5/          ← Icon library (~1950 SVGs + icon font)
        └── font/bootstrap-icons.min.css ← The file actually used by the pages
```

> `node_modules/` is not in the repo — it is created by `npm install`.

---

## 3. How It Works (Big Picture)

```
 Browser                          Express server (app.js)                 MongoDB (MET)
 ───────                          ───────────────────────                 ─────────────
 GET /  ───────────────────────▶  route "/"  ──── Student.find() ───────▶  students
                                       │      ◀─── array of students ────
                                       ▼
                                 res.render("index", { students })
                                       │   (EJS fills the table)
 HTML page  ◀──────────────────────────┘
```

Every request follows the same pattern:

1. The browser sends a request (open a page, submit a form, click a button).
2. Express passes it through the **middleware** (body parsing, method override, static files).
3. The matching **route** in `app.js` runs and uses the **`Student` model** to query MongoDB.
4. The route either **renders an EJS view** with the data, or **redirects** back to `/`.

---

## 4. Running the Project

**Requirements:** Node.js and a MongoDB server running locally on port `27017`.

```bash
npm install        # install dependencies
npm run dev        # start with nodemon (auto-restart on changes)
# or
npm start          # start with plain node
```

Then open **http://localhost:3000/**.

The app connects to `mongodb://127.0.0.1:27017/MET`. The `MET` database and the `students` collection are created automatically when the first student is saved. The server only starts listening **after** the DB connection succeeds; if MongoDB is not running you will see `Mongo Connect Error` in the terminal.

---

## 5. File-by-File Explanation

### 5.1 `package.json`

- `"main": "app.js"` — the entry file.
- **Scripts**
  - `npm start` → `node app.js`
  - `npm run dev` → `nodemon app.js`
- **Dependencies:** `express`, `mongoose`, `ejs`, `method-override`, `nodemon`, `connect-livereload`

### 5.2 `.gitignore`

Contains only `node_modules` so the installed packages are not committed.

### 5.3 `models/mydataSchema.js` — the data model

Defines what a student looks like in the database:

| Field | Type | Rules |
|---|---|---|
| `first_name` | String | **required** |
| `last_name` | String | **required** |
| `email` | String | **required**, must match `something@something.something` |
| `phone` | String | optional |
| `gender` | String | optional |
| `age` | Number | optional |
| `country` | String | optional |
| `address` | String | optional |

- `{ timestamps: true }` makes Mongoose add **`createdAt`** and **`updatedAt`** automatically.
- `mongoose.model("Student", studentSchema)` creates the model. Mongoose stores it in a collection named **`students`** (lowercase + plural).
- The model is exported so `app.js` can use `Student.find()`, `Student.findById()`, etc.

### 5.4 `app.js` — the server

#### Setup & middleware

| Code | What it does |
|---|---|
| `app.set("view engine", "ejs")` | `res.render("index")` looks for `views/index.ejs` |
| `app.use(express.urlencoded({ extended: true }))` | Reads submitted form data and puts it in `req.body` as an object |
| `app.use(methodOverride("_method"))` | If the URL has `?_method=DELETE`, a `POST` is treated as `DELETE` (HTML forms only support GET and POST) |
| `app.use(express.static("public"))` | Files in `public/` are served directly, e.g. `/css/myStyle.css` → `public/css/myStyle.css` |
| `mongoose.connect(...).then(() => app.listen(3001))` | Connect to MongoDB first, then start the server |

#### Routes

| Method | URL | What it does | Response |
|---|---|---|---|
| GET | `/` | `Student.find()` — get all students | Renders `index.ejs` with `{ students }` |
| GET | `/user/add` | Show the empty form | Renders `user/add.ejs` |
| POST | `/user/add` | `new Student(req.body).save()` | Redirect to `/`; `400` on validation error, `500` otherwise |
| GET | `/user/view/:id` | `Student.findById(id)` | Renders `user/view.ejs`; `404` if not found |
| GET | `/user/edit/:id` | `Student.findById(id)` | Renders the edit form `user/edit.ejs` pre-filled with current values; `404` if not found |
| POST | `/user/edit/:id` | `Student.findByIdAndUpdate(id, req.body, { runValidators: true })` | Redirect to `/`; `400` on validation error; `404` if not found |
| DELETE | `/user/:id` | `Student.findByIdAndDelete(id)` | Redirect to `/` |
| GET | `/user/search?name=...` | Search by name (see below) | Renders `user/search.ejs` with `{ students, name }` |

**Notes on the routes**

- `:id` is a **route parameter**; its value is read with `req.params.id`.
- **The edit route is one URL with two methods**, written with `app.route()`:
  ```js
  app
    .route("/user/edit/:id")
    .get(...)   // click ✏️  → load the student and open the edit form, pre-filled
    .post(...); // click "Update Changes" → save the changes, redirect to "/"
  ```
  The `GET` handler only loads the data to fill the form; it renders `user/edit.ejs` directly, not the details page. `app.route()` keeps both methods together, so it's clear they belong to the same page.
- `runValidators: true` is needed because Mongoose does **not** run schema validation on updates by default.
- Every route is `async` and wrapped in `try/catch`, so a DB error returns an error message instead of crashing the server.
- **404 handling:**
  - `app.param("id", ...)` runs before every route with `:id`. If the id is not a valid ObjectId (e.g. `/user/view/abc`) it renders the 404 page instead of letting Mongoose throw a `CastError`.
  - View, edit, update and delete render the 404 page when the id is valid but no student has it (the query returns `null`).
  - A catch-all `app.use(...)` at the very end renders 404 for any URL that matched no route.
- The update route returns `400` with the message on a `ValidationError`, like the add route.

**How search works**

1. Read `name` from the query string (`req.query.name`) and trim spaces.
2. If it is empty → return all students.
3. Split it into words and **escape** each one with `escapeRegex`, so characters like `(`, `*`, `[` are searched literally instead of breaking the regex.
4. Use MongoDB `$or` with case-insensitive regex (`$options: "i"`). A student matches if:
   - `first_name` contains the text, **or**
   - `last_name` contains the text, **or**
   - for two or more words (e.g. `"moamen yas"`): `first_name` contains the first word **and** `last_name` contains the rest.

### 5.5 Views (`views/`)

#### EJS syntax used

| Tag | Meaning |
|---|---|
| `<%= value %>` | Print a value (HTML-escaped, safe) |
| `<%- include('file') %>` | Insert another template as raw HTML (used for components) |
| `<% code %>` | Run JavaScript without printing (`if`, `forEach`, variables) |

#### Page layout (shared by all pages)

```
┌────────────┬──────────────────────────────────────────┐
│            │  navbar.ejs  (MET  ·  [ search ] Search) │
│ sidebar    ├──────────────────────────────────────────┤
│ .ejs       │                                          │
│            │       page content (table / form)        │
│ Home       │                                          │
│ Add        │                                          │
│ Students   │                                          │
│            │                                          │
│ (profile)  │                           [theme toggle] │ ← dark-light.ejs
└────────────┴──────────────────────────────────────────┘
```

Each page:
1. Loads `color-modes.js` first in `<head>` (so the theme applies before the page appears and doesn't flash).
2. Loads Bootstrap CSS, Bootstrap Icons, and the custom CSS files.
3. Includes `dark-light.ejs`, `sidebar.ejs` (passing `activePage` to highlight the current link), and `navbar.ejs`.
4. Loads `bootstrap.bundle.min.js` and `sidebars.js` at the end of `<body>` (`main.js` comes from the sidebar component).

#### `views/index.ejs` — Home page
- Table columns: `#`, Full Name, Gender, Country, Age, Last updated, Action.
- If there are no students, it shows **"No students found."**
- Missing optional values show `N/A`. `updatedAt` is shown with `toLocaleDateString()`.
- **Action** buttons for each row:
  - 👁 **View** → link to `/user/view/<id>`
  - ✏️ **Edit** → link to `/user/edit/<id>`, which opens the edit form directly
  - 🗑 **Delete** → opens the confirm modal (`deletemodal.ejs`). The button carries `data-id` and `data-name`; when the user confirms, the modal's form sends `POST /user/<id>?_method=DELETE` (method-override turns it into `DELETE`). The tooltip sits on a wrapping `<span>` because one element can't have two `data-bs-toggle` values.
- Buttons have Bootstrap tooltips (`data-bs-toggle="tooltip"`).

#### `views/user/add.ejs` — Add student
- Form: `POST /user/add`.
- Fields: first name, last name, email, phone, age, gender (Male/Female), country (list of ~49 countries), address.
- Each input's **`name`** attribute matches a schema field, so `req.body` can be passed straight to `new Student(req.body)`.

#### `views/user/edit.ejs` — Edit student
- Same fields as *add*, but pre-filled with `value="<%= student.field %>"`.
- Gender and country use a condition to mark the current value as `selected`. The country list is an array inside the template, looped with `forEach`.
- Breadcrumb (`Home / Student Name`) and the student `_id` are shown at the top.
- Opened by `GET /user/edit/<id>`; submits to `POST /user/edit/<id>` (same URL, different method). Buttons: **Back to List**, **Update Changes**.

#### `views/user/view.ejs` — Student details
- Breadcrumb + `_id`.
- A two-column table: First Name, Last Name, Telephone, Email, Gender, Age, Country, Address, Created on, Last Update.
- Buttons: **Edit Student** and **Back to List**.

#### `views/user/search.ejs` — Search results
- Heading: `Results for: "<search text>"` (or "All Students" when empty).
- Same table and action buttons as the home page; dates use `toLocaleString()` (date + time).

#### `views/404.ejs`
"Page Not Found" page with a **Back to Home** button. It shows an optional `message` (e.g. "This student does not exist."). It is rendered with status `404` for unknown URLs and for students that are not in the database.

#### Components (`views/components/`)

| File | Purpose |
|---|---|
| `sidebar.ejs` | Dark sidebar with an `X` button to collapse it, a logo, links **Home** and **Add Students**, and the profile picture + name. Uses `activePage` to add the `active` class to the current link. Defines inline SVG icons (`home`, `people-circle`). |
| `navbar.ejs` | Top bar with the **MET** title and a search form: `GET /user/search?name=...`. On the results page the box keeps the searched text. |
| `dark-light.ejs` | Floating button (bottom-right) with a dropdown: **Light / Dark / Auto**. Defines inline SVG icons (sun, moon, half circle, check). |
| `deletemodal.ejs` | Bootstrap "Are you sure you want to delete *Name*?" modal, included in `index.ejs` and `search.ejs`. Its script listens to `show.bs.modal`, reads `data-id` / `data-name` from the clicked button, and sets the form's `action` to `/user/<id>?_method=DELETE`. |

### 5.6 Static files (`public/`)

#### `public/js/color-modes.js`
Official Bootstrap theme switcher script:
- Reads the saved theme from `localStorage` (`theme`), or uses the system preference.
- Sets `data-bs-theme="light" | "dark"` on `<html>`; Bootstrap changes all colors based on that attribute.
- When a dropdown option is clicked: save it, apply it, and mark it active.
- In **Auto** mode it follows the OS setting and reacts when it changes.

#### `public/js/main.js`
Collapsible sidebar. It is loaded **once**, from `sidebar.ejs` right after the sidebar markup, so the saved size is applied before the page appears (no flicker):
- On load: if `localStorage.isSmall === "yes"` add class `small-sidebar` to `#sidebarId`.
- `toggleSidebar()` (called by the `X` button) switches between big and small and saves the choice, so it stays the same after refresh or on another page.

#### `public/js/sidebars.js`
Finds every element with `data-bs-toggle="tooltip"` and activates it as a Bootstrap tooltip (the hover labels on View/Edit/Delete).

#### `public/css/myStyle.css` (custom)
- `.sidebar` is 280px wide with a smooth `transition`.
- `.small-sidebar` shrinks it to 77px and hides all `.sidebar-text`.
- When small, the `X` icon becomes a "menu" icon and the lightning logo is replaced by another icon with a rotate animation (via the `content` codes `\F134` / `\F46C` of Bootstrap Icons).

#### `public/css/sidebars.css`, `public/css/dark-light.css`
Styles copied from Bootstrap's official examples: page height, sidebar toggle buttons, the purple theme button (`.btn-bd-primary`), the floating toggle position (`.bd-mode-toggle`), and the vertical divider between sidebar and content (`.b-example-divider`, `.b-example-vr`).

#### `public/css/bootstrap.min.css`, `public/js/bootstrap.bundle.min.js`
The Bootstrap framework, stored locally (no CDN needed). The `.map` files only help debugging in the browser dev tools.

#### `public/bootstrap-icons-1.10.5/`
The full Bootstrap Icons package. Pages use only `font/bootstrap-icons.min.css` + the font files, through classes like `bi bi-eye`, `bi bi-pencil`, `bi bi-trash`. The ~1950 individual `.svg` files are not used directly.

#### `public/img/moamen.png`
Profile picture in the sidebar, also used as the browser tab icon (favicon).

---

## 6. Full CRUD Flow Example

| Step | User action | Request | Server | Result |
|---|---|---|---|---|
| **Create** | Click *Add Students*, fill form, Submit | `POST /user/add` | `new Student(req.body).save()` | Redirect to `/`, new row appears |
| **Read** | Open home page | `GET /` | `Student.find()` | Table of all students |
| **Read one** | Click 👁 | `GET /user/view/<id>` | `Student.findById()` | Details page |
| **Update** | Click ✏️ (form opens pre-filled), change values, *Update Changes* | `GET /user/edit/<id>` (form), then `POST /user/edit/<id>` (save) | `findById()` to fill the form, then `findByIdAndUpdate()` | Redirect to `/`, `updatedAt` changes |
| **Delete** | Click 🗑, confirm in the modal | `POST /user/<id>?_method=DELETE` → `DELETE` | `findByIdAndDelete()` | Redirect to `/`, row removed |
| **Search** | Type a name in navbar, *Search* | `GET /user/search?name=...` | `Student.find({ $or: [...] })` | Results page |

<div align="center">

# NETFLIX-BIU

**A full-stack, Netflix-style streaming platform: React web app, native Android app, Node.js API, MongoDB and a multithreaded C++ recommendation engine.**

![Node.js](https://img.shields.io/badge/Node.js-18-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![MongoDB](https://img.shields.io/badge/MongoDB-6-47A248?logo=mongodb&logoColor=white)
![C++](https://img.shields.io/badge/C%2B%2B-Recommender-00599C?logo=cplusplus&logoColor=white)
![Android](https://img.shields.io/badge/Android-Java%20%7C%20MVVM-3DDC84?logo=android&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

<img src="docs/screenshots/home.jpg" alt="Netflix-BIU home screen" width="100%"/>

</div>

---

## Contents

- [Highlights](#highlights)
- [Quick start](#quick-start)
- [Screenshots](#screenshots)
- [Architecture](#architecture)
- [The movie catalog](#the-movie-catalog)
- [API reference](#api-reference)
- [Project structure](#project-structure)
- [Development](#development)
- [Android app](#android-app)
- [Configuration](#configuration)
- [Troubleshooting](#troubleshooting)

---

## Highlights

| | |
|---|---|
| **Real catalog** | 100 well-known films with facts pulled from Wikipedia and Wikidata: release date, runtime, director, billed cast with character names, genres, language and age rating. |
| **Personal recommendations** | Every view is sent to a C++ recommendation server. *More Like This* ranks titles watched by people who also watched this movie, weighted by how much of their history overlaps with yours. |
| **Live updates** | Pressing *Play* immediately moves the title into *Recently Watched* and refreshes recommendations, without reloading the page. |
| **Cinematic browsing** | Rotating featured billboard, ranked *Trending Now* row, hover cards, details sheet and a full-screen player with keyboard shortcuts. |
| **Admin dashboard** | Catalog stats, a searchable and sortable movie table, category management with one-click *Promoted* toggles, and a side-drawer editor with drag-and-drop uploads. |
| **Secure by role** | JWT authentication; admin-only endpoints and screens. |
| **Dark & light themes** | One consistent design system with both themes, responsive from phones to wide screens. |
| **One-command setup** | `./start.sh` builds, seeds and opens the whole stack. |

---

## Quick start

**Prerequisite:** [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```bash
git clone https://github.com/orliber/Netflix-BIU.git
cd Netflix-BIU
./start.sh
```

On macOS you can also double-click **`Start Netflix-BIU.command`** in Finder.

The script starts Docker if needed, builds and runs every service, loads the catalog on the first run, waits until the site responds and opens **http://localhost:3000**.

| Command | What it does |
|---|---|
| `./start.sh` | Build, start, seed on first run, open the site |
| `./start.sh --reset` | Same, but reload the catalog, users and watch history from scratch |
| `./start.sh --stop` | Stop all services (data is kept) |

### Demo accounts

| Role | Email | Password |
|---|---|---|
| Viewer | `user0@example.com` (up to `user98`) | `password123` |
| Admin | `admin@example.com` | `admin123` |

Each demo viewer has favorite genres and a matching watch history, so recommendations are meaningful from the first login.

---

## Screenshots

### Browsing

<img src="docs/screenshots/browse.jpg" alt="Rows with ranked Trending Now, Recently Watched and hover card" width="100%"/>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/details.jpg" alt="Movie details"/><br/><sub><b>Details:</b> synopsis, credits, and cast with their characters</sub></td>
    <td width="50%"><img src="docs/screenshots/recommendations.jpg" alt="More Like This"/><br/><sub><b>More Like This:</b> recommendations from the C++ engine</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/player.jpg" alt="Video player"/><br/><sub><b>Player:</b> seek, ±10s, volume, fullscreen and keyboard shortcuts</sub></td>
    <td width="50%"><img src="docs/screenshots/search.jpg" alt="Search"/><br/><sub><b>Search</b> by title, actor, character, director or genre</sub></td>
  </tr>
</table>

### Admin dashboard

<img src="docs/screenshots/admin-movies.jpg" alt="Admin movie table" width="100%"/>

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/admin-categories.jpg" alt="Category management"/><br/><sub><b>Categories:</b> create, rename, delete, and promote to the home screen</sub></td>
    <td width="50%"><img src="docs/screenshots/admin-edit.jpg" alt="Movie editor"/><br/><sub><b>Editor:</b> media, details, categories and cast in one drawer</sub></td>
  </tr>
</table>

### Sign-up, themes and mobile

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/landing.jpg" alt="Landing page"/><br/><sub><b>Landing page</b></sub></td>
    <td width="50%"><img src="docs/screenshots/login.jpg" alt="Sign in"/><br/><sub><b>Sign in</b></sub></td>
  </tr>
</table>

<img src="docs/screenshots/light.jpg" alt="Light theme" width="100%"/>
<p align="center"><sub><b>Light theme</b></sub></p>

<img src="docs/screenshots/mobile.jpg" alt="Mobile layout" width="100%"/>
<p align="center"><sub><b>Responsive layout</b> on a phone</sub></p>

---

## Architecture

```mermaid
flowchart LR
    Web["React web app<br/>(served by the API)"] -->|REST + JWT| API
    Android["Android app<br/>Java · MVVM · Room"] -->|REST + JWT| API
    API["Main API<br/>Node.js · Express"] -->|Mongoose| DB[("MongoDB<br/>movies · users · categories")]
    API -->|"TCP text protocol<br/>POST / PATCH / GET / DELETE"| REC["Recommendation server<br/>C++ · thread pool"]
    REC --- FS[("File persistence<br/>watch history")]
```

| Service | Tech | Port | Role |
|---|---|---|---|
| `app` | Node.js 18, Express, Mongoose, Multer | `3000` | REST API, auth, uploads; also serves the production React build |
| `mongo` | MongoDB 6 | `27017` | Movies, users, categories and each user's watch history |
| `recommendation_server` | C++20, CMake, thread pool | `8080` | Records views and recommends movies from similar users' histories |
| `test_case` | Python 3.9 | – | Seeds the catalog, users and watch history (run by `start.sh`) |

**How a view flows through the system:** the client calls `POST /api/movies/:id/recommend`. The API moves the movie to the front of the user's history in MongoDB and forwards `POST`/`PATCH userId movieId` to the recommender over TCP. Later, `GET /api/movies/:id/recommend` asks the recommender for similar titles and the client loads their details.

Uploaded media and the recommender's history live in Docker volumes (`uploads`, `recommendation_data`, `mongo_data`), so they survive restarts and rebuilds.

---

## The movie catalog

The demo catalog is generated, not hand-typed:

1. **[`MainApi/test/catalog/films.json`](MainApi/test/catalog/films.json)**: the curated list: Wikipedia article, the Netflix-style rows it belongs to, and a short synopsis for each film.
2. **[`build_catalog.py`](MainApi/test/catalog/build_catalog.py)** resolves each article, pulls structured facts from Wikidata, takes the billed cast order from the Wikipedia infobox, downloads the poster and renders a 1280×720 artwork (blurred backdrop with the poster centered).
3. The output ([`movies.json`](MainApi/test/catalog/movies.json) and `images/`) is committed, so seeding works offline.
4. **[`test.py`](MainApi/test/test.py)** creates the admin and 99 viewers, the 11 categories and 100 movies, then simulates taste-based watching (each viewer favors two categories).

To add a film, add it to `films.json`, then run:

```bash
cd MainApi/test/catalog && python3 build_catalog.py   # needs: pip install requests pillow
cd ../../.. && ./start.sh --reset
```

> Movie facts come from Wikipedia and Wikidata. Posters are the copyrighted artwork of their owners and are included only as demo content for this academic project. Demo video clips are generic stock footage.

---

## API reference

All endpoints are under `/api`. Everything except sign-up and sign-in requires `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/users` | Sign up (`email`, `password`, `nickname`, `picture`) |
| `GET` | `/users/:id` | Get a user profile |
| `POST` | `/tokens` | Sign in, returns `{ token }` (JWT with `userId` and `admin`) |
| `GET` | `/movies` | Home screen: promoted categories with movies, plus the user's recently watched titles |
| `GET` | `/movies?all=true` | Full catalog with categories *(admin)* |
| `POST` | `/movies` | Create a movie. `multipart/form-data`: `data` (JSON), `image`, `video` |
| `GET` | `/movies/:id` | Movie details |
| `PUT` | `/movies/:id` | Replace a movie (same format as create; files optional) |
| `DELETE` | `/movies/:id` | Delete a movie and its watch history |
| `POST` | `/movies/:id/recommend` | Record that the user watched the movie |
| `GET` | `/movies/:id/recommend` | Recommended movie IDs for this user and movie |
| `GET` | `/movies/search/:query` | Search titles, synopsis, director, cast, characters, genre and language |
| `GET` · `POST` | `/categories` | List / create categories (`name`, `promoted`) |
| `GET` · `PATCH` · `DELETE` | `/categories/:id` | Read / update / delete a category |

<details>
<summary>Example: sign in and fetch the home screen</summary>

```bash
TOKEN=$(curl -s -X POST localhost:3000/api/tokens \
  -H 'Content-Type: application/json' \
  -d '{"email":"user0@example.com","password":"password123"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')

curl -s localhost:3000/api/movies -H "Authorization: Bearer $TOKEN"
```

</details>

---

## Project structure

```
Netflix-BIU/
├── start.sh                    # one-command build / seed / run
├── docker-compose.yml          # app · mongo · recommendation_server · test_case
├── MainApi/                    # Node.js REST API (Express + Mongoose)
│   ├── controllers/  services/  models/  routes/  middleware/
│   └── test/                   # seeding: test.py + catalog/ (films, artwork, builder)
├── netflix-web/                # React web app
│   └── src/
│       ├── api.js              # fetch helper, session, live library updates
│       ├── styles/global.css   # design tokens (dark/light), buttons, forms, overlays
│       └── components/
│           ├── browse/         # Home, Billboard, Row, MovieCard, MovieModal, Search
│           ├── admin/          # Dashboard, MoviesPanel, CategoriesPanel, MovieForm
│           ├── auth/           # Landing, Login, Signup
│           ├── player/         # VideoPlayer
│           ├── layout/         # Navbar
│           └── ui/             # toasts, dialogs, switch, drawer
├── RecommendationSystem/       # C++ recommendation server (CMake, GoogleTest)
├── netflix-android/            # Android app (Java, MVVM, Room, Retrofit)
└── docs/screenshots/           # images used in this README
```

---

## Development

**Web app with hot reload**, against the running API:

1. Start the backend with `./start.sh`.
2. Add `"proxy": "http://localhost:3000"` to `netflix-web/package.json`.
3. Start the dev server:

```bash
cd netflix-web && npm install
PORT=3001 npm start                      # http://localhost:3001
```

**Rebuild a single service** after code changes:

```bash
docker compose up --build -d app                     # API + web build
docker compose up --build -d recommendation_server   # C++ server
```

**Logs:** `docker compose logs -f app`

The recommender's unit tests (GoogleTest) are built as part of its Docker image, in `RecommendationSystem/test`.

---

## Android app

The Android client (`netflix-android/`) uses the same API. It follows MVVM with Room and LiveData, uses Retrofit, and targets SDK 35 (minimum 24).

1. Start the backend with `./start.sh`.
2. Open `netflix-android/` in Android Studio.
3. In `app/src/main/java/com/example/netflix_android/Utils/Constants.java`, set `BASE_URL` to your computer's LAN address (for example `http://192.168.1.40:3000/`). On the Android emulator, use `http://10.0.2.2:3000/`.
4. Run the app on an emulator or on a device on the same network.

Screens are shown in the [Android walkthrough](wiki/android_example.md).

---

## Configuration

Runtime settings are defined in [`docker-compose.yml`](docker-compose.yml):

| Setting | Default | How to change |
|---|---|---|
| Web and API port | `3000` | Run with `APP_PORT=4000 ./start.sh` |
| JWT signing secret | `sod` | Edit `SECRET` under the `app` service. **Change it for any real deployment.** |
| MongoDB connection | `mongodb://mongo:27017/NetFlix` | `CONNECTION_STRING` under the `app` service |

`start.sh` also creates an empty `MainApi/config/.env.prod`, which the API loads at startup. Values set in `docker-compose.yml` take precedence over it.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `Docker didn't start` | Open Docker Desktop manually, wait until it's running, then run `./start.sh` again. |
| Port `3000` is already in use | Stop the other process, or run `APP_PORT=4000 ./start.sh` and open http://localhost:4000. |
| Empty *More Like This* | Watch a few titles first. New accounts have no history yet. |
| Broken images or odd data after experimenting | `./start.sh --reset` reloads everything from the catalog. |
| macOS blocks `Start Netflix-BIU.command` | Right-click it → **Open** → **Open**. |

More guides: [Installation (manual Docker steps)](wiki/installation.md) · [Web walkthrough](wiki/web_example.md) · [Android walkthrough](wiki/android_example.md)

---

<div align="center">
<sub>Built for the Advanced Programming Systems course at Bar-Ilan University.</sub>
</div>

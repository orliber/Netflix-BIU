"""
Seeds the platform with a realistic catalog.

- 100 real films from catalog/movies.json (built by catalog/build_catalog.py):
  real titles, synopses, runtimes, release dates, directors, billed cast with
  characters, genres, language and age ratings, plus landscape poster artwork.
- Netflix-style categories ("Trending Now", "Comedies", ...) taken from the catalog.
- An admin (admin@example.com / admin123) and 99 users (user0..user98@example.com /
  password123), each with favorite categories and a watch history that follows
  their taste, so the recommendation engine has meaningful signal.
"""
import glob
import json
import os
import random
from urllib.parse import urljoin

import requests
from pymongo import MongoClient

BASE_URL = os.getenv("BASE_URL", "http://localhost:4000/api/")
LOGIN_URL = urljoin(BASE_URL, "tokens/")
USER_URL = urljoin(BASE_URL, "users/")
CATEGORY_URL = urljoin(BASE_URL, "categories/")
MOVIE_URL = urljoin(BASE_URL, "movies/")
RECOMMEND_URL = urljoin(MOVIE_URL, "{movie_id}/recommend")

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/")
DB_NAME = os.getenv("DBNAME", "NetFlix")

HERE = os.path.dirname(os.path.abspath(__file__))
CATALOG_DIR = os.path.join(HERE, "catalog")

ADMIN = {"email": "admin@example.com", "password": "admin123", "nickname": "Admin", "picture": "default"}

NICKNAMES = [
    "Noa", "Daniel", "Maya", "Yoni", "Tamar", "Itay", "Shira", "Omer", "Yael", "Eitan",
    "Liam", "Emma", "Olivia", "Noah", "Ava", "Lucas", "Mia", "Ethan", "Sofia", "Leo",
    "Amelia", "Mateo", "Chloe", "Elijah", "Zoe", "James", "Lily", "Benjamin", "Grace", "Henry",
]

random.seed(42)  # reproducible data set


def login(email, password):
    response = requests.post(LOGIN_URL, json={"email": email, "password": password})
    if response.status_code == 200:
        return response.json().get("token")
    print(f"❌ Failed to log in with {email}: {response.text}")
    return None


def clear_database():
    client = MongoClient(MONGO_URI)
    db = client[DB_NAME]
    for collection in ["categories", "counters", "movies", "users"]:
        db[collection].delete_many({})
        print(f"Cleared collection: {collection}")
    client.close()


def create_users():
    """Returns [(user dict, token)]; the admin is first."""
    client = MongoClient(MONGO_URI)
    db = client[DB_NAME]

    users = []
    response = requests.post(USER_URL, json=ADMIN)
    if response.status_code == 201:
        db.users.update_one({"email": ADMIN["email"]}, {"$set": {"admin": True}})
        users.append(ADMIN)
        print("✅ Admin user created (admin@example.com / admin123).")
    else:
        print(f"❌ Failed to create admin user: {response.text}")

    for i in range(99):
        user = {
            "email": f"user{i}@example.com",
            "password": "password123",
            "nickname": f"{NICKNAMES[i % len(NICKNAMES)]}{'' if i < len(NICKNAMES) else i}",
            "picture": "default",
        }
        response = requests.post(USER_URL, json=user)
        if response.status_code == 201:
            users.append(user)
        else:
            print(f"❌ Failed to create user {user['email']}: {response.text}")
    client.close()

    logged_in = [(u, login(u["email"], u["password"])) for u in users]
    return [(u, t) for u, t in logged_in if t]


def create_categories(rows, token):
    """Returns {row id: category id}."""
    headers = {"Authorization": f"Bearer {token}"}
    category_ids = {}
    for row in rows:
        response = requests.post(CATEGORY_URL, json={"name": row["name"], "promoted": row["promoted"]},
                                 headers=headers)
        if response.status_code == 201:
            category_ids[row["id"]] = response.headers["Location"].split("/")[-1]
        else:
            print(f"❌ Failed to create category {row['name']}: {response.text}")
    return category_ids


def create_movies(movies, category_ids, token):
    headers = {"Authorization": f"Bearer {token}"}
    video_files = sorted(glob.glob(os.path.join(HERE, "videos", "*.*")))
    created = 0

    for movie in movies:
        data = {k: v for k, v in movie.items() if k not in ("rows", "image", "wikipedia")}
        data["categories"] = [category_ids[r] for r in movie["rows"] if r in category_ids]
        data["properties"] = {**movie["properties"], "wikipedia": movie["wikipedia"]}

        with open(os.path.join(CATALOG_DIR, "images", movie["image"]), "rb") as image, \
                open(random.choice(video_files), "rb") as video:
            response = requests.post(MOVIE_URL, headers=headers, data={"data": json.dumps(data)},
                                     files={"image": (movie["image"], image, "image/jpeg"),
                                            "video": ("trailer.mp4", video, "video/mp4")})
        if response.status_code == 201:
            created += 1
        else:
            print(f"❌ Failed to create movie {movie['name']}: {response.text}")
    return created


def movie_ids_by_row(movies):
    """{row id: [movie _id]} using the ids the API assigned."""
    client = MongoClient(MONGO_URI)
    ids = {m["name"]: m["_id"] for m in client[DB_NAME].movies.find({}, {"name": 1})}
    client.close()
    by_row = {}
    for movie in movies:
        if movie["name"] in ids:
            for row in movie["rows"]:
                by_row.setdefault(row, []).append(ids[movie["name"]])
    return by_row, list(ids.values())


def simulate_watching(users, by_row, all_ids):
    """Every user favors two categories: most of what they watch comes from those."""
    tastes = [r for r in by_row if r != "trending"]
    total = 0
    for user, token in users[1:]:  # skip admin
        favorites = random.sample(tastes, 2)
        pool = sorted({m for r in favorites for m in by_row[r]})
        count = random.randint(8, 16)
        watched = set(random.sample(pool, min(len(pool), int(count * 0.75))))
        while len(watched) < count:
            watched.add(random.choice(all_ids))

        headers = {"Authorization": f"Bearer {token}"}
        for movie_id in watched:
            response = requests.post(RECOMMEND_URL.format(movie_id=movie_id), headers=headers)
            if response.status_code == 201:
                total += 1
            else:
                print(f"❌ {user['email']} failed to watch movie {movie_id}: {response.text}")
        print(f"  {user['nickname']:<12} likes {favorites[0]} & {favorites[1]} - watched {len(watched)} movies")
    return total


def main():
    with open(os.path.join(CATALOG_DIR, "movies.json"), encoding="utf-8") as f:
        catalog = json.load(f)

    print("Clearing database...")
    clear_database()

    print("Creating users...")
    users = create_users()
    print(f"Created and logged in {len(users)} users (including the admin).")
    admin_token = users[0][1]

    print("Creating categories...")
    category_ids = create_categories(catalog["rows"], admin_token)
    print(f"Created {len(category_ids)} categories.")

    print("Creating movies...")
    created = create_movies(catalog["movies"], category_ids, admin_token)
    print(f"Created {created} movies.")

    print("Simulating watch history...")
    by_row, all_ids = movie_ids_by_row(catalog["movies"])
    total = simulate_watching(users, by_row, all_ids)
    print(f"✅ Recorded {total} views. Done!")


if __name__ == "__main__":
    main()

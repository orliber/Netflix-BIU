#!/usr/bin/env bash
#
# One command to run the whole Netflix-BIU platform:
#   ./start.sh          build + start everything, seed the catalog on first run, open the site
#   ./start.sh --reset  same, but wipe and reseed the catalog (movies, users, watch history)
#   ./start.sh --stop   stop everything
#
set -euo pipefail
cd "$(dirname "$0")"

APP_URL="http://localhost:${APP_PORT:-3000}"
RESET=false

bold() { printf '\n\033[1m%s\033[0m\n' "$1"; }
fail() { printf '\n\033[31m✗ %s\033[0m\n' "$1"; exit 1; }

case "${1:-}" in
  --stop)
    docker compose down
    echo "Stopped."
    exit 0
    ;;
  --reset) RESET=true ;;
  "") ;;
  *) fail "Unknown option: $1 (use --reset or --stop)" ;;
esac

# 1. Docker
command -v docker >/dev/null || fail "Docker is not installed. Get it from https://www.docker.com/products/docker-desktop/"
if ! docker info >/dev/null 2>&1; then
  bold "Starting Docker..."
  if [[ "$(uname)" == "Darwin" ]]; then
    open -a Docker
  fi
  for _ in $(seq 1 60); do
    docker info >/dev/null 2>&1 && break
    sleep 2
  done
  docker info >/dev/null 2>&1 || fail "Docker didn't start. Open Docker Desktop and run this again."
fi

# 2. Config file the API expects (defaults are fine, it may stay empty)
mkdir -p MainApi/config
touch MainApi/config/.env.prod

# 3. Build and start the services
bold "Building and starting the services (the first run takes a few minutes)..."
docker compose up --build -d

# 4. Wait for the web app
bold "Waiting for the site to come up..."
for _ in $(seq 1 60); do
  curl -sf "$APP_URL" >/dev/null && break
  sleep 2
done
curl -sf "$APP_URL" >/dev/null || fail "The site didn't respond. Check the logs with: docker compose logs app"

# 5. Seed the catalog when the database is empty, when the recommender lost its history
#    (so the two stay in sync), or when asked to
count() { local n; n=$("$@" 2>/dev/null | tr -dc '0-9'); echo "${n:-0}"; }
movies=$(count docker compose exec -T mongo mongosh NetFlix --quiet --eval "db.movies.countDocuments()")
rec_users=$(count docker compose exec -T recommendation_server sh -c 'ls data/users 2>/dev/null | wc -l')

if $RESET || [[ "$movies" == "0" || "$rec_users" == "0" ]]; then
  bold "Loading the movie catalog..."
  # Start the recommender from a clean slate so it matches the fresh data
  docker compose rm -sf recommendation_server >/dev/null
  docker volume ls -q --filter label=com.docker.compose.volume=recommendation_data | xargs -r docker volume rm >/dev/null
  docker compose up -d recommendation_server
  sleep 2
  docker compose run --rm test_case | grep -E "Created|Recorded|❌" || true
else
  echo "Catalog already loaded ($movies movies). Use ./start.sh --reset to reload it."
fi

bold "✓ Netflix-BIU is running at $APP_URL"
echo "  Viewer: user0@example.com / password123"
echo "  Admin:  admin@example.com / admin123"
echo "  Stop:   ./start.sh --stop"

if [[ "$(uname)" == "Darwin" ]]; then
  [[ -n "${NO_OPEN:-}" ]] || open "$APP_URL"
elif command -v xdg-open >/dev/null; then
  xdg-open "$APP_URL" >/dev/null 2>&1 || true
fi

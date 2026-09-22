#!/usr/bin/env bash
# Double-click in Finder to start Netflix-BIU.
cd "$(dirname "$0")" && ./start.sh
echo
read -n 1 -s -r -p "Press any key to close this window"

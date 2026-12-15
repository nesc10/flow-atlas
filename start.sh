#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
for tool in node npm curl unzip; do
  command -v "$tool" >/dev/null || { echo "Install $tool first." >&2; exit 1; }
done
node -e 'const [major,minor]=process.versions.node.split(".").map(Number); if(major<22 || major===22 && minor<18) throw Error("Node.js 22.18+ is required")'
npm ci
npm run members
npm run refresh
npm run build
exec npm start

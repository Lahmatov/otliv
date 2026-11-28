#!/usr/bin/env bash
# Аудит готовности к App Store / Google Play сканером из скила app-store-compliance.
# Сканируем копию проекта без .claude/ (там лежат сами правила сканера — иначе ложные срабатывания) и node_modules.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GUARD="$ROOT/.claude/skills/app-store-compliance/agent-os/hooks/app-store-compliance-guard.sh"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
tar -C "$ROOT" --exclude=./.claude --exclude=./node_modules --exclude=./.git --exclude=./.expo --exclude=./dist -cf - . | tar -C "$TMP" -xf -
bash "$GUARD" "$TMP" "$@" | sed "s#$TMP#.#g"

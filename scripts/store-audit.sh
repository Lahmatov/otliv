#!/usr/bin/env bash
# Аудит готовности к App Store / Google Play сканером из скила app-store-compliance.
# Сканируем копию проекта без .claude/ (там лежат сами правила сканера — иначе ложные срабатывания) и node_modules.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GUARD="$ROOT/.claude/skills/app-store-compliance/agent-os/hooks/app-store-compliance-guard.sh"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# Также не сканируем чистые данные без кода (ложные срабатывания, см. docs/OTLIV-AUDIT.md):
#  - src/lib/dex/*  — тексты о животных («Striped red mullet» сканер принимает за платёжный сервис Stripe);
#  - package-lock.json — поле funding (opencollective) сканер принимает за ссылку на пожертвования.
tar -C "$ROOT" --exclude=./.claude --exclude=./node_modules --exclude=./.git --exclude=./.expo --exclude=./dist \
  --exclude=./src/lib/dex --exclude=./package-lock.json --exclude=./supabase/functions/_shared/known-species.json -cf - . | tar -C "$TMP" -xf -
bash "$GUARD" "$TMP" "$@" | sed "s#$TMP#.#g"

#!/usr/bin/env node
// Copie les images des émojis Fluent (paquet @lobehub/fluent-emoji-3d, licence
// MIT) dans public/emoji/, pour que Saturn les serve lui-même : aucun service
// extérieur ne reçoit l'adresse des utilisateurs. Lancé avant `dev` et `build`.
// Le dossier n'est pas versionné (≈25 Mo, 3 400 images).
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const pkgJson = require.resolve('@lobehub/fluent-emoji-3d/package.json');
const { version } = JSON.parse(readFileSync(pkgJson, 'utf8'));
const dest = join(root, 'public', 'emoji');
const marker = join(dest, '.version');

if (existsSync(marker) && readFileSync(marker, 'utf8') === version) process.exit(0);
mkdirSync(dest, { recursive: true });
cpSync(join(dirname(pkgJson), 'assets'), dest, { recursive: true });
writeFileSync(marker, version);
console.log(`Émojis Fluent ${version} copiés dans public/emoji/`);

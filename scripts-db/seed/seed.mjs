#!/usr/bin/env node
// Carga scripts-db/seed/tasks.json en la colección `tasks` de Firestore.
// Sin dependencias: usa la API REST (documents:commit), así que sirve igual
// para el emulador y para producción. Escribe por id (upsert): es idempotente.
//
//   node seed.mjs --project <id> [--emulator localhost:8088] [--uid <uid> --email <correo>] [--reset]
//
// --emulator  usa el emulador (también se toma de FIRESTORE_EMULATOR_HOST).
// --uid       reasigna las tareas de `local-dev` a ese uid (p. ej., tu uid de Firebase en prod).
// --reset     solo emulador: borra todos los documentos antes de cargar.
// En producción el token sale de ACCESS_TOKEN o de `gcloud auth print-access-token`.
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};
const flag = (name) => args.includes(`--${name}`);

const project = opt("project", process.env.GCLOUD_PROJECT);
const emulator = opt("emulator", process.env.FIRESTORE_EMULATOR_HOST);
const uid = opt("uid");
const email = opt("email");
if (!project) {
  console.error("Falta --project <id>");
  process.exit(2);
}
if (flag("reset") && !emulator) {
  console.error("--reset solo se permite contra el emulador");
  process.exit(2);
}

const root = `projects/${project}/databases/(default)/documents`;
const base = emulator ? `http://${emulator}/v1` : "https://firestore.googleapis.com/v1";
const token = emulator
  ? "owner" // el emulador acepta este token como administrador
  : process.env.ACCESS_TOKEN || execFileSync("gcloud", ["auth", "print-access-token"], { encoding: "utf8" }).trim();
const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

const toFields = (task) => ({
  id: { stringValue: task.id },
  userId: { stringValue: task.userId },
  userEmail: { stringValue: task.userEmail },
  title: { stringValue: task.title },
  description: { stringValue: task.description ?? "" },
  status: { stringValue: task.status },
  createdAt: { timestampValue: task.createdAt },
  completedAt: task.completedAt ? { timestampValue: task.completedAt } : { nullValue: null },
});

const here = dirname(fileURLToPath(import.meta.url));
const { tasks } = JSON.parse(readFileSync(join(here, "tasks.json"), "utf8"));
const docs = tasks.map((t) =>
  uid && t.userId === "local-dev" ? { ...t, userId: uid, userEmail: email ?? t.userEmail } : t,
);

if (flag("reset")) {
  const res = await fetch(`http://${emulator}/emulator/v1/${root}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`reset: HTTP ${res.status}`);
  console.log("emulador vaciado");
}

for (let i = 0; i < docs.length; i += 500) {
  const writes = docs.slice(i, i + 500).map((t) => ({
    update: { name: `${root}/tasks/${t.id}`, fields: toFields(t) },
  }));
  const res = await fetch(`${base}/${root}:commit`, { method: "POST", headers, body: JSON.stringify({ writes }) });
  if (!res.ok) throw new Error(`commit: HTTP ${res.status} ${await res.text()}`);
}

const byUser = Object.entries(Object.groupBy(docs, (t) => t.userId)).map(([u, l]) => `${u}=${l.length}`);
console.log(`${docs.length} tareas cargadas en ${emulator ? `el emulador ${emulator}` : "producción"} (${project}): ${byUser.join(", ")}`);

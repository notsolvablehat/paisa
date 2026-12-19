/**
 * Releases a live update of the Android app's screens (mobile/src/updates.tsx picks it up within a day):
 *
 *   npm run app:release
 *
 * Builds the app's web bundle as the next bundle number, zips it into public/app-updates/<n>.zip and
 * points public/app-updates/latest.json at it. Commit and push: once the website deploys, phones get it.
 *
 * Only for changes to screens and logic. A change that needs new native code (a plugin, a permission,
 * the widget, the icon) needs a Play release instead: bump versionCode and build the app bundle.
 *
 *   MIN_NATIVE=<versionCode>  oldest Play build this bundle runs on (default: the current versionCode,
 *                             the safe choice; lower it only if you know older builds have every plugin).
 */
import { execFileSync, execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const outDir = `${root}public/app-updates`;
const latestFile = `${outDir}/latest.json`;
const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://paisa.mohammedyaseenagha.in").replace(/\/$/, "");
const KEEP = 3; // bundles kept on the site: the newest, plus a couple for phones mid-download

const previous = existsSync(latestFile) ? JSON.parse(readFileSync(latestFile, "utf8")) : { bundle: 0 };
const bundle = (Number(previous.bundle) || 0) + 1;
const gradle = readFileSync(`${root}mobile/android/app/build.gradle`, "utf8");
const versionCode = Number(gradle.match(/^\s*versionCode\s+(\d+)/m)?.[1]);
const minNative = Number(process.env.MIN_NATIVE ?? versionCode);
if (!Number.isInteger(minNative) || minNative < 1) throw new Error("Couldn't read versionCode from build.gradle; set MIN_NATIVE.");

console.log(`Building bundle ${bundle} (runs on Play builds ${minNative} and up)…`);
execSync("npm run -s mobile:build", { cwd: root, stdio: "inherit", env: { ...process.env, APP_BUNDLE: String(bundle) } });

mkdirSync(outDir, { recursive: true });
const zip = `${outDir}/${bundle}.zip`;
rmSync(zip, { force: true });
// index.html at the zip's root, as the updater expects; -X leaves out macOS file attributes.
execFileSync("zip", ["-qrX", zip, "."], { cwd: `${root}mobile/dist` });
const checksum = createHash("sha256").update(readFileSync(zip)).digest("hex");

const latest = { bundle, url: `${SITE}/app-updates/${bundle}.zip`, checksum, minNative, releasedAt: new Date().toISOString() };
writeFileSync(latestFile, `${JSON.stringify(latest, null, 2)}\n`);

for (const f of readdirSync(outDir)) {
  const n = Number(f.match(/^(\d+)\.zip$/)?.[1]);
  if (n && n <= bundle - KEEP) rmSync(`${outDir}/${f}`);
}

const mb = (readFileSync(zip).length / 1024 / 1024).toFixed(1);
console.log(`\nBundle ${bundle} ready: public/app-updates/${bundle}.zip (${mb} MB).`);
console.log("Commit and push it; phones pick it up within a day of the website deploying.");

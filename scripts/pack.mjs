import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
const distDir = path.resolve("dist");
fs.mkdirSync(distDir, { recursive: true });

const zipPath = path.join(distDir, `dac-wa-copilot-v${pkg.version}.zip`);
if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);

const entries = ["manifest.json", "_locales", "icons", "src", "LICENSE", "README.md"];
execFileSync("zip", ["-r", zipPath, ...entries], { stdio: "inherit" });
console.log(`Packaged ${zipPath}`);

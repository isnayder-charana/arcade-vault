// PostToolUse hook (Write|Edit): format the touched file with Prettier,
// then auto-fix it with ESLint. Exits 2 with the remaining ESLint errors on
// stderr so Claude sees them and fixes them; exits 0 otherwise.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const projectDir = path.resolve(process.env.CLAUDE_PROJECT_DIR ?? process.cwd());
const isWin = process.platform === "win32";
const bin = (name) =>
  path.join(projectDir, "node_modules", ".bin", isWin ? `${name}.cmd` : name);

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}

const rawPath = input?.tool_input?.file_path;
if (!rawPath) process.exit(0);

const file = path.resolve(projectDir, rawPath);
const rel = path.relative(projectDir, file);
if (rel.startsWith("..") || path.isAbsolute(rel) || !existsSync(file)) {
  process.exit(0);
}

const run = (cmd, args) =>
  execFileSync(isWin ? `"${cmd}"` : cmd, args.map((a) => (isWin ? `"${a}"` : a)), {
    cwd: projectDir,
    shell: isWin,
    stdio: ["ignore", "pipe", "pipe"],
    encoding: "utf8",
  });

if (existsSync(bin("prettier"))) {
  try {
    run(bin("prettier"), ["--write", "--ignore-unknown", "--log-level", "warn", rel]);
  } catch (err) {
    // Syntax errors etc.: report but don't block; ESLint will flag real issues.
    process.stderr.write(`prettier: ${err.stderr || err.message}\n`);
  }
}

const lintable = new Set([".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs"]);
if (lintable.has(path.extname(file).toLowerCase()) && existsSync(bin("eslint"))) {
  try {
    run(bin("eslint"), ["--fix", "--no-warn-ignored", rel]);
  } catch (err) {
    process.stderr.write(`ESLint errors in ${rel}:\n${err.stdout || ""}${err.stderr || ""}`);
    process.exit(2);
  }
}

process.exit(0);

#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const REPO_ROOT =
  typeof import.meta.dirname === "string"
    ? path.resolve(import.meta.dirname, "..")
    : process.cwd();

const SKILL_ROOT = path.join(REPO_ROOT, "skill");

const SKILL_GROUPS = Object.freeze({
  shared: "shared-remotion",
  goal1: "goal-1-app-ui-motion",
  goal2: "goal-2-music-beat-video",
});

const TARGET_ROOTS = Object.freeze([
  path.join(REPO_ROOT, ".agents", "skills"),
  path.join(REPO_ROOT, ".claude", "skills"),
]);

function printUsage() {
  console.log(
    [
      "Usage: node scripts/sync-skills.mjs [--all | --goal 1 | --goal 2] [--check]",
      "",
      "Options:",
      "  --all       Sync all skill groups (default)",
      "  --goal 1    Sync shared-remotion + goal-1-app-ui-motion",
      "  --goal 2    Sync shared-remotion + goal-2-music-beat-video",
      "  --check     Verify synced skills match source without modifying files",
      "  -h, --help  Show this help message",
    ].join("\n"),
  );
}

function parseCliArgs(argv) {
  let mode = "all";
  let modeSet = false;
  let checkOnly = false;
  let showHelp = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === "-h" || arg === "--help") {
      showHelp = true;
      continue;
    }

    if (arg === "--check") {
      checkOnly = true;
      continue;
    }

    if (arg === "--all") {
      if (modeSet && mode !== "all") {
        throw new Error("Cannot combine --all with --goal.");
      }
      mode = "all";
      modeSet = true;
      continue;
    }

    if (arg === "--goal" || arg.startsWith("--goal=")) {
      const value = arg === "--goal" ? argv[++i] : arg.slice("--goal=".length);
      if (value !== "1" && value !== "2") {
        throw new Error(`Invalid --goal value "${value ?? ""}". Expected "1" or "2".`);
      }
      const nextMode = `goal${value}`;
      if (modeSet && mode !== nextMode) {
        throw new Error("Specify only one of --all, --goal 1, or --goal 2.");
      }
      mode = nextMode;
      modeSet = true;
      continue;
    }

    throw new Error(`Unknown option: ${arg}`);
  }

  return { mode, checkOnly, showHelp };
}

function resolveGroupNames(mode) {
  if (mode === "goal1") {
    return [SKILL_GROUPS.shared, SKILL_GROUPS.goal1];
  }
  if (mode === "goal2") {
    return [SKILL_GROUPS.shared, SKILL_GROUPS.goal2];
  }
  return [SKILL_GROUPS.shared, SKILL_GROUPS.goal1, SKILL_GROUPS.goal2];
}

function discoverGroupSkills(groupName) {
  const groupDir = path.join(SKILL_ROOT, groupName);
  if (!fs.existsSync(groupDir) || !fs.statSync(groupDir).isDirectory()) {
    throw new Error(`Required skill group directory not found: skill/${groupName}`);
  }

  const entries = fs.readdirSync(groupDir, { withFileTypes: true });
  const skills = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name === ".git") {
      continue;
    }
    const skillDir = path.join(groupDir, entry.name);
    const skillManifest = path.join(skillDir, "SKILL.md");
    if (fs.existsSync(skillManifest) && fs.statSync(skillManifest).isFile()) {
      skills.push({
        name: entry.name,
        group: groupName,
        sourceDir: skillDir,
      });
    }
  }

  skills.sort((a, b) => a.name.localeCompare(b.name));
  return skills;
}

function collectSkills(groupNames) {
  const byName = new Map();

  for (const groupName of groupNames) {
    const groupSkills = discoverGroupSkills(groupName);
    for (const skill of groupSkills) {
      if (byName.has(skill.name)) {
        const existing = byName.get(skill.name);
        throw new Error(
          `Duplicate skill "${skill.name}" found in skill/${existing.group} and skill/${skill.group}.`,
        );
      }
      byName.set(skill.name, skill);
    }
  }

  return Array.from(byName.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function listRelativeFiles(rootDir, currentDir = rootDir) {
  const files = [];
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name === ".git") {
      continue;
    }
    const fullPath = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      files.push(...listRelativeFiles(rootDir, fullPath));
    } else if (entry.isFile()) {
      files.push(path.relative(rootDir, fullPath).split(path.sep).join("/"));
    }
  }

  files.sort();
  return files;
}

function compareSkillDirectories(sourceDir, targetDir) {
  if (!fs.existsSync(targetDir) || !fs.statSync(targetDir).isDirectory()) {
    return ["directory missing"];
  }

  const sourceFiles = listRelativeFiles(sourceDir);
  const targetFiles = listRelativeFiles(targetDir);
  const targetSet = new Set(targetFiles);
  const sourceSet = new Set(sourceFiles);
  const issues = [];

  for (const relPath of sourceFiles) {
    if (!targetSet.has(relPath)) {
      issues.push(`missing file ${relPath}`);
      continue;
    }
    const srcBytes = fs.readFileSync(path.join(sourceDir, relPath));
    const dstBytes = fs.readFileSync(path.join(targetDir, relPath));
    if (Buffer.compare(srcBytes, dstBytes) !== 0) {
      issues.push(`content mismatch in ${relPath}`);
    }
  }

  for (const relPath of targetFiles) {
    if (!sourceSet.has(relPath)) {
      issues.push(`stale extra file ${relPath}`);
    }
  }

  return issues;
}

function syncSkills(selectedSkills, allManagedNames) {
  const selectedNames = new Set(selectedSkills.map((s) => s.name));

  for (const targetRoot of TARGET_ROOTS) {
    fs.mkdirSync(targetRoot, { recursive: true });

    for (const managedName of allManagedNames) {
      if (!selectedNames.has(managedName)) {
        const staleDir = path.join(targetRoot, managedName);
        if (fs.existsSync(staleDir)) {
          fs.rmSync(staleDir, { recursive: true, force: true });
        }
      }
    }

    for (const skill of selectedSkills) {
      const destDir = path.join(targetRoot, skill.name);
      fs.rmSync(destDir, { recursive: true, force: true });
      fs.cpSync(skill.sourceDir, destDir, {
        recursive: true,
        force: true,
        filter: (srcPath) => path.basename(srcPath) !== ".git",
      });
    }
  }
}

function checkSkills(selectedSkills, allManagedNames) {
  const selectedNames = new Set(selectedSkills.map((s) => s.name));
  const failures = [];

  for (const targetRoot of TARGET_ROOTS) {
    const relTargetRoot = path.relative(REPO_ROOT, targetRoot).split(path.sep).join("/");

    for (const managedName of allManagedNames) {
      if (!selectedNames.has(managedName)) {
        const unexpectedDir = path.join(targetRoot, managedName);
        if (fs.existsSync(unexpectedDir)) {
          failures.push(`${relTargetRoot}/${managedName}: stale skill not in selected goal`);
        }
      }
    }

    for (const skill of selectedSkills) {
      const destDir = path.join(targetRoot, skill.name);
      const issues = compareSkillDirectories(skill.sourceDir, destDir);
      for (const issue of issues) {
        failures.push(`${relTargetRoot}/${skill.name}: ${issue}`);
      }
    }
  }

  return failures;
}

function main() {
  const { mode, checkOnly, showHelp } = parseCliArgs(process.argv.slice(2));
  if (showHelp) {
    printUsage();
    return;
  }

  const allGroupNames = Object.values(SKILL_GROUPS);
  const allManagedSkills = collectSkills(allGroupNames);
  const allManagedNames = new Set(allManagedSkills.map((s) => s.name));

  const selectedGroupNames = resolveGroupNames(mode);
  const selectedSkills = collectSkills(selectedGroupNames);

  if (selectedSkills.length === 0) {
    throw new Error(`No skills containing SKILL.md found under: ${selectedGroupNames.join(", ")}`);
  }

  if (checkOnly) {
    const failures = checkSkills(selectedSkills, allManagedNames);
    if (failures.length > 0) {
      console.error(`Skill sync check failed (${failures.length} issue(s)):`);
      for (const failure of failures) {
        console.error(`  - ${failure}`);
      }
      console.error("Run `npm run skills:sync` to resynchronize.");
      process.exitCode = 1;
      return;
    }

    console.log(
      `Skill sync verified: ${selectedSkills.length} skills match in .agents/skills and .claude/skills (${selectedGroupNames.join(", ")}).`,
    );
    return;
  }

  syncSkills(selectedSkills, allManagedNames);
  console.log(
    `Synced ${selectedSkills.length} skills to .agents/skills and .claude/skills (${selectedGroupNames.join(", ")}).`,
  );
}

try {
  main();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[sync-skills] Error: ${message}`);
  process.exitCode = 1;
}

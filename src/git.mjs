import fs from "node:fs";
import path from "node:path";
import {execFileSync} from "node:child_process";
export function scanGitCommits(year, HOME) {
  let gitEmail = "";
  let gitName = "";
  try { gitEmail = execFileSync("git", ["config", "--global", "user.email"], { encoding: "utf8" }).trim().toLowerCase(); } catch {}
  try { gitName = execFileSync("git", ["config", "--global", "user.name"], { encoding: "utf8" }).trim().toLowerCase(); } catch {}

  const tokens = [gitEmail, gitName].filter(Boolean);
  if (!tokens.length) return {totalCommits:0,activeRepos:0,lateNightCommits:0,longestStreak:0,peakDay:null,byHour:Array(24).fill(0)};
  const roots = ["code", "projects", "dev", "src", "repos", "workspace", "Documents", "Desktop"];
  const found = [];

  for (const r of roots) {
    const base = path.join(HOME, r);
    if (!fs.existsSync(base)) continue;
    const walk = (dir, depth) => {
      if (depth > 3) return;
      let entries;
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      if (entries.some((e) => e.name === ".git")) {
        found.push(dir);
        return;
      }
      for (const e of entries) {
        if (e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules") {
          walk(path.join(dir, e.name), depth + 1);
        }
      }
    };
    walk(base, 0);
  }

  // Deduplicate worktrees via git-common-dir
  const canonical = new Map();
  for (const repo of found) {
    try {
      const cd = execFileSync("git", ["-C", repo, "rev-parse", "--git-common-dir"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      const abs = fs.realpathSync(path.resolve(repo, cd));
      if (!canonical.has(abs)) canonical.set(abs, repo);
    } catch {}
  }

  const seen = new Set();
  const byHour = Array(24).fill(0);
  const byDay = {};
  let lateNight = 0;
  let activeRepos = 0;

  for (const repo of canonical.values()) {
    let out = "";
    try {
      out = execFileSync("git", ["-C", repo, "log", "--all", `--since=${year}-01-01`, `--until=${year + 1}-01-01`, "--format=%H|%ae|%an|%aI"], {
        encoding: "utf8",
        maxBuffer: 25 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      });
    } catch { continue; }
    let repoCount = 0;
    for (const line of out.split("\n")) {
      if (!line) continue;
      const [sha, email = "", name = "", iso = ""] = line.split("|");
      if (!sha || seen.has(sha)) continue;
      if (tokens.length && !tokens.some((t) => email.toLowerCase() === t || name.toLowerCase() === t)) continue;
      if (!iso.startsWith(`${year}-`)) continue;
      seen.add(sha);
      repoCount++;
      const day = iso.slice(0, 10);
      byDay[day] = (byDay[day] || 0) + 1;
      const hr = Number(iso.slice(11, 13));
      if (!Number.isNaN(hr) && hr >= 0 && hr < 24) {
        byHour[hr]++;
        if (hr <= 4) lateNight++;
      }
    }
    if (repoCount > 0) activeRepos++;
  }

  const peakDay = Object.entries(byDay).sort((a, b) => b[1] - a[1])[0] || null;
  const days = Object.keys(byDay).sort();
  let maxStreak = 0, cur = 0, prev = null;
  for (const d of days) {
    const dt = new Date(d + "T00:00:00Z");
    cur = prev && (dt - prev) === 86400000 ? cur + 1 : 1;
    if (cur > maxStreak) maxStreak = cur;
    prev = dt;
  }

  return {
    totalCommits: seen.size,
    activeRepos,
    lateNightCommits: lateNight,
    longestStreak: maxStreak,
    peakDay: peakDay ? { day: peakDay[0], commits: peakDay[1] } : null,
    byHour,
  };
}


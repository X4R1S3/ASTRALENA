/**
 * ============================================================
 *  ASTRALENA
 *  Built by X4R1S3 INNOVATIONS
 * ============================================================
 *  Project Name    : ASTRALENA
 *  Developer       : X4R1S3
 *  Copyright       : © 2026 X4R1S3 INNOVATIONS. All Rights Reserved.
 *
 *  NOTICE:
 *  This project is officially registered under X4R1S3 INNOVATIONS.
 *  Unauthorized copying, cloning, modification, redistribution,
 *  or commercial use of this source code, in whole or in part,
 *  is strictly prohibited without prior written permission
 *  from the developer.
 *
 *  By accessing or using this project, you agree to respect
 *  the intellectual property rights of X4R1S3 INNOVATIONS.
 * ============================================================
 */

const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");
const { exec } = require("child_process");
const util = require("util");
const { CAPTION } = require('../../lib/captionEngine');

const execPromise = util.promisify(exec);

const ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, "..", "..");
const VERSION_FILE = path.join(ROOT, ".version");
const VARS_FILE = path.join(ROOT, "database/variables.json");

const SKIP = [
  "node_modules",
  "session",
  "plugins",
  ".git",
  ".env",
  "config.env",
  "database",
  "auth_info_baileys",
];

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

const _HC_OWNER = "X4R1S3";
const _HC_REPO = "ASTRALENA";
const _HC_BRANCH = "main";

function getCfg(bot) {
  const vars = readJson(VARS_FILE);
  const repoFull =
    vars.UPDATE_REPO ||
    bot.config.UPDATE_REPO ||
    process.env.UPDATE_REPO ||
    process.env.GITHUB_REPOSITORY ||
    `${_HC_OWNER}/${_HC_REPO}`;
  const [owner, repo] = repoFull.includes("/")
    ? repoFull.split("/")
    : [
        vars.UPDATE_OWNER ||
          bot.config.UPDATE_OWNER ||
          process.env.UPDATE_OWNER ||
          _HC_OWNER,
        vars.UPDATE_NAME ||
          vars.UPDATE_REPO_NAME ||
          bot.config.UPDATE_NAME ||
          bot.config.UPDATE_REPO_NAME ||
          process.env.UPDATE_NAME ||
          process.env.UPDATE_REPO_NAME ||
          _HC_REPO,
      ];

  return {
    owner,
    repo,
    branch:
      vars.UPDATE_BRANCH ||
      bot.config.UPDATE_BRANCH ||
      process.env.UPDATE_BRANCH ||
      _HC_BRANCH,
    token:
      vars.UPDATE_TOKEN ||
      bot.config.UPDATE_TOKEN ||
      process.env.UPDATE_TOKEN ||
      process.env.GITHUB_TOKEN ||
      "",
  };
}

function assertCfg(cfg) {
  if (!cfg.owner || !cfg.repo) {
    throw new Error(
      "Update repo is not configured. Set UPDATE_REPO=owner/repo or UPDATE_OWNER and UPDATE_NAME.",
    );
  }
}

function ghHeaders(cfg, raw = false) {
  const headers = {
    "User-Agent": "ASTRALENA-AI",
    Accept: raw
      ? "application/vnd.github.raw"
      : "application/vnd.github.v3+json",
  };
  if (cfg.token) headers.Authorization = `Bearer ${cfg.token}`;
  return headers;
}

async function reqJson(cfg, url) {
  const res = await axios.get(url, {
    timeout: 30000,
    headers: ghHeaders(cfg),
    validateStatus: () => true,
  });
  if (res.status < 200 || res.status >= 300) {
    const msg = res.data?.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return res.data;
}

async function reqBuffer(cfg, url) {
  const res = await axios.get(url, {
    responseType: "arraybuffer",
    timeout: 45000,
    headers: ghHeaders(cfg, true),
    validateStatus: () => true,
  });
  if (res.status < 200 || res.status >= 300) {
    throw new Error(`download failed: HTTP ${res.status}`);
  }
  return Buffer.from(res.data);
}

function isSkipped(file) {
  const norm = path.normalize(file).replace(/\\/g, "/");
  return SKIP.some((item) => {
    const skip = path.normalize(item).replace(/\\/g, "/");
    return (
      norm === skip ||
      norm.startsWith(skip + "/") ||
      norm.includes("/" + skip + "/")
    );
  });
}

async function currentSha(cfg) {
  try {
    const saved = (await fs.readFile(VERSION_FILE, "utf8")).trim();
    if (saved) return saved;
  } catch {}

  const commits = await reqJson(
    cfg,
    `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/commits?sha=${encodeURIComponent(cfg.branch)}&per_page=100`,
  );
  const sha = commits.length ? commits[commits.length - 1].sha : undefined;
  if (!sha) throw new Error("Could not detect current update version.");
  return sha;
}

async function latestSha(cfg) {
  const latest = await reqJson(
    cfg,
    `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/commits/${encodeURIComponent(cfg.branch)}`,
  );
  return latest;
}

async function compareFiles(cfg, base, head) {
  const cmp = await reqJson(
    cfg,
    `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}`,
  );
  return cmp.files || [];
}

async function treePaths(cfg, sha) {
  const tree = await reqJson(
    cfg,
    `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/git/trees/${encodeURIComponent(sha)}?recursive=1`,
  );
  if (tree.truncated) throw new Error("git tree truncated");
  return (tree.tree || []).filter((t) => t.type === "blob");
}

const SYNC_ROOTS = ["commands", "lib", "plugins", "tests"];
const SYNC_FILES = new Set(["app.js", "index.js", "package.json", "package-lock.json"]);

async function collectChangedFiles(cfg, curr, latest) {
  try {
    const blobs = await treePaths(cfg, latest.sha);
    const upstreamSet = new Set(blobs.map((b) => b.path));
    const wanted = blobs.filter(
      (b) => SYNC_FILES.has(b.path) || SYNC_ROOTS.some((r) => b.path === r || b.path.startsWith(r + "/")),
    );
    const out = [];
    const wantedSet = new Set(wanted.map((b) => b.path));
    for (const b of wanted) {
      const local = path.join(ROOT, b.path);
      let same = false;
      try {
        const st = fs.statSync(local);
        same = st.isFile() && typeof b.size === "number" ? st.size === b.size : st.isFile();
      } catch {}
      if (!same) out.push({ filename: b.path, status: "modified" });
    }
    for (const rootName of SYNC_ROOTS) {
      const rootDir = path.join(ROOT, rootName);
      if (!fs.existsSync(rootDir)) continue;
      const stack = [rootDir];
      while (stack.length) {
        const dir = stack.pop();
        for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, e.name);
          if (e.isDirectory()) stack.push(full);
          else if (e.isFile()) {
            const rel = path.relative(ROOT, full).split(path.sep).join("/");
            if (!upstreamSet.has(rel) && !wantedSet.has(rel)) {
              out.push({ filename: rel, status: "removed" });
            }
          }
        }
      }
    }
    return out;
  } catch {
    const byName = new Map();
    const add = (files) => {
      for (const f of files) byName.set(f.filename, { filename: f.filename, status: f.status });
    };
    try {
      const list = await reqJson(
        cfg,
        `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/commits?sha=${encodeURIComponent(latest.sha)}&per_page=100`,
      );
      const chain = [];
      for (const c of list) {
        chain.push(c.sha);
        if (c.sha === curr) break;
      }
      if (chain.length < 2 || chain[chain.length - 1] !== curr) throw new Error("chain incomplete");
      chain.reverse();
      for (let i = 1; i < chain.length; i++) add(await compareFiles(cfg, chain[i - 1], chain[i]));
      return [...byName.values()];
    } catch {
      return compareFiles(cfg, curr, latest.sha);
    }
  }
}

async function checkUpdates(cfg) {
  assertCfg(cfg);
  const curr = await currentSha(cfg);
  const latest = await latestSha(cfg);

  if (curr === latest.sha) {
    return {
      upToDate: true,
      curr: curr.slice(0, 8),
      latest: latest.sha.slice(0, 8),
      msg: latest.commit?.message || "",
    };
  }

  const cmp = await reqJson(
    cfg,
    `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/compare/${curr}...${latest.sha}`,
  );
  return {
    upToDate: false,
    curr: curr.slice(0, 8),
    latest: latest.sha.slice(0, 8),
    commits: (cmp.commits || []).map((c) => ({
      hash: c.sha.slice(0, 8),
      msg: c.commit?.message || "No message",
      date: c.commit?.author?.date
        ? new Date(c.commit.author.date).toLocaleDateString()
        : "",
    })),
    totalCommits: (cmp.commits || []).length,
  };
}

async function applyUpdate(cfg) {
  assertCfg(cfg);
  const curr = await currentSha(cfg);
  const latest = await latestSha(cfg);

  if (curr === latest.sha) {
    return {
      ok: true,
      upToDate: true,
      curr: curr.slice(0, 8),
      latest: latest.sha.slice(0, 8),
      msg: latest.commit?.message || "",
    };
  }

  const cmp = await reqJson(
    cfg,
    `https://api.github.com/repos/${cfg.owner}/${cfg.repo}/compare/${curr}...${latest.sha}`,
  );
  const files = await collectChangedFiles(cfg, curr, latest);
  const commits = (cmp.commits || []).map((c) => ({
    hash: c.sha.slice(0, 8),
    msg: c.commit?.message || "No message",
  }));

  const updated = [];
  const removed = [];
  const skipped = [];
  const failed = [];

  for (const file of files) {
    const name = file.filename;
    if (isSkipped(name)) {
      skipped.push(name);
      continue;
    }

    const fullPath = path.join(ROOT, name);
    if (!fullPath.startsWith(ROOT + path.sep)) {
      failed.push(name);
      continue;
    }

    if (file.status === "removed") {
      try {
        await fs.remove(fullPath);
        removed.push(name);
      } catch {
        failed.push(name);
      }
      continue;
    }

    try {
      const url = `https://raw.githubusercontent.com/${cfg.owner}/${cfg.repo}/${latest.sha}/${name}`;
      const content = await reqBuffer(cfg, url);
      if (!content.length) throw new Error("empty download");
      await fs.ensureDir(path.dirname(fullPath));
      await fs.writeFile(fullPath, content);
      updated.push(name);
    } catch {
      failed.push(name);
    }
  }

  if (!failed.length) await fs.writeFile(VERSION_FILE, latest.sha);

  const dependencyChanged = [...updated, ...removed].some((f) =>
    /(^|\/)package(-lock)?\.json$/.test(f),
  );
  if (dependencyChanged && !failed.length) {
    await execPromise("npm install", {
      cwd: ROOT,
      timeout: 180000,
      maxBuffer: 1024 * 1024,
    });
  }

  const changed = [...updated, ...removed];
  const commandOnly =
    changed.length > 0 && changed.every((f) => f.startsWith("commands/"));
  const needRestart = changed.some(
    (f) =>
      f === "index.js" ||
      f === "app.js" ||
      f === "package.json" ||
      f === "package-lock.json" ||
      f.startsWith("lib/"),
  );

  return {
    ok: failed.length === 0,
    upToDate: false,
    curr: curr.slice(0, 8),
    latest: latest.sha.slice(0, 8),
    commits,
    updated,
    removed,
    skipped,
    failed,
    commandOnly,
    needRestart,
    total: files.length,
  };
}

function shortList(items, limit = 8) {
  if (!items?.length) return "none";
  const shown = items.slice(0, limit).join("\n");
  const more =
    items.length > limit ? `\n... and ${items.length - limit} more` : "";
  return shown + more;
}

module.exports = {
  _helpers: { getCfg, checkUpdates, applyUpdate, VERSION_FILE, collectChangedFiles, compareFiles, isSkipped },
  name: "update",
  aliases: ["upd", "upgrade"],
  category: "owner",
    reactions: { start: '😜' },
  description: "Update local files from GitHub API",
  ownerOnly: true,

  async execute(bot, m, args) {
    const sub = (args[0] || "").toLowerCase();
    const cfg = getCfg(bot);

    try {
      if (!sub || sub === "check") {
        await m.reply("Checking for updates...");
        const result = await checkUpdates(cfg);
        if (result.upToDate) {
          return await m.reply(`Bot is up to date.\n\nCurrent: ${result.curr}`);
        }

        const commits = result.commits
          .slice(0, 10)
          .map(
            (c, i) =>
              `${i + 1}. [${c.hash}] ${c.msg}${c.date ? ` (${c.date})` : ""}`,
          )
          .join("\n");
        const more =
          result.totalCommits > 10
            ? `\n... and ${result.totalCommits - 10} more commits`
            : "";

        return await m.reply(
          `Updates available.\n\n` +
            `Current: ${result.curr}\n` +
            `Latest: ${result.latest}\n` +
            `Total: ${result.totalCommits}\n\n` +
            `${commits}${more}\n\n` +
            `Use ${bot.prefix}update now to update.`,
        );
      }

      if (sub === "now") {
        await m.reply("Updating...");
        const result = await applyUpdate(cfg);

        if (result.upToDate) {
          return await m.reply(`Bot is up to date.\n\nCurrent: ${result.curr}`);
        }

        if (!result.ok) {
          return await m.reply(
            `Update failed.\n\n` +
              `Failed files: ${result.failed.length}\n` +
              `${shortList(result.failed)}`,
          );
        }

        const commits =
          result.commits
            .map((c, i) => `${i + 1}. [${c.hash}] ${c.msg}`)
            .join("\n") || "none";

        await m.reply(
          `Update completed.\n\n` +
            `From: ${result.curr}\n` +
            `To: ${result.latest}\n\n` +
            `Applied commits:\n${commits}\n\n` +
            `Updated: ${result.updated.length}\n` +
            `Removed: ${result.removed.length}\n` +
            `Skipped: ${result.skipped.length}`,
        );

        if (result.needRestart) {
          await m.reply("Restarting bot...");
          try { require("../../lib/restartNotice").mark("update", m.chat); } catch {}
          setTimeout(() => process.exit(0), 1000);
          return;
        }

        const _done = require("../../lib/restartNotice").MESSAGES.update;

        if (result.commandOnly && bot.reloader) {
          const reload = await bot.reloader.reload();
          await m.reply(reload.message);
          return await m.reply(_done);
        }

        return await m.reply(_done);
      }

      return await m.reply(
        `Usage:\n` +
          `${bot.prefix}update - check updates\n` +
          `${bot.prefix}update now - apply updates\n\n` +
          `Config:\n` +
          `${bot.prefix}setvar UPDATE_REPO=owner/repo\n` +
          `${bot.prefix}setvar UPDATE_BRANCH=master\n` +
          `${bot.prefix}setvar UPDATE_TOKEN=github_token`,
      );
    } catch (e) {
      return await m.reply(`Update failed: ${e.message}`);
    }
  },
};

    

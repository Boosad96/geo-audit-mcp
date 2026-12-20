#!/usr/bin/env node
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { inspect } from "../src/checks.js";
import { audit, fixes, compare, format } from "../src/audit.js";

const usage =
  "geo-audit audit URL | fixture FILE | fixes URL [--apply NEW_DIR] | compare URL URL [--json] | serve";
const args = process.argv.slice(2);
const json = args.includes("--json");
if (json) args.splice(args.indexOf("--json"), 1);
const [mode, url, other, dir] = args;
try {
  if (!mode || mode === "--help") console.log(usage);
  else if (mode === "serve") await import("../src/server.js");
  else {
    let result;
    if (mode === "fixture" && args.length === 2)
      result = inspect(JSON.parse(await readFile(url, "utf8")));
    else if (mode === "audit" && args.length === 2) result = await audit(url);
    else if (mode === "compare" && args.length === 3)
      result = compare(...(await Promise.all([audit(url), audit(other)])));
    else if (
      mode === "fixes" &&
      (args.length === 2 || (args.length === 4 && other === "--apply" && dir))
    ) {
      result = fixes(await audit(url));
      if (dir) {
        await mkdir(dir);
        for (const [file, text] of Object.entries(result.files))
          await writeFile(dir + "/" + file, text, { flag: "wx" });
        console.error("Draft directory created: " + dir);
      }
    } else throw Error(usage);
    console.log(json ? JSON.stringify(result, null, 2) : format(result));
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
}

import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { candidates } from "../candidates/ordered.mjs";
import { smallArrayCandidate } from "../candidates/small-array.mjs";
import { readTrace, replayTape } from "./replay.mjs";

const hash = (...values) => values.reduce((h, token) => (Math.imul(h, 31) + token) >>> 0, 0);

function traceFile(t, rows) {
    const dir = mkdtempSync(join(tmpdir(), "arkbattle-replay-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const path = join(dir, "trace.jsonl");
    writeFileSync(path, rows.map((row) => JSON.stringify(row)).join("\n") + "\n");
    return path;
}

test("actual consumption, interleaved iterators, object tokens, prior version branches and raw draft clones", async (t) => {
    const path = traceFile(t, [
        ["CREATE", "Unit", 1, 0],
        ["CLONE", "Unit", 1, 2, 0],
        ["SET", "Unit", 2, 3, 1, 10, "draft"],
        ["SET", "Unit", 3, 4, 2, 20, "draft"],
        ["CREATE", "Effect", 5, 0],
        ["SET", "Effect", 5, 6, 1, 11, "store"],
        ["CREATE", "Occupancy", 7, 0],
        ["KEY", 30, 42],
        ["CLONE", "Occupancy", 7, 8, 0],
        ["SET", "Occupancy", 8, 9, 30, 31, "draft"],
        ["START", 0],
        ["SIZE", "Unit", 4, 2],
        ["OPEN", "Unit", 4, 1, "entries", 2],
        ["NEXT", "Unit", 1, 1, false, hash(1, 10)],
        ["OPEN", "Unit", 4, 2, "keys", 2],
        ["NEXT", "Unit", 2, 1, false, hash(1)],
        ["BREAK", "Unit", 2],
        ["CLONE", "Unit", 4, 10, 2],
        ["DELETE", "Unit", 10, 11, 1, "draft"],
        ["SET", "Unit", 11, 12, 1, 21, "draft"],
        ["GET", "Unit", 4, 1, 10],
        ["GET", "Unit", 12, 1, 21],
        ["NEXT", "Unit", 1, 1, true, hash(2, 20)],
        ["NEXT", "Unit", 2, 1, true, hash(2)],
        ["OPEN", "Unit", 12, 3, "values", 2],
        ["NEXT", "Unit", 3, 2, true, hash(20, 21)],
        ["SET", "Effect", 6, 6, 1, 11, "store"],
        ["SET", "Effect", 6, 13, 2, 22, "store"],
        ["DELETE", "Effect", 13, 14, 1, "store"],
        ["SET", "Effect", 6, 15, 3, 33, "store"],
        ["GET", "Effect", 6, 2, 0],
        ["HAS", "Effect", 14, 1, false],
        ["OPEN", "Effect", 15, 4, "values", 2],
        ["NEXT", "Effect", 4, 2, true, hash(11, 33)],
        ["OPEN", "Occupancy", 9, 5, "keys", 1],
        ["NEXT", "Occupancy", 5, 1, true, hash(30)],
        ["TICK", 1],
    ]);
    const trace = await readTrace(path);
    assert.equal(trace.tickCount, 1);
    assert.equal(trace.tokens[30], 42);
    assert.equal(trace.tapes.get("Unit").stats.setup.SET, 2);
    assert.equal(trace.tapes.get("Unit").stats.measured.yielded, 6);
    for (const tape of trace.tapes.values()) {
        for (const candidate of [...candidates, smallArrayCandidate])
            assert.equal(replayTape(tape, trace, candidate, 1).verified, true);
    }
    const one = await readTrace(path, "effect");
    assert.deepEqual([...one.tapes.keys()], ["Effect"]);
});

test("reject raw draft writes whose prior version is still observed", async (t) => {
    const path = traceFile(t, [
        ["CREATE", "Unit", 1, 0],
        ["START", 0],
        ["CLONE", "Unit", 1, 2, 0],
        ["SET", "Unit", 2, 3, 1, 10, "draft"],
        ["GET", "Unit", 2, 1, 0],
        ["TICK", 1],
    ]);
    const trace = await readTrace(path);
    assert.throws(
        () => replayTape(trace.tapes.get("Unit"), trace, candidates[0], 1),
        /previous version remains observable/,
    );
});

test("preserve null host keys and their iteration hashes", async (t) => {
    const path = traceFile(t, [
        ["CREATE", "EffectHost", 1, 0],
        ["START", 0],
        ["KEY", 1, null],
        ["CLONE", "EffectHost", 1, 2, 0],
        ["SET", "EffectHost", 2, 3, 1, 10, "draft"],
        ["GET", "EffectHost", 3, 1, 10],
        ["OPEN", "EffectHost", 3, 1, "entries", 1],
        ["NEXT", "EffectHost", 1, 1, true, hash(1, 10)],
        ["CLONE", "EffectHost", 3, 4, 1],
        ["DELETE", "EffectHost", 4, 5, 1, "draft"],
        ["GET", "EffectHost", 3, 1, 10],
        ["HAS", "EffectHost", 5, 1, false],
        ["TICK", 1],
    ]);
    const trace = await readTrace(path);
    assert.equal(trace.tokens[1], null);
    for (const candidate of [...candidates, smallArrayCandidate]) {
        assert.equal(replayTape(trace.tapes.get("EffectHost"), trace, candidate, 1).verified, true);
    }
});

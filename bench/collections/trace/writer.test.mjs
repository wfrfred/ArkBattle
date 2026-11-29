import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { TraceRecorder } from "./writer.mjs";

function capture(callback) {
    const directory = mkdtempSync(join(tmpdir(), "arkbattle-writer-test-"));
    const path = join(directory, "trace.jsonl");
    const recorder = new TraceRecorder(path);
    try {
        callback(recorder);
        const summary = recorder.summary();
        recorder.close();
        const rows = readFileSync(path, "utf8").trim().split("\n").map(JSON.parse);
        return { rows, summary };
    } finally {
        recorder.close();
        rmSync(directory, { recursive: true, force: true });
    }
}

test("recorder preserves version dependencies and interleaved iterator advancement", () => {
    const { rows, summary } = capture((recorder) => {
        const empty = recorder.create("Unit");
        const a = { id: 1 };
        const b = { id: 2 };
        const c = { id: 3 };
        const va = { value: "a" };
        const vb = { value: "b" };
        const vc = { value: "c" };
        const first = recorder.set("Unit", empty, a, va, true, 1, "store");
        const second = recorder.set("Unit", first, b, vb, true, 2, "store");
        const third = recorder.set("Unit", second, c, vc, true, 3, "store");
        assert.equal(recorder.set("Unit", third, b, vb, false, 3, "store"), third);
        recorder.start(0);

        const native = new Map([
            [a, va],
            [b, vb],
            [c, vc],
        ]);
        const iterator = recorder.iterator("Unit", third, "entries", 3, native.entries());
        assert.deepEqual(iterator.next(), { done: false, value: [a, va] });
        assert.deepEqual(iterator.return(), { done: true, value: undefined });

        // A native Map iterator has no return() and can be resumed after a
        // for-of break. The writer must neither drain it nor close it.
        recorder.get("Unit", first, a, va);
        assert.deepEqual(iterator.next(), { done: false, value: [b, vb] });
        assert.deepEqual(iterator.next(), { done: false, value: [c, vc] });
        assert.deepEqual(iterator.next(), { done: true, value: undefined });
        recorder.tick(1);
    });

    assert.deepEqual(rows, [
        ["CREATE", "Unit", 1, 0],
        ["SET", "Unit", 1, 2, 1, 2, "store"],
        ["SET", "Unit", 2, 3, 3, 4, "store"],
        ["SET", "Unit", 3, 4, 5, 6, "store"],
        ["SET", "Unit", 4, 4, 3, 4, "store"],
        ["START", 0],
        ["OPEN", "Unit", 4, 1, "entries", 3],
        ["NEXT", "Unit", 1, 1, false, 33],
        ["BREAK", "Unit", 1],
        ["GET", "Unit", 2, 1, 2],
        // Hash restarts at zero for this contiguous run: 3,4,5,6.
        ["NEXT", "Unit", 1, 2, true, 93378],
        ["TICK", 1],
    ]);
    assert.equal(summary.versions, 4);
    assert.equal(summary.phases.setup.Unit.unchangedWrites, 1);
    assert.equal(summary.phases.setup.Unit.additions, 3);
    assert.equal(summary.phases.battle.Unit.priorVersionReads, 1);
    assert.deepEqual(summary.phases.battle.Unit.iteration, {
        offered: 3,
        consumed: 3,
        nextCalls: 4,
        completed: 1,
        breaks: 1,
        earlyBreaks: 1,
        maxConsumed: 3,
        consumedLengths: { 3: 1 },
        meanConsumed: 3,
        meanOffered: 3,
    });
});

test("primitive key metadata precedes its first key usage, including an existing token", () => {
    const { rows, summary } = capture((recorder) => {
        const empty = recorder.create("Unit");
        recorder.set("Unit", empty, {}, 42, true, 1, "store");
        const occupancy = recorder.create("Occupancy");
        const next = recorder.set("Occupancy", occupancy, 42, {}, true, 1, "draft");
        recorder.has("Occupancy", next, 42, true);
        recorder.delete("Occupancy", next, 42, true, 0, "draft");
    });
    assert.deepEqual(rows, [
        ["CREATE", "Unit", 1, 0],
        ["SET", "Unit", 1, 2, 1, 2, "store"],
        ["CREATE", "Occupancy", 3, 0],
        ["KEY", 2, 42],
        ["SET", "Occupancy", 3, 4, 2, 3, "draft"],
        ["HAS", "Occupancy", 4, 2, true],
        ["DELETE", "Occupancy", 4, 5, 2, "draft"],
    ]);
    assert.equal(summary.phases.setup.Occupancy.removals, 1);
});

test("null is a primitive host key, distinct from an absent value", () => {
    const { rows } = capture((recorder) => {
        const empty = recorder.create("EffectHost");
        const refs = [{}];
        const next = recorder.set("EffectHost", empty, null, refs, true, 1, "draft");
        recorder.get("EffectHost", next, null, refs);
        recorder.get("EffectHost", empty, null, undefined);
    });
    assert.deepEqual(rows, [
        ["CREATE", "EffectHost", 1, 0],
        ["KEY", 1, null],
        ["SET", "EffectHost", 1, 2, 1, 2, "draft"],
        ["GET", "EffectHost", 2, 1, 2],
        ["GET", "EffectHost", 1, 1, 0],
    ]);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { Player } from "arkbattle-web";

function player(transitions = {}) {
    const clips = {
        idle: { name: "Idle", loop: true, speed: 1 },
        ready: { name: "Idle", loop: false, speed: 1 },
        via: { name: "Via", loop: false, speed: 2 },
        begin: { name: "Begin", loop: false, speed: 1 },
        body: { name: "Body", loop: true, speed: 1 },
        end: { name: "End", loop: false, speed: 1 },
        missing: { name: "Missing", loop: false, speed: 1 },
    };
    return new Player({
        binding: { clips, transitions },
        duration: (name) => ({ Idle: 1, Via: 1, Begin: 2, Body: 1, End: 1 })[name],
    });
}

const sequence = (endsAtSeconds, startedAtSeconds = 0) => ({
    key: "begin",
    timeline: { begin: "begin", body: "body", end: "end", startedAtSeconds, endsAtSeconds },
});

test("same-key replay invalidates old controls, including controls over a new ending", () => {
    const p = player();
    const first = p.play({ key: "ready" });
    p.advanceTo(0.25);
    const second = p.play({ key: "ready", hold: true });
    first.stop();
    first.finish("end");
    assert.equal(p.current, second);
    assert.deepEqual(p.sample(0.25), { name: "Idle", loop: false, localSeconds: 0 });
    assert.equal(p.sample(2).localSeconds, 1);
    second.finish("end");
    second.stop();
    assert.equal(p.current.key, "end");
    assert.notEqual(p.current, second);
});

test("via and next retain the playback through refusals and use independent speeds", () => {
    const p = player({ idle: { begin: null }, via: { ready: null, missing: "end" } });
    p.setFallback({ key: "idle" });
    const playback = p.play({
        key: "begin",
        factor: 0.5,
        transitions: { idle: { begin: "via" } },
        next: { key: "body", hold: true },
    });
    assert.equal(playback.key, "via");
    assert.equal(playback.target, "begin");
    for (const key of ["ready", "missing", "", "unbound"]) {
        assert.equal(p.play({ key }), undefined);
    }
    assert.equal(p.play({ key: "end", factor: 0 }), undefined);
    assert.equal(p.sample(0.25).localSeconds, 0.5);
    assert.deepEqual(p.sample(1.75), { name: "Body", loop: true, localSeconds: 0.25 });
    assert.equal(playback.key, "via");
    p.advanceTo(0.75);
    assert.equal(p.current, playback);
    assert.equal(playback.key, "begin");
    assert.equal(p.sample(0.75).localSeconds, 0.5);
    p.advanceTo(1.5);
    assert.equal(p.current, playback);
    assert.equal(playback.key, "body");
    assert.equal(p.sample(4).localSeconds, 0.5);
});

test("stop drops a pending transition and clears its source, finish retains the source", () => {
    const p = player({ idle: { body: "via" }, via: { idle: null }, ready: { idle: "via" } });
    p.setFallback({ key: "idle" });
    p.play({ key: "body" }).stop();
    assert.equal(p.current, undefined);
    p.settle();
    assert.equal(p.sample(1).name, "Idle");
    p.play({ key: "ready" }).finish("missing");
    assert.equal(p.current, undefined);
    p.settle();
    assert.equal(p.current.key, "via");
    assert.equal(p.current.target, "idle");
});

test("sample previews the latest fallback at the actual end without consuming playback", () => {
    const p = player({ end: { body: "via" } });
    p.setFallback({ key: "ready" });
    const single = p.play({ key: "end", factor: 0.25 });
    p.setFallback({ key: "body" });
    assert.equal(p.fallbackPlayback, undefined);
    assert.deepEqual(p.sample(1), { name: "Body", loop: true, localSeconds: 0.25 });
    assert.equal(p.sample(0.125).localSeconds, 0.5);
    assert.equal(p.current, single);
    p.advanceTo(0.5);
    assert.equal(p.current.key, "via");
    assert.equal(p.current, p.fallbackPlayback);
    assert.equal(p.sample(0.5).localSeconds, 0.5);
    p.advanceTo(1);
    assert.equal(p.sample(1).localSeconds, 0.25);
});

test("an event at natural completion sees the outgoing key before settle", () => {
    const p = player({ end: { begin: "via" }, idle: { begin: null } });
    p.setFallback({ key: "idle" });
    p.play({ key: "end" });
    assert.equal(p.sample(1).name, "Idle");
    p.advanceTo(1);
    assert.equal(p.current, undefined);
    const next = p.play({ key: "begin" });
    p.settle();
    assert.equal(next.key, "via");
    assert.equal(p.current, next);
});

test("fallbackPlayback only identifies the accepted target, even while transitioning", () => {
    const p = player({ idle: { body: "via" }, via: { ready: null, end: "begin" } });
    p.setFallback({ key: "idle" });
    assert.equal(p.fallbackPlayback.key, "idle");
    p.setFallback({ key: "body" });
    const transition = p.fallbackPlayback;
    assert.equal(transition.key, "via");
    p.advanceTo(0.25);
    p.setFallback({ key: "body" });
    assert.equal(p.fallbackPlayback, transition);
    assert.equal(p.sample(0.25).localSeconds, 0.5);
    for (const key of ["ready", "missing"]) {
        p.setFallback({ key });
        assert.equal(p.current, transition);
        assert.equal(p.fallbackPlayback, undefined);
    }
    p.setFallback({ key: "end" });
    assert.equal(p.fallbackPlayback.key, "begin");
    p.play({ key: "end" });
    p.setFallback({ key: "end" });
    assert.equal(p.fallbackPlayback, undefined);
    p.setFallback(undefined);
    assert.equal(p.current.key, "end");
    assert.equal(p.sample(2), undefined);
});

test("timeline respects null, bypasses via and seeks directly to the current interval", () => {
    const p = player({ idle: { begin: "via" } });
    p.advanceTo(9.5);
    p.setFallback({ key: "idle" });
    const blocked = { ...sequence(10), transitions: { idle: { begin: null } } };
    assert.equal(p.play(blocked), undefined);
    assert.equal(p.current.key, "idle");
    const playback = p.play(sequence(10));
    assert.equal(playback.key, "end");
    assert.equal(p.sample(9.5).localSeconds, 0.5);
    p.advanceTo(10);
    playback.finish("end");
    p.settle();
    assert.equal(p.current.key, "idle");
});

test("deadline updates redivide a short window from the same origin without replay", () => {
    const p = player();
    p.advanceTo(2);
    p.setFallback(sequence(3.5, 2));
    const playback = p.fallbackPlayback;
    assert.equal(p.sample(2.5).localSeconds, 1);
    assert.deepEqual(p.sample(3), { name: "End", loop: false, localSeconds: 0 });
    p.advanceTo(3.25);
    assert.equal(playback.key, "end");
    p.setFallback(sequence(10, 2));
    assert.equal(p.fallbackPlayback, playback);
    assert.equal(playback.key, "begin");
    assert.equal(p.sample(3.25).localSeconds, 1.25);
    assert.equal(p.sample(4).name, "Body");
    assert.equal(p.sample(10), undefined);
    playback.finish("end");
    assert.equal(p.current, undefined);
});

test("open timelines hold nonlooping parts and finish directly even across a blocked switch", () => {
    const p = player({ ready: { end: null, begin: null } });
    const plan = sequence(null);
    p.setFallback({ ...plan, timeline: { ...plan.timeline, body: "ready" } });
    p.advanceTo(5);
    const playback = p.fallbackPlayback;
    assert.deepEqual(p.sample(5), { name: "Idle", loop: false, localSeconds: 1 });
    p.setFallback({ ...plan, timeline: { ...plan.timeline, body: "ready", startedAtSeconds: 5 } });
    assert.equal(p.fallbackPlayback, undefined);
    assert.equal(p.current, playback);
    playback.finish("end");
    p.setFallback(undefined);
    playback.stop();
    assert.equal(p.current.key, "end");
    assert.equal(p.sample(6), undefined);
});

test("a missing body holds the opening at its final frame until the closing interval", () => {
    const p = player();
    p.play({
        key: "idle",
        timeline: { begin: "idle", end: "end", startedAtSeconds: 0, endsAtSeconds: 6 },
    });
    assert.equal(p.sample(0.5).localSeconds, 0.5);
    assert.deepEqual(p.sample(4.5), { name: "Idle", loop: true, localSeconds: 1 });
    assert.equal(p.sample(5).name, "End");
});

test("a temporary clip returns to the updated timeline at its absolute phase", () => {
    const p = player();
    p.setFallback(sequence(6));
    const original = p.fallbackPlayback;
    p.advanceTo(4);
    const temporary = p.play({ key: "ready" });
    p.setFallback(sequence(10));
    original.stop();
    assert.equal(p.current, temporary);
    assert.equal(p.fallbackPlayback, undefined);
    assert.deepEqual(p.sample(5.25), { name: "Body", loop: true, localSeconds: 0.25 });
    p.advanceTo(5.25);
    assert.equal(p.current, p.fallbackPlayback);
    assert.notEqual(p.current, original);
    assert.equal(p.sample(5.25).localSeconds, 0.25);
    p.setFallback(sequence(5));
    assert.equal(p.current, undefined);
    p.settle();
    assert.equal(p.sample(5.25), undefined);
});

test("pause freezes ordinary progress while deadlines stay on world time", () => {
    const p = player();
    p.play({ key: "end" });
    p.advanceTo(0.25);
    p.pause();
    p.advanceTo(4);
    p.pause();
    assert.equal(p.sample(5).localSeconds, 0.25);
    p.resume();
    p.resume();
    assert.equal(p.sample(4.25).localSeconds, 0.5);
    assert.equal(p.sample(4.75), undefined);
    p.play(sequence(10, 4));
    p.pause();
    p.advanceTo(9.5);
    assert.equal(p.current.key, "begin");
    p.resume();
    assert.equal(p.current.key, "end");
    assert.equal(p.sample(9.5).localSeconds, 0.5);
});

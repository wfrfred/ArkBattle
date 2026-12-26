import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { Session } from "node:inspector/promises";
import { performance, PerformanceObserver } from "node:perf_hooks";
import { setImmediate } from "node:timers/promises";
import { step } from "../../dist/core/battle/index.js";

function integer(value, name, minimum) {
    if (!Number.isSafeInteger(value) || value < minimum) {
        throw new RangeError(`${name} must be an integer >= ${minimum}`);
    }
    return value;
}

function mean(values) {
    return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function percentile(ordered, fraction) {
    return ordered[Math.ceil(ordered.length * fraction) - 1];
}

// An intentionally partial, observable trace, not a hash of arbitrary Core
// objects. Ordered IDs/positions, combat resources, timers, relations, effect
// identities and emitted events can be compared without serializing Refs,
// callbacks or the internal representation of persistent collections.
function observeUnit(unit) {
    return [
        unit.ref.id,
        unit.definition.id,
        unit.lifecycle,
        unit.position,
        unit.vitality?.health ?? null,
        unit.elemental?.ep ?? null,
        unit.skill?.sp?.value ?? null,
        unit.skill?.activation?.startedAtTick ?? null,
        unit.skill?.activation?.duration ?? null,
        unit.blockable?.relation?.blocker.id ?? null,
        unit.blocker?.relations.map(({ blocked }) => blocked.id) ?? null,
        unit.action === undefined
            ? null
            : [...unit.action.actions.values()].map((action) => [
                  action.definition.id,
                  action.cooldown,
                  action.execution?.id ?? null,
                  action.execution?.startedAtTick ?? null,
                  action.execution?.lifecycle ?? null,
              ]),
    ];
}

function observeEvent(event) {
    const content = event.type === "CONTENT";
    const payload = content ? event.payload : event;
    const fields = [];
    for (const [key, value] of Object.entries(payload)) {
        if (!content && (key === "type" || key === "tick")) continue;
        if (value === null || ["string", "boolean", "number"].includes(typeof value)) {
            fields.push([key, value]);
        } else if (key === "unit" || key === "source" || key === "target") {
            if (typeof value?.id === "number") fields.push([key, value.id]);
        } else if (key === "execution" || key === "activation" || key === "barrier") {
            // The instance may already be gone. Only the host ID is stable across runs.
            if (typeof value?.host?.id === "number") fields.push([key, value.host.id]);
        } else if (key === "position" || key === "from" || key === "to") {
            if (Array.isArray(value) && value.length === 2 && value.every(Number.isFinite)) {
                fields.push([key, value]);
            }
        }
    }
    fields.sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
    return [event.type, event.tick, content ? event.key.id : null, fields];
}

export function observeCommand(state, command) {
    switch (command.type) {
        case "DEPLOY_UNIT": {
            const { deployment } = command.ref.get(state);
            return [
                command.type,
                deployment.id,
                deployment.get(state).deck.order.indexOf(command.ref),
                command.tilePosition,
                command.direction,
            ];
        }
        case "SKILL":
            return [command.type, command.ref.id, command.operation];
        case "RETREAT_UNIT":
            return [command.type, command.ref.id];
        default:
            throw new Error(`Unsupported benchmark command ${command.type}`);
    }
}

export function observation(state) {
    const { execution, statistics, lifePoints, battlefield, schedule } = state;
    return JSON.stringify([
        state.tick,
        [
            execution.rngState,
            execution.nextUnitId,
            execution.nextEffectId,
            execution.nextProjectileId,
        ],
        [statistics.total, statistics.finished, statistics.killed, statistics.pending.size],
        [lifePoints.balance, lifePoints.temporary],
        [...state.deployments.values()].map(({ ref, dp }) => [ref.id, dp.balance]),
        [schedule.waveIndex, schedule.main.type],
        [...battlefield.units.values()].map(observeUnit),
        [...state.effects.values()].map((effect) => [
            effect.id,
            effect.definition.id,
            effect.ref.host?.id ?? null,
            effect.source?.id ?? null,
            effect.lifecycle,
            effect.enabled,
            effect.expiration,
            effect.stackCount ?? null,
        ]),
        [...battlefield.projectiles.values()].map((projectile) => [
            projectile.id,
            projectile.definition.id,
            projectile.lifecycle,
            projectile.position,
        ]),
        state.lifetime.nodes.size,
        state.events.map(observeEvent),
    ]);
}

function digest(state) {
    return createHash("sha256").update(observation(state)).digest("hex");
}

function counts(state) {
    let allies = 0;
    let enemies = 0;
    let operators = 0;
    for (const unit of state.battlefield.units.values()) {
        if (unit.side?.value === "ALLY") allies++;
        if (unit.side?.value === "ENEMY") enemies++;
        const profession = unit.definition.profession?.base;
        if (profession !== undefined && profession !== "TOKEN" && profession !== "TRAP") operators++;
    }
    return {
        units: state.battlefield.units.size,
        allies,
        enemies,
        operators,
        effects: state.effects.size,
        projectiles: state.battlefield.projectiles.size,
        lifetimeNodes: state.lifetime.nodes.size,
    };
}

function replay(scenario, ticks) {
    let { state, commands } = scenario.create();
    const initial = counts(state);
    const peak = { ...initial };
    const start = state.execution;
    const events = Object.create(null);
    let commandCount = 0;
    let damageAmount = 0;
    let healAmount = 0;
    const trace = createHash("sha256");
    trace.update(observation(state));
    for (let i = 0; i < ticks; i++) {
        const nextCommands = commands(state);
        commandCount += nextCommands.length;
        trace.update("\n");
        trace.update(JSON.stringify(nextCommands.map((command) => observeCommand(state, command))));
        state = step(state, nextCommands);
        const current = counts(state);
        for (const key of Object.keys(peak)) peak[key] = Math.max(peak[key], current[key]);
        for (const event of state.events) {
            const type = event.type === "CONTENT" ? `CONTENT:${event.key.id}` : event.type;
            events[type] = (events[type] ?? 0) + 1;
            if (event.type === "DAMAGE") damageAmount += event.amount;
            if (event.type === "HEAL") healAmount += event.amount;
        }
        trace.update("\n");
        trace.update(observation(state));
    }
    return {
        initial,
        peak,
        final: counts(state),
        commandCount,
        events,
        damageAmount,
        healAmount,
        newUnits: state.execution.nextUnitId - start.nextUnitId,
        newEffects: state.execution.nextEffectId - start.nextEffectId,
        newProjectiles: state.execution.nextProjectileId - start.nextProjectileId,
        traceDigest: trace.digest("hex"),
        finalDigest: digest(state),
    };
}

function warm(scenario, ticks, runs) {
    for (let run = 0; run < runs; run++) {
        let { state, commands } = scenario.create();
        for (let i = 0; i < ticks; i++) state = step(state, commands(state));
    }
}

// Dedicated profiling replay: setup, warmup and verification do not appear in
// the profile. The loop retains snapshots in exactly the timed run's manner.
export async function profileScenario(
    scenario,
    path,
    { ticks = scenario.defaultTicks, history = 0, warmup = 1 } = {},
) {
    integer(ticks, "ticks", 1);
    integer(history, "history", 0);
    integer(warmup, "warmup", 0);
    warm(scenario, ticks, warmup);
    let { state, commands } = scenario.create();
    const ring = new Array(Math.min(history, ticks + 1));
    if (ring.length > 0) ring[0] = state;
    const session = new Session();
    session.connect();
    try {
        await session.post("Profiler.enable");
        global.gc?.();
        await session.post("Profiler.start");
        for (let i = 0; i < ticks; i++) {
            state = step(state, commands(state));
            if (ring.length > 0) ring[(i + 1) % ring.length] = state;
        }
        const { profile } = await session.post("Profiler.stop");
        await writeFile(path, JSON.stringify(profile));
        return {
            id: scenario.id,
            path,
            ticks,
            history,
            warmup,
            finalTick: state.tick,
            retainedOldestTick: ring.length > 0 ? ring[(ticks + 1) % ring.length].tick : null,
        };
    } finally {
        session.disconnect();
    }
}

async function sample(scenario, ticks, historySize) {
    let { state, commands } = scenario.create();
    const history = new Array(Math.min(historySize, ticks + 1));
    if (history.length > 0) history[0] = state;
    const times = new Float64Array(ticks);
    const gcEntries = [];
    const observer = new PerformanceObserver((list) => {
        gcEntries.push(...list.getEntries());
    });
    observer.observe({ entryTypes: ["gc"] });
    try {
        // Exclude setup and forced collections from measured ticks. The ring
        // itself, not an accidental list of previous states, retains history.
        global.gc();
        const initialHeapBytes = process.memoryUsage().heapUsed;
        const loopStart = performance.now();
        for (let i = 0; i < ticks; i++) {
            const nextCommands = commands(state);
            const start = performance.now();
            state = step(state, nextCommands);
            times[i] = performance.now() - start;
            if (history.length > 0) history[(i + 1) % history.length] = state;
        }
        const loopEnd = performance.now();
        global.gc();
        const finalHeapBytes = process.memoryUsage().heapUsed;
        // Keep historical references live across the post-run GC.
        const retainedOldestTick =
            history.length === 0 ? null : history[(ticks + 1) % history.length].tick;
        // GC observer callbacks are delivered asynchronously, after the loop.
        await setImmediate();
        await setImmediate();
        const naturalGc = gcEntries.filter(
            (entry) => entry.startTime >= loopStart && entry.startTime < loopEnd,
        );
        const totalMs = times.reduce((sum, value) => sum + value, 0);
        return {
            times,
            totalMs,
            ticksPerSecond: (ticks * 1000) / totalMs,
            initialHeapBytes,
            finalHeapBytes,
            retainedHeapDeltaBytes: finalHeapBytes - initialHeapBytes,
            retainedSnapshots: history.length,
            retainedOldestTick,
            gcCount: naturalGc.length,
            gcMs: naturalGc.reduce((sum, entry) => sum + entry.duration, 0),
            finalDigest: digest(state),
        };
    } finally {
        observer.disconnect();
    }
}

export async function measureScenario(
    scenario,
    { ticks = scenario.defaultTicks, repeats = 3, history = 0, warmup = 1 } = {},
) {
    integer(ticks, "ticks", 1);
    integer(repeats, "repeats", 1);
    integer(history, "history", 0);
    integer(warmup, "warmup", 0);
    if (typeof global.gc !== "function") {
        throw new Error("Run Node with --expose-gc to measure retained heap consistently.");
    }
    warm(scenario, ticks, warmup);
    const times = [];
    const runs = [];
    for (let run = 0; run < repeats; run++) {
        const { times: sampleTimes, ...summary } = await sample(scenario, ticks, history);
        for (const value of sampleTimes) times.push(value);
        runs.push(summary);
    }
    // Verification scans, event counts and hashes do not change the timed
    // workload. Check each timed run's final observation against this replay.
    const verification = replay(scenario, ticks);
    if (runs.some((run) => run.finalDigest !== verification.finalDigest)) {
        throw new Error(
            `Scenario ${scenario.id} produced different final observations across runs`,
        );
    }
    times.sort((a, b) => a - b);
    const meanMs = mean(times);
    return {
        id: scenario.id,
        description: scenario.description,
        ticks,
        repeats,
        history,
        warmup,
        timing: {
            meanMs,
            p50Ms: percentile(times, 0.5),
            p95Ms: percentile(times, 0.95),
            p99Ms: percentile(times, 0.99),
            ticksPerSecond: 1000 / meanMs,
        },
        memory: {
            medianRetainedHeapDeltaBytes: percentile(
                runs.map((run) => run.retainedHeapDeltaBytes).sort((a, b) => a - b),
                0.5,
            ),
        },
        gc: {
            meanCount: mean(runs.map((run) => run.gcCount)),
            meanMs: mean(runs.map((run) => run.gcMs)),
        },
        runs,
        verification,
    };
}

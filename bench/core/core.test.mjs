import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../dist/core/battle/index.js";
import {
    hasAction,
    period,
    resolveAttackPeriod,
    resolveBaseInterval,
} from "../../dist/core/unit/capability/action/index.js";
import { Hooks } from "../../dist/core/hook.js";
import * as units from "../../dist/core/unit/index.js";
import * as blocking from "../../dist/core/battle/blocking/index.js";
import { blocker, blockable } from "../../dist/core/unit/capability/blocking/index.js";
import { battle, get } from "../../test/helpers/battle.js";
import { measureScenario } from "./measure.mjs";
import { battleScenarios } from "./scenarios/battle.mjs";
import { pressureScenarios } from "./scenarios/pressure.mjs";

test("benchmark history retains the requested versions without changing simulation observations", async () => {
    const scenario = pressureScenarios.find(({ id }) => id === "move-30");
    const options = { ticks: 12, repeats: 2, warmup: 0 };
    const latest = await measureScenario(scenario, options);
    const history = await measureScenario(scenario, { ...options, history: 10 });
    assert.equal(latest.verification.traceDigest, history.verification.traceDigest);
    assert.equal(latest.runs[0].retainedSnapshots, 0);
    assert.equal(history.runs[0].retainedSnapshots, 10);
    assert.equal(history.runs[0].retainedOldestTick, 3);
    assert.equal(history.verification.peak.units, 30);
});

test("extreme combat uses actual attack speed limits and creates real damage traffic", () => {
    for (const scenario of battleScenarios) {
        let { state, commands } = scenario.create();
        const count = Number(scenario.id.split("-")[1]);
        assert.equal(state.battlefield.units.size, count);
        if (!scenario.id.startsWith("extreme-")) continue;
        for (const unit of state.battlefield.units.values()) {
            if (hasAction(unit)) {
                assert.equal(resolveAttackPeriod(unit), period(resolveBaseInterval(unit), 600));
            }
        }
        const initial = state;
        let damage = 0;
        for (let i = 0; i < 300; i++) {
            state = step(state, commands(state));
            damage += state.events.filter(
                (event) => event.type === "DAMAGE" && event.amount > 0,
            ).length;
        }
        assert.ok(damage > 0, `${scenario.id} must produce positive damage`);
        assert.equal(initial.tick, 0);
        assert.equal(initial.battlefield.units.size, count);
    }
});

test("full effective blocking capacity avoids scanning waiting candidates", () => {
    let waitingChecks = 0;
    const guard = {
        id: "guard", hooks: Hooks.empty(),
        blocker: { calculateOffset: blocking.calculateOffset, capacity: 1, rule: blocker.ground, restrictions: [] },
    };
    const enemy = {
        id: "enemy", hooks: Hooks.empty(), layer: { type: "GROUND" },
        blockable: { volume: 1, restrictions: [] },
    };
    const waiting = {
        ...enemy, blockable: { volume: 1, restrictions: [{
            id: "observe-search", group: null, value: { allows() { waitingChecks++; return true; } },
        }] },
    };
    let state = battle([guard, enemy, waiting].map((definition, index) => ({
        definition, hooks: Hooks.empty(), initial: {}, position: [2 + index * 0.1, 1],
    })));
    const owner = units.ref(get(state, 0));
    const held = units.ref(get(state, 1));
    state = units.update(state, owner, blocker.setCapacityContribution({
        id: "capacity", group: null, value: [{ type: "ADD", value: 1 }],
    }));
    state = units.update(state, held, blockable.setVolumeContribution({
        id: "volume", group: null, value: 1,
    }));
    state = blocking.acquire(state, owner, held);
    assert.equal(blocking.usedCapacity(state, owner), 2);
    blocking.advance(state);
    assert.equal(waitingChecks, 0);
    blocking.advance(blocking.release(state, blocking.relations(state, held)));
    assert.ok(waitingChecks > 0);
});

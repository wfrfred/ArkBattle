import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../dist/core/battle/index.js";
import {
    hasAction,
    period,
    resolveAttackPeriod,
    resolveBaseInterval,
} from "../../dist/core/unit/capability/action/index.js";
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

// Contract: [Sankta Wing](../../../../../../docs/content/enemies/act42side/sankta-wing.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { step } from "../../../../dist/core/battle/index.js";
import { applyAdjustment } from "../../../../dist/core/battle/resource/hp/adjustment/index.js";
import { install } from "../../../../dist/core/effect/index.js";
import { isFeared, resistance } from "../../../../dist/core/effects/abnormal/index.js";
import { resolve as resolveAttribute } from "../../../../dist/core/unit/attribute.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, near } from "../../../helpers/scenario.js";
import { spawn } from "../../../helpers/unit.js";

test("Sankta Wing fears itself once at exactly half HP and resistance shortens only fear", () => {
    const { definition } = createEnemyResolver(enemyDatabase)({
        id: "enemy_10083_hlbird", level: 0, overwrittenData: null,
    });
    const plan = { startPosition: [0, 1], destination: { type: "MOVE", position: [6, 1] }, checkpoints: [] };
    const wing = spawn(battle(), definition, plan.startPosition, {
        locomotion: { mode: "FLY" },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    });
    function speed(state) {
        const unit = wing.ref.get(state);
        return resolveAttribute(definition.locomotion.speed, unit.locomotion.speed, state, unit);
    }
    function adjust(state, delta) {
        return applyAdjustment(state, { source: null, target: wing.ref, killer: null, delta }).state;
    }

    const baseSpeed = speed(wing.state);
    const half = wing.ref.get(wing.state).vitality.health.hp / 2;
    const resistant = install(wing.state, wing.ref, resistance(0.5), effectInitial).state;
    const above = step(adjust(resistant, 1 - half), []);
    assert.equal(isFeared(above, wing.ref), false);
    near(speed(above), baseSpeed);

    const triggered = step(adjust(above, -1), []);
    assert.equal(isFeared(triggered, wing.ref), true);
    near(speed(triggered), baseSpeed * 1.5);
    const healed = advanceTo(adjust(triggered, 1), above.tick + 74);
    assert.equal(isFeared(healed, wing.ref), true);
    const recovered = step(healed, []);
    assert.equal(isFeared(recovered, wing.ref), false);
    near(speed(recovered), baseSpeed * 1.5);

    const boosted = advanceTo(recovered, above.tick + 149);
    near(speed(boosted), baseSpeed * 1.5);
    const expired = step(boosted, []);
    near(speed(expired), baseSpeed);
    const below = step(adjust(expired, -2), []);
    assert.equal(isFeared(below, wing.ref), false);
    near(speed(below), baseSpeed);
});

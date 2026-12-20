// Contract: [Dublinn Shadow Caster](../../../../../../docs/content/enemies/main-09/dublinn-shadow-caster.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install, remove } from "../../../../dist/core/effect/index.js";
import { silence } from "../../../../dist/core/effects/abnormal/index.js";
import { resolveResistance } from "../../../../dist/core/unit/capability/vitality/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("silence suppresses only the Dublinn Shadow Caster's refraction bonus during a shot", () => {
    const ally = target(battle(), [3, 1], { side: { value: "ALLY" } });
    const caster = spawnEnemy(ally.state, "enemy_1168_dumage", "WALK");
    const resistance = state => resolveResistance(state, caster.ref.get(state));
    assert.equal(resistance(caster.state), 90);
    const silenced = install(advanceTo(caster.state, 10), caster.ref, silence, effectInitial);
    assert.equal(resistance(silenced.state), 20);
    const hit = advanceTo(silenced.state, 30);
    assert.equal(ally.ref.get(hit).vitality.health.hp, 9700);
    assert.equal(resistance(remove(hit, silenced.value, "PURIFIED")), 90);
});

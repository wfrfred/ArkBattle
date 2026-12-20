// Contract: [复核洋流使者](../../../../../../docs/content/enemies/act34side/current-envoy.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateOffset } from "../../../../dist/core/battle/blocking/index.js";
import { install, removeMatching } from "../../../../dist/core/effect/index.js";
import { palsying } from "../../../../dist/core/effects/abnormal/index.js";
import { untargetable } from "../../../../dist/core/effects/visibility.js";
import { blocker } from "../../../../dist/core/unit/capability/blocking/index.js";
import { resolveAttack } from "../../../../dist/core/unit/capability/offense/index.js";
import { resolveMaxHp } from "../../../../dist/core/unit/capability/vitality/index.js";
import { all, remove, setPosition, update } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { effectInitial } from "../../../helpers/effect.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

function encounter() {
    const breeder = spawnEnemy(battle([], { rngState: 7 }), "enemy_1437_dsfull", "WALK", {
        destination: null,
    });
    const death = { reason: "DEATH", killer: null };
    const hatched = remove(breeder.state, breeder.ref, death);
    const [depositor] = all(hatched);
    const left = remove(hatched, depositor.ref, death);
    const [shell] = all(left);
    assert.equal(shell.definition.id, "trap_156_dsshell");
    const envoy = spawnEnemy(left, "enemy_1438_dspred", "WALK", { destination: null });
    return { envoy, shell: shell.ref };
}

test("the envoy strikes a blocker in its first mode without executing ordinary allies", () => {
    const guard = target(battle(), [1, 1], {
        side: { value: "ALLY" },
        blocker: { capacity: 1, rule: blocker.ground, calculateOffset, restrictions: [] },
    });
    const envoy = spawnEnemy(guard.state, "enemy_1438_dspred", "WALK", { destination: null });
    const after = advanceTo(envoy.state, 85);
    assert.equal(guard.ref.get(after).vitality.health.hp, 8950);
    assert.equal(resolveAttack(after, envoy.ref.get(after)), 1050);
});

test("the envoy clears palsying and executes an untargetable shell before gaining both bonuses", () => {
    const { envoy, shell } = encounter();
    const hidden = install(envoy.state, shell, untargetable, effectInitial).state;
    const casting = advanceTo(install(hidden, envoy.ref, palsying, effectInitial).state, 78);
    assert.ok(shell.get(casting));
    const after = advanceTo(casting, 79);
    assert.equal(shell.get(after), undefined);
    const unit = envoy.ref.get(after);
    assert.equal(resolveAttack(after, unit), 1470);
    assert.equal(resolveMaxHp(unit.definition.vitality, unit.vitality), 22440);
});

test("a shell losing its marker during the cast survives and prevents the switch", () => {
    const { envoy, shell } = encounter();
    const locked = advanceTo(envoy.state, 20);
    const stripped = removeMatching(
        locked,
        shell,
        (e) => e.definition.id === "trap_156_dsshell_passive",
        "DISPEL",
    );
    const after = advanceTo(stripped, 79);
    assert.equal(shell.get(after).vitality.health.hp, 3000);
    assert.equal(resolveAttack(after, envoy.ref.get(after)), 1050);
});

test("the envoy cannot acquire a shell a tile away", () => {
    const { envoy, shell } = encounter();
    const far = update(envoy.state, envoy.ref, setPosition([2, 1]));
    const after = advanceTo(far, 85);
    assert.ok(shell.get(after));
    assert.equal(resolveAttack(after, envoy.ref.get(after)), 1050);
});

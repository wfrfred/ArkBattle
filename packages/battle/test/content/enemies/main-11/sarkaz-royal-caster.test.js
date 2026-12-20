// Contract: [Sarkaz Royal Caster](../../../../../../docs/content/enemies/main-11/sarkaz-royal-caster.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { install } from "../../../../dist/core/effect/index.js";
import { effectInitial } from "../../../helpers/effect.js";
import { isSilenced, silence } from "../../../../dist/core/effects/abnormal/index.js";
import { allyBursts } from "../../../../dist/core/effects/elemental/index.js";
import { elemental } from "../../../helpers/attribute.js";
import { remove } from "../../../../dist/core/unit/index.js";
import { battle } from "../../../helpers/battle.js";
import { spawnEnemy } from "../../../helpers/enemy.js";
import { advanceTo, target } from "../../../helpers/scenario.js";

test("Death Eye holds one target, resists silence while casting and ends in a Necrosis cross", () => {
    const enemy = spawnEnemy(battle(), "enemy_1275_dwlock_2", "WALK", { destination: null });
    const ally = { side: { value: "ALLY" }, elemental: elemental(allyBursts) };
    const main = target(enemy.state, [2, 1], ally);
    const locked = advanceTo(main.state, 320);
    const other = target(locked, [2, 2], ally);
    const casting = install(other.state, enemy.ref, silence, effectInitial).state;
    assert.equal(isSilenced(casting, enemy.ref), false);
    const finish = advanceTo(casting, 579);
    assert.equal(
        main.ref.get(locked).vitality.health.hp - main.ref.get(finish).vitality.health.hp,
        1600,
    );
    assert.equal(other.ref.get(finish).vitality.health.hp, 10000);
    assert.equal(
        finish.events.filter(
            (event) => event.type === "ELEMENTAL_INJURY" && event.elementType === "NECROSIS",
        ).length,
        2,
    );
    const recovered = advanceTo(finish, 594);
    assert.equal(
        isSilenced(install(recovered, enemy.ref, silence, effectInitial).state, enemy.ref),
        true,
    );
    const lost = remove(casting, main.ref, { reason: "RETREAT" });
    const stopped = advanceTo(lost, 325);
    assert.equal(enemy.ref.get(stopped).action.actions.get("death-eye").execution, null);
    assert.equal(other.ref.get(stopped).vitality.health.hp, 10000);
});

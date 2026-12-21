import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const bindings = name => JSON.parse(readFileSync(new URL(`../../../assets/fx-bindings/${name}.json`, import.meta.url)));
const operators = bindings("operators");

test("a shared skill keeps the buff prefab selected by each operator", () => {
    const defense = unit => unit.skills["skcom_def_up[3]"].effects
        .flatMap(effect => effect.buffs ?? [])
        .map(buff => buff.prefab);
    assert.deepEqual(defense(operators.char_311_mudrok), ["mudrok_skill_01_buff"]);
    assert.deepEqual(defense(operators.char_325_bison), ["common_ignite_defense"]);
});

test("Blue Poison S2 binds the impact to the projectile and its hit point", () => {
    const { effects } = operators.char_129_bluep.modes.S2.attack;
    const shot = effects.find(effect => effect.projectileKey);
    const { onHit } = bindings("projectiles")[shot.projectileKey];
    assert.equal(shot.mount, "MUZZLE");
    assert.deepEqual(effects.flatMap(effect => effect.hit ?? []), []);
    assert.deepEqual(onHit, ["common_hit_01"]);
    assert.equal(bindings("mounts")[onHit[0]].spawn, "HIT_POINT");
});

test("only the branch targeting Reverberation has a cast effect", () => {
    const { actions } = bindings("enemies").enemy_9022_acdumm.modes.Default;
    const [special, normal] = actions["normal-attack"].children;
    const cast = branch => branch.effects.flatMap(effect => effect.cast ?? []);
    assert.equal(special.trigger.enemyKey, "enemy_9023_acdums");
    assert.equal(cast(special)[0].startEvent, "ON_CAST_START");
    assert.deepEqual(cast(normal), []);
});

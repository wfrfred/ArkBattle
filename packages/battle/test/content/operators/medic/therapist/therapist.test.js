// Contract: [Therapist](../../../../../../../docs/content/operators/medic/therapist/README.md).
import { test } from "node:test";
import { advanceTo, near } from "../../../../helpers/scenario.js";
import { setPosition, update } from "../../../../../dist/core/unit/index.js";
import { setDirection } from "../../../../../dist/core/unit/capability/occupancy/index.js";
import { resolveTaunt } from "../../../../../dist/core/unit/capability/targetable/capability.js";
import { resolveResistance, stun } from "../../../../../dist/core/effects/abnormal/index.js";
import { ally, hp, medic, nextHeal, x, y } from "./scenario.js";

test("Ground tracking heals use the rotated 2-3 footprint at impact, including its center tip", () => {
    const host = medic(1);
    const air = ally(host.state, [1, 3], 8000, "AIR");
    const ground = ally(air.state, [1, 4], 6000);
    let state = update(ground.state, host.ref, setDirection("UP"));
    state = nextHeal(state);
    near(hp(state, ground.ref), 4000 + host.attack);
    near(hp(state, air.ref), 2000);
});

test("WAH-X keeps falloff on a moving recipient and protects the medic with resistance and lower taunt", () => {
    const host = medic(1, x);
    const ground = ally(host.state, [3, 2], 6000);
    let state = advanceTo(ground.state, 14);
    state = update(state, ground.ref, setPosition([3, 3]));
    state = nextHeal(state);
    near(hp(state, ground.ref), 4000 + host.attack * 0.8);
    near(resolveTaunt(state, host.ref.get(state)), -1);
    near(resolveResistance(state, host.ref, stun).ordinary, 0.5);
});

test("WAH-Y restores full healing beyond the near area", () => {
    const host = medic(1, y);
    const ground = ally(host.state, [4, 2], 6000);
    near(hp(nextHeal(ground.state), ground.ref), 4000 + host.attack);
});

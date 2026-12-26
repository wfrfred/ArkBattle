// Contract: [Specter the Unchained](../../../../../../../docs/content/operators/specialist/dollkeeper/specter-the-unchained.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, emptyDeployment, player } from "../../../../helpers/battle.js";
import { attribute, vitality } from "../../../../helpers/attribute.js";
import { effectInitial } from "../../../../helpers/effect.js";
import { advanceTo, chargeAndRequest, near, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { encourageAttack, spRecover } from "../../../../../dist/core/effects/attribute.js";
import { isUndead } from "../../../../../dist/core/effects/protection/index.js";
import { resolve as resolveAttribute } from "../../../../../dist/core/unit/attribute.js";
import { setHook, setPosition, update } from "../../../../../dist/core/unit/index.js";
import { resolveAttackPeriod } from "../../../../../dist/core/unit/capability/action/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { cancel, resolveRecoverySpeed } from "../../../../../dist/core/unit/capability/skill/index.js";
import { hpRatio, lossCommitted, resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { resolve as resolveSkadi } from "../../../../../dist/content/operators/guard/dreadnought/skadi/parameters.js";
import * as skadi from "../../../../../dist/content/operators/guard/dreadnought/skadi/unit.js";
import { phase } from "../../../../../dist/content/operators/specialist/dollkeeper/trait.js";
import { createRosterEffects } from "../../../../../dist/content/operators/specialist/dollkeeper/specter-the-unchained/talent.js";
import { deploySpecter, specterParameters, hit, hp } from "./scenario.js";

test("X3 doll slows on contact, restarts the 27-tick delay on reentry, ignores air and gives SP only on return", () => {
    let { state, host, p } = deploySpecter(1, { id: "uniequip_002_ghost2", level: 3 });
    const maxHp = 100000;
    const ground = target(state, [1, 1], {
        vitality: vitality(maxHp),
        locomotion: {
            speed: attribute(1), halfBodyWidth: 0.1,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
    }, { locomotion: { mode: "WALK" } });
    const air = target(ground.state, [3, 1], { layer: { type: "AIR" } });
    const speed = state => {
        const unit = ground.ref.get(state);
        return resolveAttribute(unit.definition.locomotion.speed, unit.locomotion.speed, state, unit);
    };
    state = advanceTo(hit(air.state, host, 100000).state, 60);
    near(speed(state), 1);
    state = advanceTo(state, 61);
    near(speed(state), 0.4);
    assert.equal(host.get(state).skill.sp.value, 0);
    const pulse = p.attributes.attack * 1.15 * 0.8;
    assert.equal(hp(advanceTo(state, 87), ground.ref), maxHp);
    state = advanceTo(state, 118);
    near(hp(state, ground.ref), maxHp - 2 * pulse);
    state = advanceTo(update(state, ground.ref, setPosition([5, 1])), 119);
    near(speed(state), 1);
    state = advanceTo(update(state, ground.ref, setPosition([1, 1])), 146);
    near(hp(state, ground.ref), maxHp - 2 * pulse);
    state = effects.install(state, host, encourageAttack({ ratio: 0.5, sampledAmount: 100 }), {
        source: null, scopes: [], enabled: true, expiration: { type: "INFINITE" }, durable: false, resistable: false,
    }).state;
    state = advanceTo(state, 147);
    near(hp(state, ground.ref), maxHp - 3 * pulse - 80);
    state = advanceTo(state, 720);
    near(speed(state), 1);
    assert.equal(hp(state, air.ref), 10000);
    assert.equal(host.get(state).skill.sp.value, 0);
    state = advanceTo(state, 721);
    assert.equal(phase(state, host), "BODY");
    assert.equal(host.get(state).skill.sp.value, 15);
});

test("Y3 applies off field to a late Abyssal card, competes with standard recovery and unregisters cleanly", () => {
    const p = specterParameters(1, { id: "uniequip_003_ghost2", level: 3 });
    const ally = resolveSkadi({ elite: 2, level: 90, potential: 1, trust: 100, skillIndex: 0, skillLevel: 10, module: null }, tables);
    const initial = battle([], {
        rosterEffects: createRosterEffects(p),
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
    });
    const [roster] = effects.forHost(initial, player(initial));
    const parent = roster.ref;
    const later = cards.initialize(initial, player(initial), { definition: skadi.createCard(ally), unitDefinition: skadi.create(ally) });
    const card = later.value.ref;
    const added = cards.add(later.state, later.value);
    const max = (_, unit) => resolveMaxHp(unit.definition.vitality, unit.vitality);
    near(cards.queryUnit(added, card, max), ally.attributes.maxHp * 1.33);
    const { state, value: host } = deployUnit(added, { card, tilePosition: [2, 1], direction: "RIGHT", quote: null });
    const speed = state => resolveRecoverySpeed(state, host.get(state));
    near(hp(state, host), ally.attributes.maxHp * 1.33);
    near(speed(state), 1.5);
    const stronger = effects.install(state, host, spRecover(0.7), {
        source: null, scopes: [], enabled: true, expiration: { type: "INFINITE" }, durable: false, resistable: false,
    });
    near(speed(stronger.state), 1.7);
    const resumed = effects.remove(stronger.state, stronger.value);
    near(speed(resumed), 1.5);
    const disabled = effects.setEnabled(resumed, parent, false);
    near(speed(disabled), 1);
    near(hp(disabled, host), ally.attributes.maxHp);
    const reset = effects.install(resumed, host, {
        id: "test/restart-roster", group: null,
        initialize: () => ({}),
        onEnd: state => effects.setEnabled(effects.setEnabled(state, parent, false), parent, true),
    }, effectInitial);
    const restarted = effects.remove(reset.state, reset.value);
    near(speed(restarted), 1.5);
    const removed = effects.remove(restarted, parent);
    near(speed(removed), 1);
    near(hp(removed, host), ally.attributes.maxHp);
    near(cards.queryUnit(removed, card, max), ally.attributes.maxHp);
});

const operator = { side: { value: "ALLY" }, profession: { base: "GUARD", sub: "CENTURION", extra: [] } };

test("S1 samples the lowest ally ratio and both signed deltas before applying the caster adjustment first", () => {
    let { state, host } = deploySpecter(0);
    const ally = target(state, [1, 1], { ...operator, vitality: vitality(1000), layer: { type: "AIR" } });
    const other = target(ally.state, [3, 1], { ...operator, vitality: vitality(100) });
    state = hit(other.state, other.ref, 75).state;
    state = hit(state, ally.ref, 900).state;
    state = hit(state, host, hp(state, host) * 0.4).state;
    state = update(state, host, setHook(lossCommitted, {
        id: "test/exchange-order", priority: 0,
        invoke(state, { request }) {
            assert.equal(request.source, ally.ref);
            near(hp(state, ally.ref), 100);
            return { state: hit(state, ally.ref, 50).state, value: undefined };
        },
    }));
    state = chargeAndRequest(state, host, 35);
    near(hpRatio(host.get(state)), 0.1);
    near(hp(state, ally.ref), 550);
    near(hp(state, other.ref), 25);
});

test("S1 never gives up the caster's last HP and also spends its fixed cast without a partner", () => {
    const { state, host, p } = deploySpecter(0);
    const ally = target(state, [1, 1], { ...operator, vitality: vitality(100000) });
    const exchanged = chargeAndRequest(hit(ally.state, ally.ref, 99999).state, host, 35);
    near(hp(exchanged, host), 1);
    assert.equal(phase(exchanged, host), "BODY");
    near(hp(exchanged, ally.ref), 100000);
    const enemy = target(state, [3, 1]);
    const cast = chargeAndRequest(enemy.state, host, 35);
    assert.equal(hp(advanceTo(cast, 42), enemy.ref), 10000);
    near(hp(advanceTo(cast, 44), enemy.ref), 10000 - p.attributes.attack * 2.5);
});

test("S2 protects the body and loses its buffs without switching on cancellation", () => {
    let { state, host, p } = deploySpecter(1);
    state = chargeAndRequest(state, host, 35);
    near(resolveAttack(state, host.get(state)), p.attributes.attack * 2.3);
    near(resolveAttackPeriod(host.get(state)), 24);
    state = hit(state, host, 100000).state;
    near(hp(state, host), 1);
    assert.equal(phase(state, host), "BODY");
    assert.equal(host.get(retreat(state, host)), undefined);
    state = cancel(state, host.get(state).skill.activation.ref);
    assert.equal(phase(state, host), "BODY");
    assert.equal(isUndead(state, host), false);
    near(resolveAttack(state, host.get(state)), p.attributes.attack);
    near(resolveAttackPeriod(host.get(state)), 36);
});

test("S3 fills both slots without blocks and rechecks HP after each target before the main strike", () => {
    let {state, host, p} = deploySpecter(2);
    const first = target(state, [3, 1]);
    const second = target(first.state, [3, 1]);
    state = hit(second.state, first.ref, 1000).state;
    state = hit(state, second.ref, 200).state;
    state = chargeAndRequest(state, host, 40);
    const max = p.attributes.maxHp * 3.23;
    const power = p.attributes.attack * 3.6;
    assert.equal(host.get(advanceTo(state, 10)).skill.activation, null);
    state = advanceTo(state, 35);
    near(resolveAttackPeriod(host.get(state)), 66);
    near(hp(state, host), max);
    state = advanceTo(state, 37);
    near(hp(state, host), max * 0.97);
    near(hp(state, first.ref), 9000 - power);
    near(hp(state, second.ref), 9800 - power * 1.7);
});

test("lethal S3 loss switches to the doll and interrupts the original attack", () => {
    let {state, host} = deploySpecter(2);
    const enemy = target(state, [3, 1], { vitality: vitality(100000) });
    state = hit(enemy.state, enemy.ref, 99999).state;
    state = hit(state, host, hp(state, host) * 0.98).state;
    state = advanceTo(chargeAndRequest(state, host, 40), 38);
    assert.equal(phase(state, host), "ENTERING");
    assert.equal(host.get(state).skill.activation, null);
    assert.equal(hp(state, enemy.ref), 1);
});

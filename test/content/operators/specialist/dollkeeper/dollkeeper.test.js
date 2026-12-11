// Contract: [Dollkeeper trait](../../../../../docs/content/operators/specialist/dollkeeper/kazemaru.md#关键机制与依据).
import assert from "node:assert/strict";
import { test } from "node:test";
import { step } from "../../../../../dist/core/battle/index.js";
import * as effects from "../../../../../dist/core/effect/index.js";
import { undead, isUndead, isInvincible } from "../../../../../dist/core/effects/protection/index.js";
import { encourageMaxHp, encourageAttack, weaken } from "../../../../../dist/core/effects/attribute.js";
import * as skills from "../../../../../dist/core/unit/capability/skill/index.js";
import { resolveCapacity } from "../../../../../dist/core/unit/capability/blocking/blocker/index.js";
import { increaseHp } from "../../../../../dist/core/unit/capability/vitality/index.js";
import { cardForUnit } from "../../../../../dist/core/battle/deployment/index.js";
import { phase } from "../../../../../dist/content/operators/specialist/dollkeeper/trait.js";
import * as blocking from "../../../../../dist/core/battle/blocking/index.js";
import { all } from "../../../../../dist/core/unit/index.js";
import { inRange } from "../../../../../dist/core/battle/targeting/index.js";
import { fromTiles } from "../../../../../dist/core/geometry/range.js";
import { contactAura } from "../../../../../dist/content/common/aura.js";
import { vitality } from "../../../../helpers/attribute.js";
import { advanceTo, near, target } from "../../../../helpers/scenario.js";
import { setup, hit, hp } from "./scenario.js";

const initial = (durable) => ({ source: null, scopes: [], expiration: { type: "INFINITE" }, enabled: true, resistable: false, durable });
const capacity = self => resolveCapacity(self.definition.blocker, self.blocker);

test("lethal interception retains same deployed unit, preserves durable effects, and restarts only the body SP clock after return", () => {
    let { state, host, card, p } = setup();
    const dp = state.deployment.dp.balance;
    const external = effects.install(state, host, undead, initial(false));
    const saved = hit(external.state, host, 100000);
    state = saved.state;
    assert.equal(phase(state, host), "BODY");
    assert.equal(hp(state, host), 1);

    state = effects.remove(state, external.value);
    state = increaseHp(state, host, p.attributes.maxHp).state;
    const durable = effects.install(state, host, encourageAttack({ ratio: 0.5, sampledAmount: 50 }), initial(true));
    const ordinary = effects.install(durable.state, host, encourageMaxHp({ ratio: 0.5, sampledAmount: 500 }), initial(false));
    const enemy = target(ordinary.state, [2, 1], {
        vitality: vitality(100000),
        blockable: { volume: 1, restrictions: [] },
    });
    const aura = contactAura(
        "test/contact-weaken",
        weaken(0.1),
        (current, source) => all(current).filter(inRange(source.position, fromTiles([[0, 0]], "RIGHT"))),
        (_current, _source, recipient) => recipient.side?.value === "ALLY" && "offense" in recipient,
    );
    const attached = effects.install(enemy.state, enemy.ref, aura, { ...initial(false), source: enemy.ref });
    const contact = current => effects.forHost(current, host).find(effect => effect.source === enemy.ref)?.ref;
    state = advanceTo(attached.state, 12);
    const beforeContact = contact(state);
    assert.ok(beforeContact);
    assert.equal(blocking.blockerOf(state, enemy.ref), host);
    assert.deepEqual(blocking.blocked(state, host), [enemy.ref]);
    const before = hp(state, host);
    const switched = hit(state, host, 100000);
    state = switched.state;
    near(switched.value.application.hpLoss, before - 1);
    assert.equal(phase(state, host), "ENTERING");
    assert.ok(isUndead(state, host) && isInvincible(state, host));
    assert.equal(capacity(host.get(state)), 0);
    assert.deepEqual(blocking.blocked(state, host), []);
    assert.equal(blocking.blockerOf(state, enemy.ref), undefined);
    assert.equal(beforeContact.get(state), undefined);
    assert.equal(ordinary.value.get(state), undefined);
    const late = effects.install(state, host, weaken(0.25), initial(false));
    state = step(late.state, []);
    near(hp(state, host), p.attributes.maxHp);
    const recoveredContact = contact(state);
    assert.ok(recoveredContact);
    assert.notEqual(recoveredContact, beforeContact);

    state = advanceTo(state, 73);
    assert.equal(phase(state, host), "DOLL");
    assert.equal(late.value.get(state), undefined);
    assert.equal(recoveredContact.get(state), undefined);
    assert.equal(contact(state)?.get(state)?.lifecycle, "ACTIVE");
    assert.ok(durable.value.get(state));
    assert.ok(!isUndead(state, host) && !isInvincible(state, host));
    assert.equal(cardForUnit(state, host), card);
    assert.equal(state.deployment.slot.used, 1);
    assert.equal(state.deployment.dp.balance, dp);
    assert.equal(skills.recover(state, host, "EXTERNAL", 1).value.type, "REJECTED");
    assert.equal(host.get(state).skill.sp.value, 0);
    state = hit(state, host, p.attributes.maxHp / 2).state;
    state = advanceTo(state, 673);
    assert.equal(phase(state, host), "RETURNING");
    state = step(state, []);
    near(hp(state, host), p.attributes.maxHp);
    state = advanceTo(state, 733);
    assert.equal(phase(state, host), "BODY");
    assert.equal(capacity(host.get(state)), p.attributes.blockCapacity);
    assert.equal(cardForUnit(state, host), card);
    assert.equal(host.get(state).skill.sp.value, 0);
    assert.equal(host.get(state).skill.sp.recovery.remainingTicks, 29);
    state = advanceTo(state, 762);
    assert.equal(host.get(state).skill.sp.value, 1);
    assert.equal(blocking.blockerOf(state, enemy.ref), host);
});

test("doll can really die, with one ordinary departure and no later return", () => {
    let { state, host } = setup();
    state = hit(state, host, 100000).state;
    state = advanceTo(state, 61);
    assert.equal(phase(state, host), "DOLL");
    const killed = hit(state, host, 100000);
    assert.equal(killed.value.killed, true);
    assert.equal(host.get(killed.state), undefined);
    assert.equal(killed.state.events.filter(event => event.type === "UNIT_REMOVED" && event.unitId === host.id).length, 1);
    state = advanceTo(killed.state, 730);
    assert.equal(host.get(state), undefined);
});

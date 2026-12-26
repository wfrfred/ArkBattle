// Contract: [Skadi](../../../../../../../docs/content/operators/guard/dreadnought/skadi.md).
import assert from "node:assert/strict";
import { test } from "node:test";
import { battle, emptyDeployment, player } from "../../../../helpers/battle.js";
import { advanceTo, chargeAndActivate, deployOperator, near } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { damage, parameters } from "../../../../helpers/vitality.js";
import { resolve } from "../../../../../dist/content/operators/guard/dreadnought/skadi/parameters.js";
import * as skadi from "../../../../../dist/content/operators/guard/dreadnought/skadi/unit.js";
import { createRosterEffects } from "../../../../../dist/content/operators/guard/dreadnought/skadi/talent.js";
import * as specter from "../../../../../dist/content/operators/guard/centurion/specter/unit.js";
import { resolve as resolveSpecter } from "../../../../../dist/content/operators/guard/centurion/specter/parameters.js";
import * as cards from "../../../../../dist/core/battle/deployment/deck/card/index.js";
import { deployUnit } from "../../../../../dist/core/battle/deployment/deck/card/operations.js";
import { retreat } from "../../../../../dist/core/battle/deployment/index.js";
import { resolveAttack } from "../../../../../dist/core/unit/capability/offense/index.js";
import { finish } from "../../../../../dist/core/unit/capability/skill/index.js";
import { hpRatio, resolveMaxHp } from "../../../../../dist/core/unit/capability/vitality/index.js";

const config = {
    elite: 2,
    level: 90,
    potential: 5,
    trust: 100,
    skillIndex: 2,
    skillLevel: 10,
    module: { id: "uniequip_002_skadi", level: 3 },
};

test("Skadi grants Abyssal bonuses while absent, including to herself and allies deployed after retreat", () => {
    const p = resolve(config, tables);
    const ally = resolveSpecter({ ...config, skillIndex: 0, level: 80, module: null }, tables);
    const initial = battle([], {
        rosterEffects: createRosterEffects(p),
        initialCards: [
            { definition: skadi.createCard(p), unitDefinition: skadi.create(p) },
            { definition: specter.createCard(ally), unitDefinition: specter.create(ally) },
        ],
        deployment: { ...emptyDeployment, dp: { ...emptyDeployment.dp, initial: 99 } },
    });
    const [actor, teammate] = cards.all(initial, player(initial));
    const deploy = (state, card, tilePosition) =>
        deployUnit(state, { card: card.ref, tilePosition, direction: "RIGHT", quote: null });
    near(cards.queryUnit(initial, teammate.ref, resolveAttack), ally.attributes.attack * 1.24);
    const maxHp = (_, unit) => resolveMaxHp(unit.definition.vitality, unit.vitality);
    const sampled = cards.queryUnit(initial, teammate.ref, maxHp);
    near(sampled, ally.attributes.maxHp * (1 + ally.maxHpBonus + 0.2));
    const first = deploy(initial, teammate, [2, 1]);
    near(first.value.get(first.state).vitality.health.hp, sampled);
    near(resolveAttack(first.state, first.value.get(first.state)), ally.attributes.attack * 1.24);
    const self = deploy(initial, actor, [1, 1]);
    near(resolveAttack(self.state, self.value.get(self.state)), p.attributes.attack * 1.24);
    near(self.value.get(self.state).vitality.health.hp, p.attributes.maxHp * 1.2);
    const later = deploy(retreat(self.state, self.value), teammate, [2, 1]);
    near(resolveAttack(later.state, later.value.get(later.state)), ally.attributes.attack * 1.24);
});

test("Skadi S2 expires on field and X3 shortens the potential-adjusted card cooldown once", () => {
    const p = resolve(
        { ...config, skillIndex: 1, potential: 3, module: { id: "uniequip_003_skadi", level: 3 } },
        tables,
    );
    const { state, ref, card } = deployOperator(skadi, p, [2, 1]);
    near(resolveAttack(state, ref.get(state)), p.attributes.attack * 2.7);
    const ended = advanceTo(state, 901);
    near(resolveAttack(ended, ref.get(ended)), p.attributes.attack);
    assert.equal(card.get(retreat(ended, ref)).supply.cooldown, 36 * 30);
});

test("Tidal Elegy keeps HP ratio through Y's final scale without ending the active skill", () => {
    const p = resolve(config, tables);
    const { state, ref } = deployOperator(skadi, p, [2, 1], { rosterEffects: createRosterEffects(p) });
    const hit = (battle, power) =>
        damage(battle, { source: null, target: ref, attackHit: null, parameters: parameters(power, "TRUE") }).state;
    const base = p.attributes.maxHp;
    const active = chargeAndActivate(hit(state, base * 0.6), ref, 90);
    near(ref.get(active.state).vitality.health.hp, base * 2.5 * 0.5);
    const saved = hit(active.state, 20000);
    assert.equal(active.value.get(saved).lifecycle, "ACTIVE");
    near(ref.get(saved).vitality.health.hp, base);
    const ended = finish(hit(saved, base * 0.25), active.value);
    const current = ref.get(ended);
    near(hpRatio(current), 0.75);
    near(resolveMaxHp(current.definition.vitality, current.vitality), base * 1.2 * 0.4);
});

// Contract: [api-conventions](../../docs/architecture/api-conventions.md#统一-typed-ref-与类型恢复).
// Contract: [action](../../docs/architecture/action.md#3-definitionaction-与-execution).
// Contract: [deployment](../../docs/architecture/deployment.md#静态内容与-card).
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

test("typed construction and identities retain private state and capability proofs", async () => {
    const { default: ts } = await import("typescript");
    const module = (name) =>
        JSON.stringify(fileURLToPath(new URL(`../../src/core/${name}.js`, import.meta.url)));
    const file = fileURLToPath(new URL("../../.cache/semantic-contract.mts", import.meta.url));
    const source = `
import type { Ref } from ${module("common/ref")};
import { create as query } from ${module("common/query")};
import { chain } from ${module("common/collection/order")};
import type { State } from ${module("battle/state")};
import { end as endLifetime, type Lifetime } from ${module("lifetime/index")};
import { Hooks, key, type Hook } from ${module("hook")};
import { initialize, ref, all as allUnits, compose, optional, setHook, type Change, type Unit, type Input as UnitInput } from ${module("unit/index")};
import { update, remove } from ${module("unit/operations")};
import * as actions from ${module("unit/capability/action/index")};
import * as skills from ${module("unit/capability/skill/index")};
import * as ranges from ${module("unit/capability/range/index")};
import * as effects from ${module("effect/index")};
import { silenceableAction, isSilenceableAction, type SilenceableAction, type SilenceResponse, paralysisExemptAction, isParalysisExemptAction, type ParalysisExemptAction } from ${module("effects/abnormal/index")};
import { isBarrier } from ${module("effects/protection")};
import * as vitality from ${module("unit/capability/vitality/index")};
import * as elemental from ${module("unit/capability/elemental/index")};
import * as classification from ${module("unit/capability/classification/index")};
import * as targeting from ${module("battle/targeting/index")};
import { blockedUnits } from ${module("battle/blocking/index")};
import type { Blocker, Blockable } from ${module("unit/capability/blocking/index")};
import * as resource from ${module("battle/resource/index")};
import type { Facing } from ${module("unit/capability/facing/index")};
import type { Layer } from ${module("unit/capability/layer/index")};
import type { Occupancy } from ${module("unit/capability/occupancy/index")};
import type { Plan } from ${module("unit/capability/route/index")};
import type { Spawn } from ${module("battle/schedule/index")};
import type { Hatred, Targetable, Definition as TargetableDefinition } from ${module("unit/capability/targetable/capability")};
import { setAttackContribution, resolveAttack, type Offense } from ${module("unit/capability/offense/index")};
import * as attack from ${module("../content/common/actions/attack")};
import * as timed from ${module("../content/common/actions/timed")};
import * as replacement from ${module("../content/common/actions/replacement")};
import type * as timeline from ${module("../content/common/actions/timeline")};
import * as runtime from ${module("battle/index")};
import * as cards from ${module("battle/deployment/deck/card/index")};
import * as projectiles from ${module("projectile/index")};
import type { TilePosition } from ${module("geometry/coordinate")};

const release = { type: 'RELEASE', offsetTicks: 0 } as const;
const output = { type: 'OUTPUT', offsetTicks: 1 } as const;
const single: attack.AttackTriggers = [release];
const repeated: attack.AttackTriggers = [release, release];
const volley: attack.AttackTriggers = [release, output, output];
// @ts-expect-error the first trigger must release.
const noRelease: attack.AttackTriggers = [output];
// @ts-expect-error repeated releases and subsequent outputs are distinct policies.
const mixed: attack.AttackTriggers = [release, release, output];
// @ts-expect-error single-point adapters do not accept multi-point timings.
const multi: attack.SingleAttackTiming = { type: 'SCALED', beginTicks: 0, durationTicks: 2, minScale: 0, maxScale: null, triggers: [release, output] };
const fixedAttack: attack.SingleAttackTiming = { type: 'FIXED', durationTicks: 1, triggers: [release] };
const scaledAttack: attack.SingleScaledAttackTiming = { type: 'SCALED', beginTicks: 0, durationTicks: 2, minScale: 0, maxScale: null, triggers: [release] };
// @ts-expect-error a scaled-only adapter cannot use fixed timing.
const fixedForScaled: attack.SingleScaledAttackTiming = fixedAttack;
const neutralTiming: timeline.FixedTiming<'OPEN' | 'CLOSE'> = {
    type: 'FIXED', durationTicks: 2,
    triggers: [{ type: 'OPEN', offsetTicks: 0 }, { type: 'CLOSE', offsetTicks: 1 }, { type: 'OPEN', offsetTicks: 2 }],
};


declare const battle: State;
declare const erasedProtection: effects.Effect;
if (isBarrier(erasedProtection)) {
    const amount: number = erasedProtection.state.amount;
    // @ts-expect-error a barrier does not have shield state.
    erasedProtection.state.charges;
}
const effectInitial: effects.Initial = { source: null, scopes: [], resistable: false, expiration: { type: 'INFINITE' }, enabled: true };
const attribute = (value: number) => ({ default: value, min: 0, max: null });
const bare = initialize(battle, {
    definition: { id: 'bare', hooks: Hooks.empty() }, position: [0, 0], hooks: Hooks.empty(), initial: {},
}).value;

// Host requirements are checked at assembly.
type Armed = Unit & Offense & Occupancy & Layer & Facing &
    actions.ActionCapability<Armed> & skills.SkillCapability<Armed>;
const strike: actions.Definition<{ uses: number }, { hits: number }, Armed> = {
    id: 'strike', normalAttack: false, applyWay: 'NONE', period: { type: 'FIXED', ticks: 10 },
    initialize: state => ({ state, value: { uses: 0 } }),
    prepare: (state, _source, self) => ({ state, value: { hits: self.state.uses + 1 } }),
    onTick(state, source, self, action) {
        const attack = resolveAttack(state, source.get(state)!);
        state = actions.setState(state, action, { uses: action.get(state)!.state.uses + 1 });
        return actions.setExecutionState(state, actions.ref(self), {
            hits: self.state.hits + attack,
        });
    },
};
const wrappedStrike = paralysisExemptAction(silenceableAction({ ...strike, id: 'wrapped-strike', custom: 'armed' as const }, 'BLOCK_START_AND_INTERRUPT'));
wrappedStrike satisfies typeof strike & SilenceableAction & ParalysisExemptAction;
wrappedStrike.paralysisExempt satisfies true;
// @ts-expect-error exemption is a readonly fact.
wrappedStrike.paralysisExempt = true;
wrappedStrike.custom satisfies 'armed';
wrappedStrike.silenceResponse satisfies SilenceResponse;
// @ts-expect-error unknown silence responses are not valid.
silenceableAction(strike, 'UNKNOWN');
// @ts-expect-error the wrapper must preserve additional required host capabilities.
const wrongWrappedHost: actions.CapabilityDefinition<object>['definitions'] = [wrappedStrike];
declare const erasedDefinition: actions.Definition;
if (isSilenceableAction(erasedDefinition)) {
    erasedDefinition.silenceResponse satisfies SilenceResponse;
}
if (isParalysisExemptAction(erasedDefinition)) {
    erasedDefinition.paralysisExempt satisfies true;
}
const skill: skills.Definition<{ completed: number }, { remaining: number }, Armed> = {
    id: 'skill', sp: null, initialize: state => ({ state, value: { completed: 0 } }),
    activation: {
        trigger: 'MANUAL', ignoreRestrictions: [], requirement: 0, cost: 0,
        initialize(state, source, self) {
            const right = source.get(state)!.facing.direction === 'RIGHT';
            return {
                state: { remaining: self.state.completed + (right ? 1 : 0) },
                duration: { type: 'INFINITE' },
            };
        },
        operations: {
            STOP(state, source, self, skillRef) {
                state = skills.setState(state, skillRef, { completed: skillRef.get(state)!.state.completed + 1 });
                return skills.setActivationState(state, skills.ref(self), {
                    remaining: self.state.remaining - 1,
                });
            },
        },
    },
};
const armedDefinition = {
    id: 'armed', hooks: Hooks.empty(), offense: { attack: attribute(100) }, layer: { type: 'GROUND' },
    occupancy: { slot: 'OCCUPANT' }, facing: { restrictions: [] },
    action: { speed: attribute(100), interval: attribute(10), engagementAttack: null, definitions: [strike, wrappedStrike] },
    skill: { definition: skill },
} satisfies Armed['definition'];
// @ts-expect-error this host definition cannot supply the Action's additional capabilities.
const wrongActionHost: actions.CapabilityDefinition<object>['definitions'] = [strike];
// @ts-expect-error this host definition cannot supply the Skill's additional capabilities.
const wrongSkillHost: skills.SkillCapability<object>['definition']['skill']['definition'] = skill;
const { engagementAttack: _engagementAttack, ...unboundCapability } = armedDefinition.action;
// @ts-expect-error the engagement binding must be explicit, even if null.
const missingEngagement: actions.CapabilityDefinition<Armed> = unboundCapability;
const armedInput = {
    position: [0, 0], definition: armedDefinition, hooks: Hooks.empty(),
    initial: { occupancy: { tile: [0, 0], direction: null }, facing: { direction: 'RIGHT' } },
} satisfies UnitInput<typeof armedDefinition>;
const armed: Armed = initialize(battle, armedInput).value;

// The selected definition determines Initial and the constructed abilities.
// @ts-expect-error an Occupancy Initial must provide the structural tile.
initialize(battle, { ...armedInput, initial: { ...armedInput.initial, occupancy: {} } });
declare const plan: Plan;
const routeDefinition = { id: 'route', hooks: Hooks.empty(), route: { alwaysCheckCurrentPoint: true }, locomotion: { speed: { default: 0, min: 0, max: null }, halfBodyWidth: 0, steeringParameters: { steeringFactor: 1, maxSteeringForce: 100 } } };
const routeInput = {
    definition: routeDefinition, position: [0, 0], hooks: Hooks.empty(), initial: { locomotion: { mode: "WALK" }, route: { plan, offset: [0, 0] } },
} satisfies UnitInput<typeof routeDefinition>;
const withUnusedInitial = initialize(battle, { ...routeInput, definition: bare.definition }).value;
// @ts-expect-error a known spare Initial does not create the associated capability.
withUnusedInitial.route;
// @ts-expect-error known spare values still follow the corresponding Initial type.
initialize(battle, { ...routeInput, definition: bare.definition, initial: { route: { plan, offset: 'wrong' } } });
declare const spawn: Spawn;
({ ...spawn, definition: routeDefinition }) satisfies Spawn;
// @ts-expect-error this entry supplies Route's Initial, but cannot supply Occupancy's.
({ ...spawn, definition: { ...routeDefinition, occupancy: armedDefinition.occupancy } }) satisfies Spawn;

// Capability proofs survive queries and Changes without being inferred from an ordinary filter.
const ordinary: (unit: Unit) => boolean = unit => unit.ref.id > 0;
// @ts-expect-error a boolean filter is not proof of a capability.
allUnits(battle).filter(ordinary).find(() => true)!.action;
// @ts-expect-error local queries require their declared capability.
vitality.isAlive(bare);
const rangedDefinition = { ...bare.definition, range: { tiles: [[0, 0], [1, 0]] } } as const;
const ranged = initialize(battle, { definition: rangedDefinition, position: [0, 0], hooks: Hooks.empty(), initial: {} }).value;
ranged satisfies Unit & ranges.Range;
ranged.range.tiles satisfies readonly TilePosition[];
ranged.definition.range.tiles satisfies readonly TilePosition[];
// @ts-expect-error a Range-less Unit has no current range fact.
bare.range.tiles;
// @ts-expect-error current range initialization is derived from Definition, not Initial.
initialize(battle, { definition: rangedDefinition, position: [0, 0], hooks: Hooks.empty(), initial: { range: { tiles: [] } } });
const changeRange = ranges.setTiles([[0, 0], [-1, 2]]);
changeRange(ranged).next satisfies typeof ranged;
update(battle, ref(ranged), changeRange);
// @ts-expect-error setting Range requires the host capability.
update(battle, ref(bare), changeRange);
// @ts-expect-error a range tile is a two-coordinate pair.
ranges.setTiles([[1, 2, 3]]);
declare const previewDefinition: cards.UnitDefinition & { readonly marker: 'retained' };
if (ranges.hasRangeDefinition(previewDefinition)) {
    previewDefinition.marker satisfies 'retained';
    previewDefinition.range.tiles satisfies readonly TilePosition[];
    previewDefinition satisfies cards.UnitDefinition;
}
if (classification.hasSideDefinition(previewDefinition)) {
    previewDefinition.marker satisfies 'retained';
    previewDefinition satisfies cards.UnitDefinition;
    previewDefinition.side satisfies classification.SideDefinition;
    // @ts-expect-error the Definition alone does not establish a runtime capability.
    classification.side('ALLY')(previewDefinition);
}
if (classification.hasProfessionDefinition(previewDefinition)) {
    previewDefinition.marker satisfies 'retained';
    previewDefinition satisfies cards.UnitDefinition;
    previewDefinition.profession satisfies classification.ProfessionDefinition;
    if (previewDefinition.profession.base === 'GUARD') {
        previewDefinition.profession.sub satisfies classification.SubProfession<'GUARD'>;
    }
    // @ts-expect-error the Definition alone does not establish a runtime capability.
    classification.hasProfession(previewDefinition);
}
if (classification.hasRankDefinition(previewDefinition)) {
    previewDefinition.marker satisfies 'retained';
    previewDefinition satisfies cards.UnitDefinition;
    previewDefinition.rank satisfies classification.RankDefinition;
    // @ts-expect-error the Definition alone does not establish a runtime capability.
    classification.rank(['NORMAL'])(previewDefinition);
}
if (classification.hasTagsDefinition(previewDefinition)) {
    previewDefinition.marker satisfies 'retained';
    previewDefinition satisfies cards.UnitDefinition;
    previewDefinition.tags satisfies classification.TagsDefinition;
    // @ts-expect-error the Definition alone does not establish a runtime capability.
    classification.groupTag('rhodes')(previewDefinition);
}

const sideOnlyDefinition = { ...bare.definition, side: { value: 'ALLY' } } as const;
const professionOnlyDefinition = { ...bare.definition, profession: { base: 'GUARD', sub: 'DREADNOUGHT', extra: [] } } as const;
const rankOnlyDefinition = { ...bare.definition, rank: { value: 'NORMAL' } } as const;
const tagsOnlyDefinition = { ...bare.definition, tags: { groups: ['rhodes'], filters: [] } } as const;
const sideOnly = initialize(battle, { definition: sideOnlyDefinition, position: [0, 0], hooks: Hooks.empty(), initial: {} }).value;
const professionOnly = initialize(battle, { definition: professionOnlyDefinition, position: [0, 0], hooks: Hooks.empty(), initial: {} }).value;
const rankOnly = initialize(battle, { definition: rankOnlyDefinition, position: [0, 0], hooks: Hooks.empty(), initial: {} }).value;
const tagsOnly = initialize(battle, { definition: tagsOnlyDefinition, position: [0, 0], hooks: Hooks.empty(), initial: {} }).value;
sideOnly satisfies Unit & classification.Sided;
professionOnly satisfies Unit & classification.ProfessionCapability<'GUARD'>;
rankOnly satisfies Unit & classification.Ranked;
tagsOnly satisfies Unit & classification.Tags;
// @ts-expect-error installing Side does not install Profession.
sideOnly.profession;
// @ts-expect-error installing Profession does not install Rank.
professionOnly.rank;
// @ts-expect-error installing Rank does not install Tags.
rankOnly.tags;
// @ts-expect-error installing Tags does not install Side.
tagsOnly.side;
if (classification.hasProfessionDefinition(professionOnlyDefinition)) {
    professionOnlyDefinition.profession.base satisfies 'GUARD';
    professionOnlyDefinition.profession.sub satisfies 'DREADNOUGHT';
}
if (classification.hasProfession(professionOnly)) {
    professionOnly satisfies Unit & classification.ProfessionCapability<'GUARD'>;
    professionOnly.definition.profession.sub satisfies 'DREADNOUGHT';
}
for (const candidate of allUnits(battle).filter(actions.hasAction).filter(classification.hasSide)
    .filter(classification.hasProfession).filter(classification.hasRank).filter(classification.hasTags)) {
    candidate satisfies Unit & actions.ActionCapability & classification.Sided & classification.ProfessionCapability & classification.Ranked & classification.Tags;
}
// @ts-expect-error hostility specifically requires Side, even when another classification capability exists.
classification.areHostile(professionOnly, sideOnly);
// @ts-expect-error a matching value is not proof of Side.
allUnits(battle).filter(classification.side('ALLY')).find(() => true)!.side;
// @ts-expect-error a matching value is not proof of Profession.
allUnits(battle).filter(classification.profession(['GUARD'], true)).find(() => true)!.profession;
// @ts-expect-error a matching value is not proof of Rank.
allUnits(battle).filter(classification.rank(['BOSS'])).find(() => true)!.rank;
// @ts-expect-error a matching value is not proof of Tags.
allUnits(battle).filter(classification.groupTag('rhodes')).find(() => true)!.tags;
for (const candidate of allUnits(battle).filter(actions.hasAction).filter(ranges.hasRange)) {
    candidate satisfies Unit & ranges.Range & actions.ActionCapability;
}
declare const primaryUnit: Unit & Layer;
declare const fallbackUnit: Unit & vitality.Vitality;
const sources = query(() => [primaryUnit][Symbol.iterator]())
    .concat(() => [fallbackUnit])
    .distinct(ref)
    .take(2);
sources.toArray() satisfies readonly ((Unit & Layer) | (Unit & vitality.Vitality))[];
sources.map(ref).toArray() satisfies readonly Ref<Unit>[];
// @ts-expect-error concatenating different capability proofs does not prove both.
sources.toArray() satisfies readonly (Unit & Layer & vitality.Vitality)[];
declare const targetableDefinition: TargetableDefinition;
const { hatred: hatredPolicy, ...withoutHatred } = targetableDefinition;
hatredPolicy satisfies Hatred;
// @ts-expect-error targetable construction requires an explicit hatred policy.
withoutHatred satisfies TargetableDefinition;
declare const compared: Unit & vitality.Vitality & Targetable;
// @ts-expect-error hatred belongs to Definition, not runtime State.
compared.targetable.hatred;
const compareHealing = chain(targeting.hpRatio, targeting.taunt(battle));
compareHealing(compared, compared);
// @ts-expect-error every comparator's requirement must be provided.
compareHealing(fallbackUnit, fallbackUnit);
// @ts-expect-error comparison requires at least one comparator.
chain();
declare const targetingSource: Unit & classification.Sided;
const candidates = allUnits(battle).filter(actions.hasAction);
for (const target of candidates.filter(targeting.damage(targetingSource)(battle))
    .filter(targeting.inLayers(['GROUND'])).filter(targeting.inCategories(['DEFAULT']))) {
    target satisfies Unit & actions.ActionCapability & classification.Sided & Targetable & vitality.Vitality & Layer;
}
for (const patient of candidates.filter(targeting.healing(targetingSource)(battle))) {
    patient satisfies Unit & actions.ActionCapability & classification.Sided & Targetable & vitality.Vitality;
}
for (const target of candidates.filter(targeting.elementDamage(targetingSource)(battle))) {
    target satisfies Unit & actions.ActionCapability & classification.Sided & Targetable & elemental.Elemental;
}
for (const patient of candidates.filter(targeting.elementHealing(targetingSource)(battle))) {
    patient satisfies Unit & actions.ActionCapability & classification.Sided & Targetable & elemental.Elemental;
}
const selectedDamageTarget = allUnits(battle).find(targeting.damage(targetingSource)(battle));
selectedDamageTarget satisfies (Unit & classification.Sided & Targetable & vitality.Vitality) | undefined;
for (const target of candidates.filter(targeting.inLayers(['AIR'])).filter(targeting.inCategories(['DEFAULT']))) {
    target satisfies Unit & actions.ActionCapability & Layer & Targetable;
}
declare const blocker: Ref<Unit & Blocker>;
for (const target of blockedUnits(battle, blocker)) {
    target satisfies Unit & Blockable;
}
// @ts-expect-error blocked source requires Blocker.
blockedUnits(battle, ref(bare));
for (const owner of candidates.filter(skills.hasSkill).filter(skills.hasSp)) {
    owner satisfies Unit & actions.ActionCapability;
    skills.resolveRecoverySpeed(battle, owner);
}
// @ts-expect-error selecting Skill alone does not prove that it has SP.
skills.resolveRecoverySpeed(battle, armed);
const actionRestriction = actions.setRestriction({ id: 'ready', group: null, value: { allows: () => true } });
const attackBonus = setAttackContribution({ id: 'bonus', group: null, value: [] });
const skillRestriction = skills.setRestriction('activationRestrictions', { id: 'ready', group: null, value: { allows: () => true } });
const whenCapable = optional(actions.hasAction, actionRestriction);
const combined = compose(whenCapable, attackBonus, actionRestriction, skillRestriction);
combined(armed).next satisfies Armed;
update(battle, ref(armed), combined);
declare const offenseOnly: Ref<Unit & Offense>;
// @ts-expect-error composition must retain all required capabilities.
update(battle, offenseOnly, combined);
declare const withoutSkill: Ref<Unit & Offense & actions.ActionCapability>;
// @ts-expect-error composition must retain even the final Change's requirement.
update(battle, withoutSkill, combined);
declare const withoutAction: Ref<Unit & Offense & skills.SkillCapability>;
// @ts-expect-error composition must retain intermediate requirements.
update(battle, withoutAction, combined);
declare const additional: readonly Change<Unit & skills.SkillCapability>[];
const dynamic = compose(attackBonus, ...additional);
update(battle, ref(armed), dynamic);
// @ts-expect-error a variadic list of Changes retains the list's requirement.
update(battle, offenseOnly, dynamic);
declare const alternative: Change<Unit & (Offense | actions.ActionCapability)>;
compose(alternative, skillRestriction)(withoutAction.get(battle)!);
declare const selection: readonly [typeof attackBonus] | readonly [typeof actionRestriction];
const selected = compose(...selection);
update(battle, ref(armed), selected);
// @ts-expect-error a dynamic selection can still choose a Change requiring Action.
update(battle, offenseOnly, selected);
// @ts-expect-error reduce passes its index and array as additional arguments.
[whenCapable, whenCapable].reduce(compose);
// @ts-expect-error composition must contain at least one Change.
compose();
update(battle, ref(bare), whenCapable);
whenCapable(armed).next satisfies Armed;
// @ts-expect-error the guard must establish the capability required by the conditional change.
optional(skills.hasSkill, actionRestriction);

declare const sideCandidate: Unit & classification.Sided;
if (!classification.side('ALLY')(sideCandidate)) {
    sideCandidate satisfies Unit & classification.Sided;
    // @ts-expect-error a failed match does not narrow the capability.
    sideCandidate satisfies never;
}
declare const professionCandidate: Unit & (classification.ProfessionCapability<'GUARD'> | classification.ProfessionCapability<'TOKEN'>);
if (!classification.profession(['CASTER'], true)(professionCandidate)) {
    // @ts-expect-error a GUARD with no extra CASTER profession is still possible after a failed match.
    professionCandidate satisfies classification.ProfessionCapability<'TOKEN'>;
}
declare const subCandidate: Unit & (classification.ProfessionCapability<'SPECIALIST'> | classification.ProfessionCapability<'TRAP'>);
if (!classification.subProfession(['EXECUTOR'])(subCandidate)) {
    // @ts-expect-error another Specialist subprofession is still possible after a failed match.
    subCandidate satisfies classification.ProfessionCapability<'TRAP'>;
}
declare const rankCandidate: Unit & classification.Ranked;
if (!classification.rank(['BOSS'])(rankCandidate)) {
    // @ts-expect-error a failed match does not narrow the capability.
    rankCandidate satisfies never;
}
declare const tagsCandidate: Unit & classification.Tags;
if (!classification.groupTag('rhodes')(tagsCandidate)) {
    // @ts-expect-error a failed match does not narrow the capability.
    tagsCandidate satisfies never;
}
if (!classification.filterTag('sarkaz')(tagsCandidate)) {
    // @ts-expect-error a failed match does not narrow the capability.
    tagsCandidate satisfies never;
}

({ base: 'TOKEN', sub: null, extra: [] }) satisfies classification.ProfessionDefinition<'TOKEN'>;
({ base: 'TOKEN', sub: 'EXECUTOR', extra: [] }) satisfies classification.ProfessionDefinition<'TOKEN'>;
({ base: 'TRAP', sub: null, extra: [] }) satisfies classification.ProfessionDefinition<'TRAP'>;
// @ts-expect-error configured professions accept only their own subprofessions.
({ base: 'CASTER', sub: 'EXECUTOR', extra: [] }) satisfies classification.ProfessionDefinition;
// @ts-expect-error configured professions require a real subprofession.
({ base: 'CASTER', sub: null, extra: [] }) satisfies classification.ProfessionDefinition;
// @ts-expect-error TRAP cannot have a real subprofession.
({ base: 'TRAP', sub: 'EXECUTOR', extra: [] }) satisfies classification.ProfessionDefinition;
// @ts-expect-error extra professions remain the eight real professions.
({ base: 'GUARD', sub: 'DREADNOUGHT', extra: ['TOKEN'] }) satisfies classification.ProfessionDefinition;
// @ts-expect-error a TOKEN is not one of the eight real professions.
'TOKEN' satisfies classification.Profession;
// @ts-expect-error a TRAP is not one of the eight real professions.
'TRAP' satisfies classification.Profession;
'TOKEN' satisfies classification.BaseProfession;
'TRAP' satisfies classification.BaseProfession;

// Typed identities distinguish persistent, execution and erased views.
const owner = ref(armed);
const actionRef = actions.ref(armed.action.actions.get(strike)!);
const recoveredWrapped = armed.action.actions.get(wrappedStrike)!;
recoveredWrapped.state.uses satisfies number;
recoveredWrapped.execution?.state.hits satisfies number | undefined;
// @ts-expect-error wrapped persistent state does not expose execution state.
recoveredWrapped.state.hits;
// @ts-expect-error wrapped execution state does not expose persistent state.
recoveredWrapped.execution?.state.uses;
const started = actions.start(battle, actionRef);
if (started.value !== null) {
    const execution = started.value;
    const hits: number = execution.get(started.state)!.state.hits;
    actions.setExecutionState(started.state, execution, { hits: hits + 1 });
    // @ts-expect-error a write cannot infer a new private type for the current execution.
    actions.setExecutionState(started.state, execution, { hits: 'wrong' });
    // @ts-expect-error an execution and its persistent action are different identities.
    const persistent: typeof actionRef = execution;
}
const executionRef = actions.forUnit(battle, owner)[0]!;
const publicExecution = executionRef.get(battle)!;
publicExecution.state satisfies object;
// @ts-expect-error an erased query cannot read a private field.
publicExecution.state.hits;
// @ts-expect-error a round does not expose the persistent Action's Definition.
publicExecution.definition;
// @ts-expect-error the numeric address does not carry a Unit identity proof.
const forged: Ref<Unit> = { id: 0 };
declare const exactSkill: skills.Skill<{ completed: number }, { remaining: number }>;
const skillRef = skills.ref(exactSkill);
skills.canActivate(battle, skillRef, null) satisfies boolean;
skills.canActivate(battle, skillRef, { requirement: 0, cost: 0 }) satisfies boolean;
// @ts-expect-error the qualification query also requires the complete per-call policy.
skills.canActivate(battle, skillRef, { requirement: 0 });
const activated = skills.activate(battle, skillRef, { requirement: 0, cost: 0 });
if (activated.value !== null) {
    const active = activated.value.get(activated.state)!;
    active.state.remaining satisfies number;
    skillRef.get(activated.state)!.state.completed satisfies number;
    // @ts-expect-error an Activation Ref identifies one round rather than the persistent Skill.
    skills.activate(activated.state, activated.value, null);
    // @ts-expect-error activation eligibility queries the persistent Skill identity too.
    skills.canActivate(activated.state, activated.value, null);
}
// @ts-expect-error this call must specify both the gate and the payment.
skills.activate(battle, skillRef, { requirement: 0 });

// Definition shape controls policies that span multiple fields.
declare const vitalTarget: Ref<Unit & vitality.Vitality>;
declare const elementalTarget: Ref<Unit & vitality.Vitality & elemental.Elemental>;
declare const elementalOnly: Ref<Unit & elemental.Elemental>;
const attackInput = {
    id: 'timed', normalAttack: false, period: { type: 'FIXED', ticks: 1 } as const, applyWay: 'MELEE' as const,
    initialize: (state: State) => ({ state, value: { uses: 0 } }),
    prepare(state, _source, self) {
        const hits = self.execution?.state.round.data.hits ?? 0;
        const delay = self.state.uses + hits;
        return {
            state,
            value: {
                targets: [vitalTarget], data: { hits: 0 },
                timing: { type: 'FIXED', durationTicks: delay, triggers: [{ type: 'RELEASE', offsetTicks: delay }] },
            },
        };
    },
    output(state, _host, self, action) {
        self.state.round.data.hits satisfies number;
        self.state.round.targets[0] satisfies Ref<Unit & vitality.Vitality>;
        action.get(state)!.state.uses satisfies number;
        return state;
    },
} satisfies attack.PreparedAttackDefinition<{ uses: number }, { hits: number }, object>;
attack.createPrepared(attackInput);
const { applyWay: attackWay, output: attackOutput, ...attackBase } = attackInput;
// @ts-expect-error attack output must independently declare its applyWay.
attack.createPrepared({ ...attackBase, output: attackOutput });
// @ts-expect-error attack definition requires an explicit output callback.
attack.createPrepared({ ...attackBase, applyWay: attackWay });
const { normalAttack: _normalAttack, ...unclassifiedAttack } = attackInput;
// @ts-expect-error attack factories require an explicit normal-attack identity.
attack.createPrepared(unclassifiedAttack);

const simpleAttack = {
    id: 'simple', normalAttack: false, period: { type: 'FIXED', ticks: 1 } as const, applyWay: 'MELEE' as const,
    timing: fixedAttack,
    select: (state: State) => ({ state, value: [vitalTarget] }),
    output(state, _host, self) {
        self.state.round.targets[0].get(state)!.vitality.health.hp satisfies number;
        return state;
    },
} satisfies attack.AttackDefinition<object>;
attack.create(simpleAttack);
// @ts-expect-error the default target requirement is Vitality.
attack.create<object>({ ...simpleAttack, select: state => ({ state, value: [ref(bare)] }) });

const elementalAttack = attack.create<object, Unit & elemental.Elemental>({
    ...simpleAttack,
    select: state => ({ state, value: [elementalOnly] }),
    output(state, _host, self) {
        self.state.round.targets[0] satisfies typeof elementalOnly;
        // @ts-expect-error Elemental targets do not imply HP capability.
        self.state.round.targets[0].get(state)!.vitality;
        return state;
    },
});
elementalAttack satisfies attack.Attack<object, object, object, Unit & elemental.Elemental>;
const elementalBehavior = {
    prepare: (state: State) => ({ state, value: { timing: fixedAttack, targets: [elementalOnly], data: { hits: 0 } } }),
    output(state, _host, self) {
        self.state.round.targets[0] satisfies typeof elementalOnly;
        self.state.round.data.activation satisfies skills.ActivationRef | null;
        return state;
    },
} satisfies replacement.ReplacementBehavior<object, { hits: number }, skills.SkillCapability, Unit & elemental.Elemental>;
declare const replacementSp: skills.SpDefinition;
const elementalReplacement = replacement.create<object, { hits: number }, skills.SkillCapability, Unit & elemental.Elemental>({
    id: 'elemental-replacement', normalAttack: false, period: { type: 'FIXED', ticks: 1 }, applyWay: 'NONE',
    initialize: state => ({ state, value: {} }),
    normal: elementalBehavior,
    enhanced: { ...elementalBehavior, hasTarget: () => true },
    skill: { id: 'replacement-skill', cost: 1, sp: replacementSp },
});
elementalReplacement.action satisfies attack.Attack<object, replacement.Round<{ hits: number }>, skills.SkillCapability, Unit & elemental.Elemental>;
const inferredAttack = attack.create({
    ...simpleAttack,
    select: state => ({ state, value: [elementalTarget] }),
    output(state, _host, self) {
        self.state.round.targets[0] satisfies typeof elementalTarget;
        return state;
    },
});
inferredAttack satisfies attack.Attack<object, object, object, Unit & vitality.Vitality & elemental.Elemental>;
const inferredPrepared = attack.createPrepared({
    id: 'inferred', normalAttack: false, period: { type: 'FIXED', ticks: 1 }, applyWay: 'MELEE',
    initialize: state => ({ state, value: { uses: 0 } }),
    prepare: state => ({ state, value: { timing: fixedAttack, targets: [elementalTarget], data: { hits: 0 } } }),
    output(state, _host, self, action) {
        self.state.round.targets[0] satisfies typeof elementalTarget;
        return state;
    },
});
inferredPrepared satisfies attack.Attack<{ uses: number }, { hits: number }, object, Unit & vitality.Vitality & elemental.Elemental>;

attack.createRelease<object, { hits: number }, object>({
    id: 'release', normalAttack: false, period: { type: 'FIXED', ticks: 1 }, applyWay: 'MELEE',
    initialize: state => ({ state, value: {} }),
    prepare: state => ({ state, value: { timing: fixedAttack, data: { hits: 0 } } }),
    output(state, _host, self) {
        self.state.round.data.hits satisfies number;
        // @ts-expect-error a release-only action does not lock any target.
        self.state.round.targets;
        return state;
    },
});

const timedBase = {
    id: 'neutral-timed', normalAttack: false, period: { type: 'FIXED', ticks: 1 } as const, applyWay: 'NONE' as const,
    initialize: (state: State) => ({ state, value: {} }),
    onTrigger(state, _host, self, _action, trigger) {
        self.state.round satisfies { value: number };
        trigger satisfies 'OPEN' | 'CLOSE';
        return state;
    },
} satisfies timed.Program<object, { value: number }, object, 'OPEN' | 'CLOSE'>;
timed.create<object, { value: number }, object, 'OPEN' | 'CLOSE'>({
    ...timedBase, scalePeriod: null,
    prepare: state => ({ state, value: { timing: neutralTiming, round: { value: 1 } } }),
});
const scaledNeutral: timeline.ScaledTiming<'OPEN' | 'CLOSE'> = {
    ...neutralTiming, type: 'SCALED', beginTicks: 0, minScale: 0, maxScale: null,
};
timed.create<object, { value: number }, object, 'OPEN' | 'CLOSE'>({
    ...timedBase, scalePeriod: (_state, host) => actions.resolveAttackPeriod(host),
    prepare: state => ({ state, value: { timing: scaledNeutral, round: { value: 1 } } }),
});
// @ts-expect-error a fixed-only timed action cannot prepare scaled timing without a scale period.
timed.create<object, { value: number }, object, 'OPEN' | 'CLOSE'>({ ...timedBase, scalePeriod: null, prepare: state => ({ state, value: { timing: scaledNeutral, round: { value: 1 } } }) });
// @ts-expect-error the scale period policy is explicit even for fixed-only timing.
timed.create<object, { value: number }, object, 'OPEN' | 'CLOSE'>({ ...timedBase, prepare: state => ({ state, value: { timing: neutralTiming, round: { value: 1 } } }) });

// @ts-expect-error a synchronous cooldown Change accepts static contribution values.
actions.setSpeedContribution({ id: 'dynamic-speed', group: null, value: () => [] });
declare const recoveryOnly: skills.RecoveryRestriction;
// @ts-expect-error a recovery predicate cannot serve as an activation exemption.
({ ...skill.activation!, ignoreRestrictions: [recoveryOnly] }) satisfies NonNullable<typeof skill.activation>;

const layered = {
    id: 'layered',
    group: {
        type: 'STACK', id: 'layered',
        maxCount: 3, maxEffectiveCount: 2, refreshAtMax: true, expirationPolicy: 'DECAY',
    },
    initialize: () => ({ power: 1 }),
    onTick(state, self, previous) {
        previous satisfies effects.Expiration;
        self.stackCount satisfies number;
        return effects.setState(state, effects.ref(self), { power: self.state.power + 1 });
    },
} satisfies effects.StackDefinition<{ power: number }, Unit & Offense>;
const merged = effects.install(battle, owner, layered, effectInitial);
if (merged.value !== null) {
    merged.value.host.get(merged.state)!.offense satisfies Offense['offense'];
    effects.decreaseStack(merged.state, merged.value, 1);
    const commonRef: Ref<effects.Effect> = merged.value;
    // @ts-expect-error a retained Effect may have arrived with a different private definition.
    merged.value.get(merged.state)!.state.power;
    const retained = effects.get(merged.state, commonRef, layered)!;
    retained.stackCount satisfies number;
    retained.state.power satisfies number;
    endLifetime(merged.state, effects.ref(retained), 'CANCELLED');
}

const ordinaryPart: effects.Definition<{}, Unit> = {
    id: 'ordinary-part', group: null, initialize: () => ({}),
};
const offensePart: effects.Definition<{ power: number }, Unit & Offense> = {
    id: 'offense-part', group: null, initialize: () => ({ power: 1 }),
};
const offenseParent: effects.Definition<{}, Unit & Offense> = {
    id: 'offense-parent', group: null, initialize: () => ({}),
};
const composition = effects.composeEffect(offenseParent, [ordinaryPart, offensePart]);
effects.install(battle, owner, composition, effectInitial);
// @ts-expect-error composing a part must not widen the parent's actual host requirement.
effects.composeEffect(ordinaryPart, [offensePart]);
const untypedParent = { id: 'untyped-parent', group: null, initialize: () => ({}) };
// @ts-expect-error an inferred broad host cannot be proven to supply the child's Offense capability.
effects.composeEffect(untypedParent, [offensePart]);
const broadParent: effects.Definition<{}, Lifetime | null> = untypedParent;
// @ts-expect-error an arbitrary or absent host cannot supply a Unit-specific child.
effects.composeEffect(broadParent, [ordinaryPart]);

const position = [0, 0] as const;
const slowable: projectiles.Definition<{ hits: number }, projectiles.Slowable> = {
    id: 'slowable',
    onTick(state, self) {
        const scale = projectiles.resolveMoveScale(self);
        return projectiles.update(state, projectiles.ref(self), {
            position: [scale, 0], state: { hits: self.state.hits + 1 },
        });
    },
};
const shot = { definition: slowable, side: 'ENEMY', position, state: { hits: 0 } } as const;
// @ts-expect-error the callback's instance trait must be assembled at creation.
projectiles.initialize(battle, shot);
const bullet = projectiles.initialize(battle, {
    ...shot, definition: { ...slowable, eliminatable: true }, move: { contributions: [] },
});
const fired = projectiles.add(bullet.state, bullet.value);
const restored = projectiles.ref(projectiles.ref(bullet.value).get(fired)!);
projectiles.remove(fired, restored, 'ELIMINATED');
const ordinaryProjectile = projectiles.initialize(battle, {
    ...shot, definition: { id: 'ordinary' } satisfies projectiles.Definition,
});
const ordinaryBattle = projectiles.add(ordinaryProjectile.state, ordinaryProjectile.value);
// @ts-expect-error the base entity does not declare a movement trait.
ordinaryProjectile.value.move;
// @ts-expect-error a plain reference gives no elimination eligibility.
projectiles.remove(ordinaryBattle, projectiles.ref(ordinaryProjectile.value), 'ELIMINATED');

// Hook keys preserve both the callback contract and its required unit.
const outputKey = key<Hook<{ amount: number }, number>>('output');
const registered = Hooks.empty().set(outputKey, {
    id: 'output', priority: 0, invoke: (state, context, current) => ({ state, value: current + context.amount }),
});
registered.get(outputKey)[0]!.invoke(battle, { amount: 1 }, 0) satisfies { state: State; value: number };
// @ts-expect-error the registration cannot widen the key's callback payload.
Hooks.empty().set(outputKey, { id: 'wrong', priority: 0, invoke: (state, context: { text: string }, current) => ({ state, value: current }) });
const guardHealth = setHook(vitality.lossCommitting, {
    id: 'keep-alive', priority: 0,
    invoke(state, _context, health) {
        return { state, value: { ...health, hp: Math.max(1, health.hp) } };
    },
});
// @ts-expect-error the key's owning capability remains required through Change.
update(battle, ref(bare), guardHealth);
// @ts-expect-error the post-commit key only notifies, so it cannot replace committed health.
Hooks.empty().set(vitality.lossCommitted, { id: 'rewrite', priority: 0, invoke: state => ({ state, value: { hp: 1, minusHp: 0 } }) });
declare const damageRestriction: elemental.DamageRestriction;
// @ts-expect-error a restriction from the damage context cannot be installed in the healing context.
elemental.setRestriction('healingRestrictions', { id: 'wrong-context', group: null, value: damageRestriction });

// Resource phases cannot skip the request facts or undo a one-way transition.
const damage = resource.hp.damage;
const decrease = resource.hp.decrease;
const receiving = Hooks.empty().set(decrease.receiving, {
    id: 'evade', priority: 0, invoke: (state, context, current) => ({ state, value: decrease.cancel(current, 'MISS', context.forbidden) }),
});
declare const receivingContext: resource.hp.decrease.ReceivingContext;
declare const cancelled: resource.hp.decrease.Pending<'MISS', 'CANCELLED'>;
receiving.get(decrease.receiving)[0]!.invoke(battle, receivingContext, cancelled).value.reason satisfies 'MISS';
// @ts-expect-error a later receiver cannot restore a fixed value to NORMAL.
Hooks.empty().set(damage.beforeReceive, { id: 'unfix', priority: 0, invoke: (state, _context, current) => ({ state, value: { ...current, type: 'NORMAL' as const } }) });
// @ts-expect-error a later receiver cannot restore an already cancelled hit, even to FIXED.
Hooks.empty().set(decrease.receiving, { id: 'revive', priority: 0, invoke: (state, _context, current) => ({ state, value: { ...current, type: 'FIXED' as const } }) });
// @ts-expect-error a later receiver cannot replace an established cancellation reason.
Hooks.empty().set(decrease.receiving, { id: 'rewrite', priority: 0, invoke: (state, _context, current) => ({ state, value: current.type === 'CANCELLED' ? { ...current, reason: 'BLOCKED' as const } : current }) });
// @ts-expect-error the sender must explicitly supply this settlement's cancellation permissions.
decrease.cancel(cancelled, 'BLOCKED');
// @ts-expect-error an HP dodge reason is outside EP's cancellation protocol.
resource.ep.damage.cancel({ type: 'NORMAL', amount: 10 }, 'MISS', new Set());
declare const request: resource.hp.damage.Request;
const { killer, ...damageWithoutAttribution } = request;
// @ts-expect-error attribution is explicit even if the output already has a source.
damageWithoutAttribution satisfies resource.hp.damage.Request;
const { applyWay, ...damageWithoutWay } = request;
// @ts-expect-error each damage request declares its way independently of its attack type.
damageWithoutWay satisfies resource.hp.damage.Request;
// @ts-expect-error explicit Unit death needs an attribution decision even without damage.
remove(battle, owner, { reason: 'DEATH' });
declare const result: resource.hp.damage.Outcome;
if (result.type === 'APPLIED') {
    result.killed satisfies boolean;
    // @ts-expect-error resource application precedes the final kill decision.
    result.application.killed;
}

// Independent constructors enforce pairing before heterogeneous storage.
declare const baseInput: Omit<runtime.Input, 'deployment' | 'initialCards' | 'initialUnits' | 'initialEffects'>;
declare const cardUnit: cards.UnitDefinition;
declare const cardDefaults: Omit<cards.Definition<object, 'DEFAULT'>, 'initialize' | 'onTick' | 'policy'>;
const countCard: cards.Definition<{ count: number }, 'QUEUED'> = {
    ...cardDefaults, policy: 'QUEUED',
    supply: { ...cardDefaults.supply, pending: 0 },
    initialize: state => ({ state, value: { count: 0 } }),
    onTick: (state, self) => cards.setState(state, cards.ref(self), { count: self.state.count + 1 }),
};
const nameCard: cards.Definition<{ name: string }, 'UNIQUE'> = {
    ...cardDefaults, policy: 'UNIQUE',
    dp: { ...cardDefaults.dp, increase: true },
    initialize: state => ({ state, value: { name: 'second' } }),
    onTick: (state, self) => cards.setState(state, cards.ref(self), { name: self.state.name }),
};
const countInput = { definition: countCard, unitDefinition: cardUnit };
const builtCard = cards.initialize(battle, countInput);
const countCardRef = cards.ref(builtCard.value);
const exactCard = countCardRef.get(cards.add(builtCard.state, builtCard.value))!;
const cardEffect = {
    id: 'card-effect',
    group: null,
    initialize: () => ({}),
    onTick(state, self) {
        self.ref.host.get(state)!.state.count satisfies number;
        return state;
    },
} satisfies effects.Definition<object, cards.Card<{ count: number }>>;
declare const cardEffectHost: Ref<cards.Card<{ count: number }>>;
effects.install(builtCard.state, cardEffectHost, cardEffect, effectInitial);
// @ts-expect-error a Definition requiring a Card cannot be installed on a Unit.
effects.install(battle, owner, cardEffect, effectInitial);
declare const mixedRef: typeof owner | typeof countCardRef;
mixedRef.get(battle) satisfies typeof armed | typeof exactCard | undefined;
const scopes: readonly Ref<Lifetime>[] = [owner, countCardRef];
endLifetime(battle, owner, { reason: 'SCRIPT' });
// @ts-expect-error a persistent Action does not have its own Lifetime.
const invalidScope: Ref<Lifetime> = actionRef;
// @ts-expect-error Card can be a dependency target but cannot be explicitly ended.
endLifetime(battle, countCardRef, 'SCRIPT');
const enqueued = cards.supply.enqueue(cards.supply.consume(exactCard));
enqueued.state.count satisfies number;
enqueued.supply.pending satisfies number;
for (const card of cards.all(battle)) {
    // @ts-expect-error a heterogeneous query does not prove the card has a queue.
    card.supply.pending;
    if (card.policy === 'QUEUED') {
        card.supply.pending satisfies number;
    } else {
        // @ts-expect-error only queued cards can enqueue pending stock.
        cards.supply.enqueue(card);
    }
}
// @ts-expect-error a deployable unit cannot own Locomotion and Route.
cards.initialize(battle, { ...countInput, unitDefinition: { ...cardUnit, route: routeDefinition.route, locomotion: routeDefinition.locomotion } });
const counter: effects.Definition<{ count: number }, null> = {
    id: 'counter', group: null, initialize: () => ({ count: 0 }),
    onTick: (state, self) => effects.setState(state, effects.ref(self), { count: self.state.count + 1 }),
};
const named: effects.Definition<{ name: string }, null> = {
    id: 'named', group: null, initialize: () => ({ name: 'controller' }),
    onTick: (state, self) => effects.setState(state, effects.ref(self), { name: self.state.name }),
};
const initialCards: runtime.InitialCard[] = [];
initialCards.push(runtime.initialCard(countInput));
initialCards.push(runtime.initialCard({ definition: nameCard, unitDefinition: cardUnit }));
// @ts-expect-error startup must pair the initialized state and Card Definition callbacks.
runtime.initialCard({ ...countInput, definition: { ...countCard, initialize: state => ({ state, value: { count: 'wrong' } }) } });

const initialUnits: runtime.InitialUnit[] = [];
initialUnits.push(runtime.initialUnit(armedInput));
initialUnits.push(runtime.initialUnit(routeInput));
// @ts-expect-error startup must still require Facing's Initial for the selected Unit.
runtime.initialUnit({ ...armedInput, initial: { occupancy: armedInput.initial.occupancy } });

const initialEffects: runtime.InitialEffect[] = [];
const { expiration, enabled, resistable } = effectInitial;
initialEffects.push(runtime.initialEffect({ definition: counter, expiration, enabled, resistable }));
initialEffects.push(runtime.initialEffect({ definition: named, expiration, enabled, resistable }));
const wrongEffect = { ...counter, initialize: () => ({ name: 'wrong' }) };
// @ts-expect-error startup must preserve initializer and callback pairing before aggregation.
runtime.initialEffect({ definition: wrongEffect, expiration, enabled, resistable });

const startup: runtime.Input = {
    ...baseInput,
    deployment: { costCeiling: 99, dp: { initial: 0, min: 0, max: 99, recoveryInterval: null }, slot: { limit: null } },
    initialCards,
    initialUnits,
    initialEffects,
};
runtime.initialize(startup);

// Content events use explicit typed keys, while Battle stores a heterogeneous erased event list.
type CuePayload = { readonly unitId: number; readonly charges: number };
const cueKey = runtime.defineEvent<CuePayload>('test/cue');
const textKey = runtime.defineEvent<{ readonly text: string }>('test/cue');
cueKey satisfies runtime.ContentEventKey<CuePayload>;
const cueState = runtime.emitEvent(battle, cueKey, { unitId: 0, charges: 2 });
runtime.emitEvent(cueState, textKey, { text: 'second key' });
// @ts-expect-error the key alone determines the payload type.
runtime.emitEvent(battle, cueKey, { unitId: 0, charges: 'wrong' });
// @ts-expect-error all fields declared in the payload are required.
runtime.emitEvent(battle, cueKey, { unitId: 0 });
// @ts-expect-error differently typed keys cannot be interchanged.
runtime.emitEvent(battle, textKey, { unitId: 0, charges: 2 });
// @ts-expect-error widening the payload parameter would let emission bypass its actual contract.
const erasedKey: runtime.ContentEventKey<object> = cueKey;
// @ts-expect-error primitive payloads are not Content Event objects.
runtime.defineEvent<number>('not-an-object');
// @ts-expect-error a diagnostic name is not a typed key identity.
runtime.emitEvent(battle, { id: 'test/cue' }, { unitId: 0, charges: 2 });
// @ts-expect-error custom output cannot be constructed through a bare Event literal.
runtime.appendEvents(battle, [{ type: 'CONTENT', key: cueKey, tick: battle.tick, payload: { unitId: 0, charges: 2 } }]);
// @ts-expect-error an unvalidated payload cannot be smuggled into the erased Event list.
runtime.appendEvents(battle, [{ type: 'CONTENT', key: cueKey, tick: battle.tick, payload: { text: 'wrong' } }]);
// @ts-expect-error a Content id does not extend the standard event discriminants.
runtime.appendEvents(battle, [{ type: 'test/cue', tick: battle.tick }]);
runtime.appendEvents(battle, [{ type: 'DAMAGE', targetUnitId: 0, tick: battle.tick, amount: 1, damageType: 'TRUE' }]);

for (const event of cueState.events) {
    if (runtime.isContentEvent(event, cueKey)) {
        event satisfies runtime.TypedContentEvent<CuePayload>;
        event.payload.charges satisfies number;
        event.key satisfies runtime.ContentEventKey<CuePayload>;
        // @ts-expect-error the matching key cannot expose another key's payload fields.
        event.payload.text;
    } else if (runtime.isContentEvent(event, textKey)) {
        event.payload.text satisfies string;
    }
    // Standard event discrimination continues to work alongside erased Content events.
    switch (event.type) {
        case 'DAMAGE':
            event.targetUnitId satisfies number;
            event.amount satisfies number;
            // @ts-expect-error standard damage has no custom payload.
            event.payload;
            break;
        case 'CONTENT':
            event satisfies runtime.ContentEvent;
            event.payload satisfies unknown;
            event.key.id satisfies string;
            // @ts-expect-error the discriminator alone does not recover the payload.
            event.payload.charges;
            // @ts-expect-error the erased key alone cannot emit a typed event.
            runtime.emitEvent(battle, event.key, event.payload);
            break;
    }
}
// Trigger is an explicit scheduling policy; there is no independent override.
'MANUAL' satisfies skills.Trigger;
'PASSIVE' satisfies skills.Trigger;
'AUTO' satisfies skills.Trigger;
'CONTENT' satisfies skills.Trigger;
// @ts-expect-error schedule is selected by the trigger itself.
({ ...skill.activation!, trigger: 'MANUAL', autoSchedule: 'CONTENT' }) satisfies NonNullable<typeof skill.activation>;
// @ts-expect-error unknown scheduling policy.
'TICK' satisfies skills.Trigger;

const livingRanged = allUnits(battle).filter(ranges.hasRange).filter(vitality.living).find(() => true)!;
livingRanged.vitality.health.hp satisfies number;
livingRanged.range.tiles satisfies readonly TilePosition[];

// Damage requests still require explicit causal and output facts; only neutral policies are supplied.
const damageInput = {
    source: owner, target: ref(livingRanged), applyWay: 'RANGED',
    parameters: { type: 'PHYSICAL', attack: { power: 100 }, penetration: { fixed: 10 } },
} satisfies resource.hp.damage.RequestInput;
damage.createRequest(damageInput) satisfies resource.hp.damage.Request;
damage.createRequest({
    ...damageInput, killer: null, attackType: 'BUFF', nature: 'LOSS', hitRecovery: false,
    parameters: { type: 'TRUE', attack: { power: 0, multiplier: 0, addition: 0 } },
}) satisfies resource.hp.damage.Request;
const { source: _requestSource, ...missingSource } = damageInput;
// @ts-expect-error source must be explicitly supplied even when null.
damage.createRequest(missingSource);
const { applyWay: _requestWay, ...missingWay } = damageInput;
// @ts-expect-error output way must be explicit.
damage.createRequest(missingWay);
// @ts-expect-error power cannot be supplied by a default.
damage.createRequest({ ...damageInput, parameters: { type: 'ARTS', attack: { multiplier: 1 } } });
// @ts-expect-error true damage has no penetration parameters.
damage.createRequest({ ...damageInput, parameters: { type: 'TRUE', attack: { power: 100 }, penetration: { fixed: 10 } } });
// @ts-expect-error the target must carry proof of Vitality.
damage.createRequest({ ...damageInput, target: ref(bare) });
`;
    const options = {
        noEmit: true,
        strict: true,
        exactOptionalPropertyTypes: true,
        noUncheckedIndexedAccess: true,
        skipLibCheck: true,
        types: [],
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.NodeNext,
        moduleResolution: ts.ModuleResolutionKind.NodeNext,
    };
    const host = ts.createCompilerHost(options);
    const read = host.getSourceFile.bind(host);
    host.getSourceFile = (name, version, ...rest) =>
        name === file
            ? ts.createSourceFile(name, source, version, true)
            : read(name, version, ...rest);
    const program = ts.createProgram([file], options, host);
    assert.deepEqual(
        ts
            .getPreEmitDiagnostics(program)
            .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n")),
        [],
    );
});

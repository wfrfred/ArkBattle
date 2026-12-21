import { readBindingTable } from "./local-assets.mjs";

const directions = ["UP", "RIGHT", "DOWN", "LEFT"];
const directionSources = {
    L_OR_R: "HORIZONTAL",
    U_OR_D: "VERTICAL",
    FOUR_DIR: "DEPLOYMENT",
    FOUR_DIR_FIXED: "DEPLOYMENT",
    UD_OR_LR: "DEPLOYMENT",
};

function table(entries) {
    const pairs = entries.filter(([, value]) => value !== undefined);
    return pairs.length ? Object.fromEntries(pairs) : undefined;
}

function compact(fields) {
    return table(Object.entries(fields));
}

function collect(entries, select) {
    if (!entries) return;
    const result = entries.flatMap(select);
    return result.length ? result : undefined;
}

function compileUnit(unit, animation, select, generic) {
    function castOption(option) {
        const {
            prefab,
            direction,
            slots,
            startEvent,
            endEvent,
            oneshot,
            useFourDirectionalFace,
            ...conditions
        } = option;
        if (Object.keys(conditions).length || typeof oneshot !== "boolean") return [];
        if (startEvent !== "ON_CAST_START" && startEvent !== "ON_SPELL_ON") return [];
        if (endEvent !== "ON_CAST_END") return [];

        function bind(key, slot) {
            const effect = key && select(key);
            if (!effect || (useFourDirectionalFace && effect.mount.rotate !== "FOUR_DIRECTION"))
                return [];
            return [{ ...effect, startEvent, oneshot, ...(slot && { slot }) }];
        }

        if (!direction) return bind(prefab);
        const source = directionSources[direction];
        if (!source) return [];
        return directions.flatMap((facing, i) => bind(slots[i], { source, facing }));
    }

    function cast(ability) {
        return collect(ability?.effects, (row) => {
            if (row.component && row.component !== "MultiHitUberEffectEmitter") return [];
            if (row.convertCastEndToAttachFinish || row.activeMode != null) {
                return [];
            }
            return (row.cast ?? []).flatMap(castOption);
        });
    }

    function hit(ability) {
        function bind({ prefab, oneshot, endEvent, onlyOnce, ...conditions }, group) {
            if (Object.keys(conditions).length || typeof oneshot !== "boolean") return [];
            if (endEvent !== "ON_CAST_END" || generic.has(prefab)) return [];
            const effect = select(prefab);
            return effect ? [compact({ ...effect, oneshot, onlyOnce, group })] : [];
        }
        return collect(ability?.effects, (row) => {
            if (row.activeMode != null) return [];
            return [
                ...(row.hit ?? []).flatMap((option) => bind(option)),
                ...(row.hitGroups ?? []).flatMap((options, group) =>
                    options.flatMap((option) => bind(option, group)),
                ),
            ];
        });
    }

    function attackHits(ability) {
        if (ability?.group !== "AbilityRandomGroup") return hit(ability);
        // A shorter strike may share the opening hits of a longer one.
        const branches = ability.children.map((child) => hit(child) ?? []);
        const longest = branches.reduce((a, b) => (a.length >= b.length ? a : b), []);
        if (
            longest.length &&
            branches.every(
                (branch) =>
                    branch.length &&
                    branch.every(
                        (effect, i) =>
                            effect.prefab === longest[i].prefab &&
                            (effect.group ?? 0) === (longest[i].group ?? 0) &&
                            effect.oneshot === longest[i].oneshot &&
                            effect.onlyOnce === longest[i].onlyOnce,
                    ),
            )
        )
            return longest;
    }

    function ability(data) {
        return compact({ cast: cast(data), hit: attackHits(data) });
    }

    function actions(entries) {
        return table(Object.entries(entries ?? {}).map(([id, data]) => [id, ability(data) ?? {}]));
    }

    function mode(data) {
        const { attack, combat } = data;
        const melee = combat?.group === "AbilityRandomGroup" ? combat.children : [combat];
        return compact({
            attack: ability(attack),
            combat: collect(melee, (child) => {
                const effects = hit(child);
                return effects ? [effects] : [];
            }),
            actions: actions(data.actions ?? attack?.byAction),
            variants: actions(data.variants ?? attack?.byVariant),
        });
    }

    function ownerBuffs(row, field) {
        return (row.buffs ?? []).flatMap((buff) => {
            if (buff.source !== "overrideEffectKey" || !buff.field.startsWith(field + "["))
                return [];
            return select(buff.prefab) ?? [];
        });
    }

    function sustainedEffects(ability, wrapped = false) {
        const effects = (ability.effects ?? []).flatMap((row) => {
            if (
                row.component === "BuffDuringSkill" ||
                (row.component === "ActiveBuffAbility" && !row.hasSelector) ||
                (row.component === "PassiveBuffAbility" && wrapped)
            ) {
                return ownerBuffs(row, "_buffs");
            }
            if (!row.component?.endsWith("AuraAbility")) return [];
            // Aura effects and passive buffs belong to the caster. _buffs belong to recipients.
            return [
                ...(row.aura ?? []).flatMap((prefab) => select(prefab) ?? []),
                ...ownerBuffs(row, "_passiveBuffs"),
            ];
        });
        const wrapper = ability.group === "ActiveAbilityWrapper";
        if (wrapper || ability.group === "AbilityParallelGroup") {
            for (const child of ability.children) {
                if (!child.trigger) effects.push(...sustainedEffects(child, wrapped || wrapper));
            }
        }
        return effects;
    }

    function skill(id, data) {
        const pose = animation?.poses?.skills?.[id];
        const program = animation?.animations?.skills?.[id];
        const replacement = program?.attack !== undefined;
        const sustained = sustainedEffects(data);
        const variants = data.children?.filter((child) => child.variant);
        const healing = data.nodes?.find((entry) => entry.node === "Heal");
        const strike =
            data.group === "AbilityParallelGroup"
                ? data.children.find((child) => child.node === "Attack" && !child.trigger)
                : undefined;
        return compact({
            pose: pose && compact(pose),
            attack: replacement ? (ability(strike ?? data) ?? {}) : undefined,
            actions: actions(data.actions),
            variants: table((variants ?? []).map((child) => [child.variant, ability(child)])),
            cast: replacement ? undefined : cast(data),
            hit: replacement ? undefined : hit(data),
            healing: healing ? (hit(healing) ?? []) : undefined,
            sustained: sustained.length ? sustained : undefined,
        });
    }

    return compact({
        default: unit.default,
        start: unit.start && select(unit.start),
        dead: unit.dead === "common_empty" ? null : unit.dead && select(unit.dead),
        modes: table(Object.entries(unit.modes ?? {}).map(([key, data]) => [key, mode(data)])),
        skills: table(Object.entries(unit.skills ?? {}).map(([id, data]) => [id, skill(id, data)])),
    });
}

export function compileFxBindings(bindingsRoot, selectPrefab, generic = new Set()) {
    const bindings = new Map();
    const mounts = readBindingTable(bindingsRoot, "fx-bindings/mounts.json");
    if (!mounts) return bindings;
    const animations = readBindingTable(bindingsRoot, "spine-bindings/operators.json");
    function select(prefab) {
        const mount = mounts[prefab];
        if (mount && mount.spawn !== "CAMERA" && selectPrefab(prefab)) {
            return { prefab, mount };
        }
    }
    for (const group of ["operators", "enemies"]) {
        const units = readBindingTable(bindingsRoot, `fx-bindings/${group}.json`);
        for (const [id, unit] of Object.entries(units ?? {})) {
            if (!/^[a-z0-9_]+$/i.test(id)) continue;
            let available = unit.dead === "common_empty";
            const binding = compileUnit(
                unit,
                animations?.[id],
                (prefab) => {
                    const effect = select(prefab);
                    if (effect) available = true;
                    return effect;
                },
                generic,
            );
            if (available) bindings.set(`bindings/${id}.json`, binding);
        }
    }
    return bindings;
}

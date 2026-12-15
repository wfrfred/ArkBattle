import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { OperatorOption, OperatorSelection } from "./catalog.js";
import { Artwork } from "./Artwork.js";
import { catalog } from "./operators.js";
import {
    adjust,
    moduleLock,
    phases,
    rank,
    requirement,
    skillLimit,
    stages,
} from "./roster-options.js";
import "./roster.css";

interface RosterProps {
    squad: readonly OperatorSelection[];
    apply: (squad: readonly OperatorSelection[]) => Promise<void>;
    cancel: () => void;
    random: () => readonly OperatorSelection[];
}

const options = new Map(catalog.map((option) => [option.id, option]));
const professions = [...new Set(catalog.map((option) => option.profession))];
const sharedNames = new Set(
    catalog
        .filter((entry) =>
            catalog.some((other) => other.id !== entry.id && other.name === entry.name),
        )
        .map((entry) => entry.name),
);
const potentials = [1, 2, 3, 4, 5, 6] as const;
const elites = [0, 1, 2] as const;
const trustValues = Array.from({ length: 201 }, (_, i) => i);

function Portrait({ selection }: { selection: OperatorSelection }) {
    return (
        <span class="roster-portrait" aria-hidden="true">
            <Artwork kind="avatar" id={selection.id} elite={selection.elite} />
            <Artwork kind="profession" id={selection.id} />
        </span>
    );
}

function Field<T extends number>({
    label,
    value,
    values,
    change,
    format = String,
    lock,
}: {
    label: string;
    value: T;
    values: readonly T[];
    change: (value: T) => void;
    format?: (value: T) => string;
    lock?: (value: T) => string;
}) {
    return (
        <label>
            {label}
            <select
                value={value}
                disabled={!values.length}
                onChange={(event) => {
                    change(values[event.currentTarget.selectedIndex]!);
                }}
            >
                {!values.length && <option>—</option>}
                {values.map((item) => {
                    const reason = lock?.(item);
                    return (
                        <option value={item} disabled={!!reason}>
                            {format(item)}
                            {reason && ` · ${reason}`}
                        </option>
                    );
                })}
            </select>
        </label>
    );
}

function Configuration({
    option,
    selection,
    change,
}: {
    option: OperatorOption;
    selection: OperatorSelection;
    change: (next: OperatorSelection) => void;
}) {
    const skill = option.skills[selection.skillIndex]!;
    const limit = skillLimit(option, selection);
    const item = option.modules.find((entry) => entry.id === selection.module?.id);
    const locked = option.modules.filter((entry) => moduleLock(entry, selection));
    return (
        <>
            <div class="roster-fields">
                <Field
                    label="精英化"
                    value={selection.elite}
                    values={elites.slice(0, option.maxLevels.length)}
                    format={(elite) => phases[elite]}
                    change={(elite) => {
                        change({ ...selection, elite });
                    }}
                />
                <Field
                    label="等级"
                    value={selection.level}
                    values={Array.from(
                        { length: option.maxLevels[selection.elite]! },
                        (_, i) => i + 1,
                    )}
                    change={(level) => {
                        change({ ...selection, level });
                    }}
                />
                <Field
                    label="潜能"
                    value={selection.potential}
                    values={potentials.slice(0, option.maxPotential)}
                    change={(potential) => {
                        change({ ...selection, potential });
                    }}
                />
                <Field
                    label="信赖"
                    value={selection.trust}
                    values={trustValues}
                    format={(value) => `${value}%`}
                    change={(trust) => {
                        change({ ...selection, trust });
                    }}
                />
            </div>
            <div class="roster-skills" role="group" aria-label="携带技能">
                携带技能
                {option.skills.map((entry, skillIndex) => {
                    const reason = requirement(entry.unlock, selection);
                    return (
                        <label key={entry.id}>
                            <Artwork kind="skill" id={entry.id} />
                            <b>S{skillIndex + 1}</b>
                            <strong>{entry.name}</strong>
                            {reason && <small>{reason}</small>}
                            <input
                                type="radio"
                                name="roster-skill"
                                disabled={!!reason}
                                checked={selection.skillIndex === skillIndex}
                                onChange={() => {
                                    change({ ...selection, skillIndex });
                                }}
                            />
                        </label>
                    );
                })}
            </div>
            <div class="roster-fields roster-gear">
                <Field
                    label="技能等级"
                    value={selection.skillLevel}
                    values={skill.levels.map((_, i) => i + 1)}
                    format={rank}
                    lock={(value) =>
                        value > limit ? requirement(skill.levels[limit]!, selection) : ""
                    }
                    change={(skillLevel) => {
                        change({ ...selection, skillLevel });
                    }}
                />
                <label>
                    模组
                    <span class="roster-module">
                        {item && <Artwork kind="module" id={item.id} />}
                        <select
                            disabled={!option.modules.length}
                            value={item?.id ?? ""}
                            onChange={(event) => {
                                const id = event.currentTarget.value;
                                change({
                                    ...selection,
                                    module: id ? { id, level: selection.module?.level ?? 1 } : null,
                                });
                            }}
                        >
                            <option value="">无模组</option>
                            {option.modules.map((entry) => {
                                const reason = moduleLock(entry, selection);
                                return (
                                    <option key={entry.id} value={entry.id} disabled={!!reason}>
                                        {entry.type} · {entry.name}
                                        {reason && `（${reason}）`}
                                    </option>
                                );
                            })}
                        </select>
                    </span>
                </label>
                <Field
                    label="阶段"
                    value={selection.module?.level ?? 1}
                    values={item ? stages.slice(0, item.trust.length) : []}
                    lock={(level) => moduleLock(item!, selection, level)}
                    change={(level) => {
                        change({ ...selection, module: { id: item!.id, level } });
                    }}
                />
            </div>
            {locked.length > 0 && (
                <div>
                    {locked.map((entry) => (
                        <div key={entry.id}>
                            {entry.type} · {entry.name} · {moduleLock(entry, selection)}
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}

function drafts(squad: readonly OperatorSelection[]) {
    return new Map(squad.map((selection) => [selection.id, selection]));
}

export function Roster({ squad, apply, cancel, random }: RosterProps) {
    const dialog = useRef<HTMLDialogElement>(null);
    const editor = useRef<HTMLElement>(null);
    const shuffleButton = useRef<HTMLButtonElement>(null);
    const search = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState("");
    const [profession, setProfession] = useState("");
    const [members, setMembers] = useState(() => squad.map((entry) => entry.id));
    const [edits, setEdits] = useState(() => drafts(squad));
    const [active, setActive] = useState(members[0] ?? catalog[0]!.id);
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const option = options.get(active)!;
    const selection = edits.get(active) ?? option.initial;
    const included = members.includes(active);
    const terms = query.trim().toLowerCase().split(/\s+/);
    const filtered = catalog.filter((entry) => {
        const text = [entry.name, entry.profession, entry.branch, entry.id].join(" ").toLowerCase();
        return (
            (!profession || entry.profession === profession) &&
            terms.every((term) => text.includes(term))
        );
    });

    useLayoutEffect(() => {
        const element = dialog.current!;
        element.showModal();
        search.current?.focus();
        return () => {
            element.close();
        };
    }, []);

    function inspect(id: string) {
        setActive(id);
        setNotice("");
        editor.current?.focus();
        editor.current?.scrollTo(0, 0);
    }

    function toggle(id: string) {
        setMembers(
            members.includes(id) ? members.filter((value) => value !== id) : [...members, id],
        );
        setError("");
    }

    function change(next: OperatorSelection) {
        const result = adjust(option, next);
        setEdits(new Map(edits).set(active, result.selection));
        setNotice(result.message);
        setError("");
    }

    function shuffle() {
        const next = random();
        setMembers(next.map((entry) => entry.id));
        setEdits(drafts(next));
        setError("");
        inspect(next[0]?.id ?? active);
    }

    async function save() {
        setSaving(true);
        setError("");
        try {
            await apply(members.map((id) => edits.get(id) ?? options.get(id)!.initial));
        } catch (cause) {
            setError((cause instanceof Error ? cause.message : String(cause)) || "应用编队失败");
        } finally {
            setSaving(false);
        }
    }

    return (
        <dialog
            class="roster"
            ref={dialog}
            aria-labelledby="roster-heading"
            onCancel={(event) => {
                event.preventDefault();
                if (!saving) {
                    cancel();
                }
            }}
        >
            <fieldset disabled={saving}>
                <header>
                    <h2 id="roster-heading">选择干员</h2>
                    <span>{catalog.length} 个可选条目</span>
                    <button onClick={cancel}>取消</button>
                    <button
                        class="roster-apply"
                        disabled={!members.length}
                        onClick={() => void save()}
                    >
                        {saving ? "应用中…" : "应用并返回布阵"}
                    </button>
                </header>
                {error && <div role="alert">{error}</div>}
                <div class="roster-main">
                    <section class="roster-pool" aria-label="候选干员">
                        <div class="roster-filter">
                            <input
                                type="search"
                                ref={search}
                                aria-label="搜索干员、职业或分支"
                                placeholder="搜索干员、职业或分支"
                                value={query}
                                onInput={(event) => {
                                    setQuery(event.currentTarget.value);
                                }}
                            />
                            <select
                                aria-label="职业"
                                value={profession}
                                onChange={(event) => {
                                    setProfession(event.currentTarget.value);
                                }}
                            >
                                <option value="">全部职业</option>
                                {professions.map((name) => (
                                    <option key={name}>{name}</option>
                                ))}
                            </select>
                        </div>
                        <button class="roster-skip" onClick={() => shuffleButton.current?.focus()}>
                            跳至当前编队
                        </button>
                        <div class="roster-grid" key={profession + query}>
                            {filtered.map((entry) => {
                                const selected = members.includes(entry.id);
                                const title = `${entry.name} · ${entry.profession} / ${entry.branch}`;
                                return (
                                    <div
                                        key={entry.id}
                                        class="roster-card"
                                        data-member={selected}
                                        data-active={entry.id === active}
                                    >
                                        <button
                                            aria-label={`配置${title}`}
                                            title={title}
                                            onClick={() => {
                                                inspect(entry.id);
                                            }}
                                        >
                                            <Portrait
                                                selection={edits.get(entry.id) ?? entry.initial}
                                            />
                                            <strong>{entry.name}</strong>
                                            <span>
                                                {entry.profession} · {entry.branch}
                                            </span>
                                            <small>
                                                {selected && <b>已编入</b>}
                                                {entry.rarity} 星
                                            </small>
                                        </button>
                                        <button
                                            aria-label={`${selected ? "移出" : "编入"}${title}`}
                                            onClick={() => {
                                                toggle(entry.id);
                                            }}
                                        >
                                            {selected ? "−" : "+"}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                        <div role="status">
                            {filtered.length
                                ? `匹配 ${filtered.length} 人`
                                : "没有匹配的干员，请更换关键词或职业"}
                        </div>
                    </section>
                    <section
                        class="roster-editor"
                        aria-labelledby="roster-name"
                        ref={editor}
                        tabIndex={-1}
                    >
                        <header>
                            <h2 id="roster-name">{option.name}</h2>
                            <Artwork kind="branch" id={active} />
                            <span>
                                {option.profession} / {option.branch}
                            </span>
                            <button
                                class={included ? "roster-remove" : ""}
                                onClick={() => {
                                    toggle(active);
                                }}
                            >
                                {included ? "移出编队" : "编入队伍"}
                            </button>
                        </header>
                        <Configuration option={option} selection={selection} change={change} />
                        <div role="status">{notice}</div>
                        <footer>
                            {included ? "调整配置会保留合法站位" : "编入后才会应用此配置"}
                            <button
                                onClick={() => {
                                    change(option.initial);
                                }}
                            >
                                恢复默认
                            </button>
                        </footer>
                        <button class="roster-back" onClick={() => search.current?.focus()}>
                            返回搜索
                        </button>
                    </section>
                </div>
                <section class="roster-squad" aria-label="当前编队">
                    <header>
                        <strong>当前编队 · {members.length} 人</strong>
                        <button ref={shuffleButton} onClick={shuffle}>
                            随机组队
                        </button>
                    </header>
                    <div>
                        {!members.length && "请至少编入一名干员"}
                        {members.map((id) => {
                            const entry = options.get(id)!;
                            const current = edits.get(id) ?? entry.initial;
                            const item = entry.modules.find(
                                (module) => module.id === current.module?.id,
                            );
                            return (
                                <button
                                    key={id}
                                    data-active={id === active}
                                    onClick={() => {
                                        inspect(id);
                                    }}
                                    title={`${entry.name} · ${entry.profession}`}
                                >
                                    <Portrait selection={current} />
                                    <strong>
                                        {entry.name}
                                        {sharedNames.has(entry.name) && (
                                            <small> · {entry.profession}</small>
                                        )}
                                    </strong>
                                    <small>
                                        S{current.skillIndex + 1} {rank(current.skillLevel)}{" "}
                                        {item && `${item.type}${current.module!.level}`}
                                    </small>
                                </button>
                            );
                        })}
                    </div>
                </section>
            </fieldset>
        </dialog>
    );
}

import { Artwork } from "../Artwork.js";
import { operators, type Offer } from "./session.js";

export const numerals = ["", "I", "II", "III", "IV", "V", "VI"];

export function nameOf(offer: Offer): string {
    return "operatorId" in offer ? operators.get(offer.operatorId)!.name : offer.name;
}

export function Price({ value }: { value: number }) {
    return <span class="shop-price">{value}</span>;
}

interface GoodsProps {
    readonly offer: Offer;
    readonly frozen: boolean;
    readonly blocked: string | null;
    readonly inspect: () => void;
    readonly buy: () => void;
}

export function Goods({ offer, frozen, blocked, inspect, buy }: GoodsProps) {
    const name = nameOf(offer);
    return (
        <div class={`shop-goods tier-${offer.tier}`}>
            <button
                class="shop-buy"
                aria-label={`购买 ${name}，${offer.tier} 阶，${offer.price} 资金`}
                aria-disabled={blocked !== null}
                onClick={buy}
                onContextMenu={(event) => {
                    event.preventDefault();
                    inspect();
                }}
            >
                <span class="shop-image">
                    {"operatorId" in offer ? (
                        <>
                            <Artwork
                                kind="professionMark"
                                id={offer.operatorId}
                                class="shop-watermark"
                            />
                            <Artwork kind="portrait" id={offer.operatorId} class="shop-portrait" />
                        </>
                    ) : (
                        <Artwork kind="item" id={offer.iconId} class="shop-item" />
                    )}
                </span>
                <span class="shop-tier">{numerals[offer.tier]}</span>
                <Price value={offer.price} />
                {"operatorId" in offer && (
                    <span class="shop-bonds">
                        {offer.bonds.map((bond) => (
                            <span key={bond.id}>
                                <Artwork kind="bond" id={bond.id} />
                                {bond.name}
                            </span>
                        ))}
                    </span>
                )}
                <span class="shop-label">
                    {"operatorId" in offer ? (
                        <Artwork kind="professionMark" id={offer.operatorId} />
                    ) : (
                        <Artwork kind="theme" id="icon_item" />
                    )}
                    <strong>{name}</strong>
                </span>
                {frozen && (
                    <span class="shop-ice">
                        <Artwork kind="shop" id="shopCard/ice_matte" />
                        <Artwork kind="theme" id="frozen_icon" />
                    </span>
                )}
            </button>
            <button class="shop-info" aria-label={`查看 ${name}`} onClick={inspect}>
                i
            </button>
        </div>
    );
}

export function Details({ offer, close }: { offer: Offer; close: () => void }) {
    const operator = "operatorId" in offer ? operators.get(offer.operatorId)! : null;
    return (
        <aside class={`shop-details tier-${offer.tier}`}>
            <header>
                <strong>{nameOf(offer)}</strong>
                {"operatorId" in offer && operator ? (
                    <>
                        <span>
                            {operator.profession} · {operator.branch}
                        </span>
                        <Artwork kind="skill" id={operator.skills[offer.skillIndex]!.id} />
                        <span>
                            S{offer.skillIndex + 1} {operator.skills[offer.skillIndex]!.name}
                        </span>
                    </>
                ) : (
                    <span>装备</span>
                )}
                <button aria-label="关闭详情" onClick={close}>
                    ×
                </button>
            </header>
            <p>{offer.description}</p>
            <small>图鉴预览 · 驻守特质、盟约和装备加成暂未生效</small>
        </aside>
    );
}

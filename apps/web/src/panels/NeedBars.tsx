import { level, NEED_IDS, needWord, type NeedId, type Needs } from "../office-model/index.ts";

const LABELS: Readonly<Record<NeedId, string>> = {
  energy: "Energy",
  coffee: "Coffee",
  hunger: "Hunger",
  fun: "Fun",
  company: "Company",
};
const label = (id: NeedId): string => {
  // eslint-disable-next-line security/detect-object-injection -- id is one of the five fixed NeedIds
  return LABELS[id];
};

/**
 * An agent's five needs as small labelled bars. A real `<meter>` per need, so screen readers hear "Coffee:
 * low" and keyboards need nothing extra; the colour is never the only signal.
 */
export function NeedBars({ needs }: { readonly needs: Needs }) {
  return (
    <div className="need-bars">
      {NEED_IDS.map((id) => {
        const value = level(needs, id);
        return (
          <label key={id}>
            <span>{label(id)}</span>
            <meter
              min={0}
              max={1}
              low={0.34}
              high={0.75}
              optimum={1}
              value={value}
              aria-valuetext={`${label(id)}: ${needWord(value)}`}
            />
          </label>
        );
      })}
    </div>
  );
}

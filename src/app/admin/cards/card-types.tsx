// The kinds of collector card (Joker, Queen, Rabbit…), shared by every event's deck: a new type
// is added here, and a type's design is updated by giving it its picture.
import { removeCardType, saveCardType } from "@/app/actions/admin/cards";
import { AdminForm } from "@/components/admin-form";
import { CheckField, ImagesField, Section, TextField } from "@/components/admin-ui";
import { CardFace } from "@/components/card-face";
import type { CardType } from "@/lib/cards";

const small = "[&_button]:h-8 [&_button]:px-3 [&_button]:text-xs";

function Fields({ type }: { type?: CardType }) {
  return (
    <>
      <div className="grid grid-cols-3 gap-3">
        <TextField label="Name" name="name" required maxLength={40} defaultValue={type?.name} placeholder="Joker" />
        <TextField label="Corner mark" name="corner" required maxLength={12} defaultValue={type?.corner} placeholder="JOKER" />
        <TextField label="Stand-in mark" name="face" required maxLength={4} defaultValue={type?.face} placeholder="🎩" />
      </div>
      <ImagesField label={type?.image ? "Replace the design" : "The card's design"} name="image" multiple={false} />
      <CheckField label="Plays the Joker's game (two minutes: keep it for VIP access, or take a $20 gift card)" name="isJoker" defaultChecked={type?.isJoker} />
    </>
  );
}

export function CardTypes({ types }: { types: (CardType & { cards: number })[] }) {
  return (
    <Section title="Card types">
      <ul className="space-y-4">
        {types.map((t) => (
          <li key={t.id} className="flex gap-4 rounded-md border border-line p-4">
            <span className="w-16 shrink-0"><CardFace type={t} /></span>
            <div className="min-w-0 flex-1 space-y-3">
              <p className="text-xs text-muted">{t.cards} card{t.cards === 1 ? "" : "s"} in the decks</p>
              <AdminForm action={saveCardType} submit="Save" variant="outline" className={`space-y-3 ${small}`}>
                <input type="hidden" name="id" value={t.id} />
                <Fields type={t} />
              </AdminForm>
              {t.cards === 0 && (
                <AdminForm action={removeCardType} submit="Remove the type" variant="outline" className={small}>
                  <input type="hidden" name="id" value={t.id} />
                </AdminForm>
              )}
            </div>
          </li>
        ))}
      </ul>
      <AdminForm action={saveCardType} submit="Add the card type" variant="outline">
        <p className="text-sm font-semibold">New card type</p>
        <Fields />
      </AdminForm>
    </Section>
  );
}

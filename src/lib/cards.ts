// A kind of collector card (card_types): added and redesigned in the admin panel. Until a type
// has its picture, its face and corner marks stand in for the printed design.
export type CardType = { id: string; name: string; corner: string; face: string; image: string | null; isJoker: boolean };

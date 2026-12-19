import { Dialog } from "./Dialog.jsx";
/** @param {{onClose:()=>void}} props */
export function Help({ onClose }) {
  return (
    <Dialog id="instructions" title="Suunnistusohjeet" onClose={onClose} back="SULJE">
      <p>Ajanotto alkaa 5 sekunnin lähtölaskennan jälkeen.</p>
      <p>
        Ohjaus: <strong>W</strong> eteen, <strong>S</strong> taakse, <strong>A</strong>{" "}
        vasemmalle ja <strong>D</strong> oikealle. Voit liikkua myös nuolinäppäimillä.
      </p>
      <p>
        Pidä hiiren painiketta pohjassa ja liikuta samalla hiirtä kääntääksesi katsetta.
      </p>
      <p>
        Kosketusnäytöllä juokset pitämällä sormea pelialueella. Ohjaa katsetta
        liu’uttamalla sormea.
      </p>
      <p>Katso alas nähdäksesi kartan.</p>
      <p>
        Leimaus tapahtuu automaattisesti, kun käyt riittävän lähellä seuraavaa
        rastilippua.
      </p>
    </Dialog>
  );
}

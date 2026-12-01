# Gummisnodd

En klassisk skolgårdslek för barn 4–7 år. En boll studsar ner mot gummisnodden
som två par ben håller: **i samma ögonblick bollen slår i snodden ska fötterna
stå in i bandet eller utanför det** — in eller ut, i takt, medan snodden höjs
från anklarna till benen och till sist knäna. Inget kan förloras: en missad takt
vickar bara till och samma steg kommer igen.

Live: https://gummisnodd.shipholm.dev

## Vad som finns i mappen

| Fil | Vad den är |
| --- | --- |
| `index.html` | hela skalet (canvas, manifest, service worker, röstscripten) |
| `app.js` | spelet: layout, takt, ritning, inmatning, testkrok `window.__gn` |
| `kotten.js` | figuren Kotten (KOTTEN.draw / KOTTEN.drawAtFeet), kopierad från `spel/kulaihalet/` |
| `sma-ljud.js` | tyst pet när ett tryck inte låter något annat |
| `ljud/roster.txt` | meningarna appen säger (12 rader) |
| `ljud/gummisnodd-NN.mp3` | röstfilerna från Shipholms `speak` (röst `omni`, fart 0.9) |
| `ljud/lines.js` | `window.__ROST = { mening: id }` |
| `ljud/rosten.js` | uppspelningen (pool, upplåsning vid första tryck, abort-omförsök) |
| `larare.html` | lärarsida: målgrupp, vad som tränas, Lgr22, lekens ursprung |
| `sw.js` | offline-cache efter första besöket |
| `manifest.webmanifest` | "Lägg till på hemskärmen" |

## Mekaniken

**Bollen är klockan.** Den faller fritt (höjden är `(1−fas)²`) och träffar den
bortre snodden exakt på slaget. Slagen ligger `T` sekunder isär — 1,16 s på
ankelhöjd, 1,06 s vid benen, 0,96 s vid knäna — så tempot skruvas upp samtidigt
som mönstret blir längre.

- **Tryckfönstret är ±0,34 s** kring slaget. Ett tryck inuti fönstret räknas; för
  tidigt (bollen är inte framme) säger rösten "Vänta på bollen!" och foten vickar
  i stället för att flytta sig.
- **Två knappar: In och Ut.** In = fötterna mellan de två snoddarna, Ut = fötterna
  på asfalten nedanför den främre snodden. Den främre snodden ritas alltid över
  fötterna, den bortre under, så djupledden syns i bilden.
- **Mönstret överst är ritningen.** En bricka per steg (samma lilla diagram som på
  knapparna); den aktuella brickan pulserar, klarade brickor får en stjärna.
- **Missar straffar inte.** En missad takt eller fel knapp ger ett vänligt ord
  ("Nu skulle vi hoppa in!"), en vickning och samma steg igen. Efter två missar
  tänds en gul ring kring rätt knapp, och om barnet väntar 15 sekunder tänds den
  av sig själv. Inga poäng, ingen klocka, ingen tur som tar slut.
- **Höjderna:** anklarna (4 steg), benen (5 steg), knäna (6 steg). Tre stjärnor ger
  fest där barnet får trycka in/ut hur länge som helst.
- **Snodden glider upp** mellan höjderna i stället för att hoppa dit, och alla
  mått räknas om i `layout()` vid varje vridning (porträtt och landskap).

## Testkroken

```js
window.__gn.state()         // läge, runda, stjärnor, steg, miss, skornas plats, __errs
window.__gn.rects()         // layouten i pixlar (band, brickor, knappar, Kotten)
window.__gn.start()         // börja från början
window.__gn.runda(i)        // hoppa till höjd i (0–2)
window.__gn.fest()
window.__gn.hoppa(move, dt) // lägg ett tryck i takt: dt = sekunder från slaget
window.__gn.fortidigt(move) // tryck medan bollen är för högt uppe
window.__gn.tryck(x, y)     // riktigt tryck på en skärmkoordinat
window.__gn.tick(20)        // spola spelet 20 bildrutor (kör update, inte draw)
window.__gn.auto(400)       // spela hela leken med perfekta tryck -> "fest"
```

`__gn.tick` kör bara `update()`, inte `draw()`, så en skärmbild behövs efter en
`tick` innan layouten läses — annars kan `rects()` svara med gammal geometri.

## Källor

Leken är hoppa gummiband / hoppa twist (engelska *elastics*, *Chinese jump rope*;
tyska *Gummitwist*). Källor: svenska Wikipedia *Hoppa twist* (program som
"sida, sida, i, isär, sida, ut"; höjder från anklarna till huvudknoppen; hette
"hoppa gummiband" på 1960-talet); Wikipedia *Chinese jump rope* (regelbundet band
knutet till en ring, tre eller fler spelare, rörelserna in/ut/på/över, namnen
elastics, yoki, Chinese garter); Museums Victoria, *Elastics: a 'New' Game Arrives
in the 1960s* (folkloristernas intresse på 1960-talet, tidiga rapporter från
Asien, populariteten följde billigt resårband); Institutet för språk och folkminnen,
*I minnet är leken livet* (höjderna vrister, knän, höfter, midja, under armarna,
halsen; "trassel"; miss = nästa barns tur); Lojo museums traditionskort
*Hoppa twist* (två hållare, serien, höjderna, "stipplar").

## Bra att veta

Innehållet är AI-skrivet när spelet byggdes och ligger färdigt i appen. Inget skickas till
någon AI när barnet spelar, inget barns data lämnar enheten, och barnet kan inte få ett
oväntat svar. Inga konton, ingen reklam, ingen tidspress, inga förlusttillstånd.

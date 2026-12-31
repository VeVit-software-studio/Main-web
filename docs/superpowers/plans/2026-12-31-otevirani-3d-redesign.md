# Redesign „Otevírání“: návrh a plán

**Záměr:** web studia, který sám ukazuje, co studio umí. Věci se na něm otevírají: notebook na vstupu, kniha s ceníkem.

**Nechceme:** banner nahoře, abstraktní 3D tvary, záře a gradienty, efekty na úkor čitelnosti cen.

## Rozhodnutí
- **Vstup:** WebGL notebook (three.js), řízený scrollem. Víko se otevře, kamera vletí do obrazovky, pod ní je úvod stránky. Jde přeskočit.
- **Úvod:** 3D sál, sedadla jdou vybírat myší, dotykem i klávesnicí.
- **Ceník:** kniha v CSS 3D, list se při otáčení ohýbá. Tažení, tlačítka, šipky, obsah. Přepínač na obyčejný seznam.
- **Vzhled:** tmavě zelená, bílý papír, mátová z loga, žlutá jen pro výběr a nabídku. Písmo Mona Sans.
- **Záloha:** bez WebGL nebo při omezeném pohybu se vstup vynechá, místo sálu je SVG plán a strany se mění bez animace. Bez JavaScriptu je ceník seznam.
- **Výkon:** three.js se načítá zvlášť, scény se kreslí jen při změně.

## Kroky
1. `index.html` do kořene, zdroje do `src/`, aby je Vite sbalil. `public/` jen pro hotové soubory.
2. Pryč s bannerem a jeho obrázky.
3. `src/site.css`: nové barvy, písmo, rozvržení, tmavý režim.
4. `src/intro.js`: notebook. `src/hall.js`: sál. `src/book.js`: kniha.
5. Kontrola v prohlížeči: počítač, mobil, tmavý režim, omezený pohyb, bez WebGL, klávesnice, chyby v konzoli.

# Money Dash

Český měsíční přehled příjmů a výdajů v Kč. Stačí Python 3 a moderní prohlížeč.
V kořeni projektu spusťte:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Otevřete http://127.0.0.1:8000 ve stejném zařízení. Soubory neotevírejte přes file://.
Server ukončíte pomocí Ctrl+C. Na telefonu lze použít lokální statický server
s podporou modulů JavaScriptu a stejným kořenem projektu.

- Zvolte měsíc šipkami a klikněte na „Přidat transakci“. Částku pište kladně,
  např. 1 200,50. Směr určuje volba Příjem nebo Výdaj.
- Poslední možnost v seznamu kategorií vytvoří vlastní kategorii pro daný typ.
- Klepnutím na řádek transakci upravíte nebo odstraníte. Po uložení se zobrazí
  měsíc zadaného data. Bilance je příjem minus výdaje pouze za tento měsíc.

## Data

Aplikace nepoužívá externí služby. Nešifrovaná data jsou pouze v localStorage
pod klíčem money-dash.v1 pro daný profil, protokol, adresu a port. Používejte
stejnou adresu a jednu kartu. Smazáním dat webu nebo uzavřením anonymního
okna můžete přijít o všechny záznamy. Synchronizace ani automatická záloha
nejsou součástí aplikace.

Ruční záloha na počítači: ve vývojářských nástrojích v Úložišti → Local Storage
zkopírujte celou hodnotu money-dash.v1 do soukromého textového souboru UTF-8
mimo repozitář. Při obnově na stejné adrese vložte původní hodnotu pod stejný
klíč a obnovte stránku. Tím přepíšete aktuální data, nejprve je také zálohujte.

## Ověření

V Node.js 24 spusťte `node --test`. Pro ruční kontrolu v prázdném profilu
přidejte mzdu 30 000 Kč, Jídlo 1 200 Kč a Dopravu 800 Kč. Po obnovení musí
výdaje činit 2 000 Kč a bilance 28 000 Kč. Vedlejší měsíc musí být prázdný.

## Grafy

Denní graf a koláč výdajů odpovídají vybranému měsíci. Druhý čárový graf
vždy zahrnuje aktuální kalendářní měsíc a jedenáct předchozích. Plná čára
ukazuje příjmy a přerušovaná výdaje. Pod grafy lze rozbalit přesné částky.

V nabídce „Čárové grafy“ lze zaškrtnout více kategorií zvlášť pro příjmy
a výdaje. Prázdný výběr znamená všechny kategorie. Filtr platí pro oba
čárové grafy a po obnovení stránky se zruší. Bilance, koláč a seznam
transakcí vždy zahrnují všechny kategorie.

// Ready-made coloring packs: occasions from the calendar and education packs
// for home, kindergartens and teachers. A pack only pre-fills the creator, so the
// mom can still change the style, age, format or any page before drawing.
import type { AgeGroup } from "./types";

export interface PackPage {
  pl: string; // what the mom sees in the creator
  en: string; // scene for the image model
}

export interface Pack {
  id: string;
  kind: "okazja" | "edukacja";
  name: string;
  emoji: string;
  blurb: string;
  title: string;
  theme: string;
  styleId: string;
  age: AgeGroup;
  /** Education packs show big letters, numbers or words on the page. */
  allowText?: boolean;
  /** Fixed date (month 1–12, day) or a computed one (Easter). */
  date?: { month: number; day: number } | "wielkanoc";
  pages: PackPage[];
}

const p = (pl: string, en: string): PackPage => ({ pl, en });

export const PACKS: Pack[] = [
  {
    id: "dzien-babci",
    kind: "okazja",
    name: "Dzień Babci i Dziadka",
    emoji: "👵",
    blurb: "Laurka do pokolorowania i wręczenia 21 i 22 stycznia.",
    title: "Dla Babci i Dziadka",
    theme: "Dzień Babci i Dziadka",
    styleId: "bajkowy",
    age: "przedszkolak",
    date: { month: 1, day: 21 },
    pages: [
      p("Babcia i wnuczek pieką razem ciasteczka", "a smiling grandmother and a small child baking cookies together in a cozy kitchen"),
      p("Dziadek czyta bajkę na fotelu", "a grandfather reading a picture book to a child sitting on his lap in an armchair"),
      p("Bukiet kwiatów z kokardą dla Babci", "a big bouquet of flowers tied with a ribbon bow, hearts around"),
      p("Dziadek i wnuczka na rybach", "a grandfather and a little girl fishing from a small wooden pier on a calm lake"),
      p("Babcia robi na drutach szalik, obok kotek z kłębkiem", "a grandmother knitting a scarf in a rocking chair, a kitten playing with a ball of yarn"),
      p("Wspólny spacer z dziadkami po parku", "grandparents walking hand in hand with a child in a park with trees and a bench"),
    ],
  },
  {
    id: "walentynki",
    kind: "okazja",
    name: "Walentynki",
    emoji: "💌",
    blurb: "Serduszka, misie i kartka dla kogoś bliskiego.",
    title: "Walentynkowe serduszka",
    theme: "Walentynki",
    styleId: "slodziaki",
    age: "przedszkolak",
    date: { month: 2, day: 14 },
    pages: [
      p("Miś trzymający wielkie serce", "a cute teddy bear hugging a big heart"),
      p("Dwa kotki dzielą się serduszkiem", "two cute kittens sharing a heart-shaped cookie"),
      p("Balon w kształcie serca nad miastem", "a heart-shaped hot air balloon floating over small houses and clouds"),
      p("Koperta z listem i serduszkami", "an envelope with a letter and little hearts flying out of it"),
      p("Jednorożec na tęczy z serduszkami", "a cute unicorn standing on a rainbow surrounded by hearts"),
      p("Ramka z serduszek do własnego rysunku", "a decorative frame made of hearts and flowers with an empty middle"),
    ],
  },
  {
    id: "dzien-kobiet",
    kind: "okazja",
    name: "Dzień Kobiet",
    emoji: "🌷",
    blurb: "Tulipany i kwiatowe obrazki dla mamy, babci i cioci.",
    title: "Kwiaty na Dzień Kobiet",
    theme: "Dzień Kobiet",
    styleId: "botaniczny",
    age: "szkolny",
    date: { month: 3, day: 8 },
    pages: [
      p("Bukiet tulipanów w wazonie", "a bouquet of tulips in a vase"),
      p("Wianek z kwiatów", "a round flower wreath with roses, daisies and leaves"),
      p("Doniczka z kwitnącą różą i motylem", "a flower pot with a blooming rose and a butterfly"),
      p("Koszyk pełen kwiatów", "a wicker basket full of spring flowers"),
    ],
  },
  {
    id: "wiosna",
    kind: "okazja",
    name: "Pierwszy dzień wiosny",
    emoji: "🌱",
    blurb: "Marzanna, przebiśniegi, bociany i budzące się zwierzątka.",
    title: "Witaj, wiosno!",
    theme: "Pierwszy dzień wiosny",
    styleId: "grube-kontury",
    age: "przedszkolak",
    date: { month: 3, day: 21 },
    pages: [
      p("Bocian wraca do gniazda", "a stork landing on a nest on top of a chimney"),
      p("Przebiśniegi i krokusy wychodzą spod śniegu", "snowdrops and crocuses growing through melting snow"),
      p("Jeż budzi się po zimie", "a sleepy hedgehog waking up and stretching under leaves"),
      p("Dzieci niosą kukłę Marzanny nad rzekę", "children carrying a straw doll with a ribbon to a river, spring trees"),
      p("Motyle i biedronki na łące", "butterflies and ladybugs on a meadow with flowers"),
      p("Ptaszki budują gniazdo na drzewie", "two little birds building a nest on a blooming tree branch"),
    ],
  },
  {
    id: "wielkanoc",
    kind: "okazja",
    name: "Wielkanoc",
    emoji: "🐣",
    blurb: "Pisanki, zajączki, kurczaczki i koszyczek ze święconką.",
    title: "Wesołych Świąt Wielkanocnych",
    theme: "Wielkanoc",
    styleId: "slodziaki",
    age: "przedszkolak",
    date: "wielkanoc",
    pages: [
      p("Zajączek z koszykiem pisanek", "a cute bunny carrying a basket full of decorated Easter eggs"),
      p("Kurczaczek wykluwa się z jajka", "a little chick hatching from an egg, flowers around"),
      p("Koszyczek ze święconką", "a wicker Easter basket with eggs, bread, a lamb figure and a little bow"),
      p("Wielka pisanka z wzorami do pokolorowania", "one big Easter egg decorated with simple folk patterns of flowers and zigzags"),
      p("Baranek na łące", "a fluffy lamb on a spring meadow with flowers"),
      p("Dzieci szukają jajek w ogrodzie", "children looking for hidden Easter eggs in a garden with bushes"),
      p("Śmigus-dyngus: dzieci z sikawkami", "two happy children playing with water squirt bottles in a garden"),
      p("Kurka i kurczątka w koszyku", "a hen with three chicks sitting in a basket"),
    ],
  },
  {
    id: "dzien-mamy",
    kind: "okazja",
    name: "Dzień Mamy",
    emoji: "💐",
    blurb: "Laurka i obrazki dla mamy na 26 maja.",
    title: "Dla Mamy",
    theme: "Dzień Matki",
    styleId: "bajkowy",
    age: "przedszkolak",
    date: { month: 5, day: 26 },
    pages: [
      p("Dziecko wręcza mamie bukiet kwiatów", "a child giving a big bouquet of flowers to a smiling mother"),
      p("Mama i dziecko przytulają się", "a mother and a child hugging, hearts around them"),
      p("Mama zwierzątko z maleństwem: niedźwiedzica z misiem", "a mother bear and a baby bear cuddling"),
      p("Śniadanie do łóżka dla mamy", "a tray with breakfast: a cup, pancakes and a flower in a small vase"),
      p("Laurka z sercem i kwiatami", "a greeting card shape with a big heart and flowers around the edges"),
      p("Mama i dziecko na spacerze z latawcem", "a mother and a child flying a kite on a hill"),
    ],
  },
  {
    id: "dzien-dziecka",
    kind: "okazja",
    name: "Dzień Dziecka",
    emoji: "🎈",
    blurb: "Balony, zabawy i plac zabaw na 1 czerwca.",
    title: "Hurra, Dzień Dziecka!",
    theme: "Dzień Dziecka",
    styleId: "grube-kontury",
    age: "przedszkolak",
    date: { month: 6, day: 1 },
    pages: [
      p("Dzieci z balonami", "happy children holding bunches of balloons"),
      p("Plac zabaw ze zjeżdżalnią i huśtawką", "a playground with a slide, swings and a sandbox"),
      p("Karuzela w wesołym miasteczku", "a carousel with horses at a fun fair"),
      p("Lody w wafelku z trzema gałkami", "an ice cream cone with three scoops and sprinkles"),
      p("Puszczanie baniek mydlanych", "a child blowing big soap bubbles in a garden"),
      p("Tort z prezentami", "a big cake and wrapped presents with bows"),
    ],
  },
  {
    id: "dzien-taty",
    kind: "okazja",
    name: "Dzień Taty",
    emoji: "👔",
    blurb: "Obrazki dla taty na 23 czerwca.",
    title: "Dla Taty",
    theme: "Dzień Ojca",
    styleId: "przygoda",
    age: "szkolny",
    date: { month: 6, day: 23 },
    pages: [
      p("Tata i dziecko budują domek na drzewie", "a father and a child building a tree house"),
      p("Tata niesie dziecko na barana", "a father carrying a happy child on his shoulders in a park"),
      p("Wspólne naprawianie roweru", "a father and a child fixing a bicycle together with tools"),
      p("Tata lew z lwiątkiem", "a father lion and a lion cub resting together"),
      p("Wyprawa pod namiot", "a father and a child next to a tent and a campfire under the stars"),
    ],
  },
  {
    id: "wakacje",
    kind: "okazja",
    name: "Wakacje",
    emoji: "🏖️",
    blurb: "Morze, góry i podróże na koniec roku szkolnego.",
    title: "Nasze wakacje",
    theme: "Wakacje",
    styleId: "przygoda",
    age: "szkolny",
    date: { month: 6, day: 26 },
    pages: [
      p("Zamek z piasku na plaży", "a sand castle on a beach with buckets, shells and a crab"),
      p("Latarnia morska nad Bałtykiem", "a lighthouse on a sandy coast with seagulls and waves"),
      p("Wędrówka po górach", "a family hiking on a mountain trail with pine trees"),
      p("Pociąg jedzie na wakacje", "a cheerful train going through hills and fields"),
      p("Namiot nad jeziorem", "a tent by a lake with a canoe and ducks"),
      p("Walizka pełna rzeczy na wyjazd", "an open suitcase with a hat, sunglasses, a ball and a towel"),
    ],
  },
  {
    id: "szkola",
    kind: "okazja",
    name: "Powrót do szkoły",
    emoji: "🎒",
    blurb: "Plecaki, przybory i pierwszy dzień w przedszkolu lub szkole.",
    title: "Pierwszy dzień szkoły",
    theme: "Powrót do szkoły",
    styleId: "grube-kontury",
    age: "szkolny",
    date: { month: 9, day: 1 },
    pages: [
      p("Plecak pełen przyborów", "a school backpack with pencils, a ruler and books sticking out"),
      p("Dzieci idą do szkoły", "children with backpacks walking to a school building"),
      p("Piórnik z kredkami", "an open pencil case with crayons, an eraser and a sharpener"),
      p("Sowa w okularach na stosie książek", "a cute owl wearing glasses sitting on a stack of books"),
      p("Klasa z ławkami i tablicą", "a classroom with desks, a blackboard and a globe"),
    ],
  },
  {
    id: "dzien-nauczyciela",
    kind: "okazja",
    name: "Dzień Nauczyciela",
    emoji: "🍎",
    blurb: "Podziękowanie dla pani z przedszkola i szkoły, 14 października.",
    title: "Dla Pani",
    theme: "Dzień Nauczyciela",
    styleId: "bajkowy",
    age: "przedszkolak",
    date: { month: 10, day: 14 },
    pages: [
      p("Jabłko na stosie książek", "a shiny apple on a stack of books with a pencil"),
      p("Pani czyta dzieciom bajkę", "a teacher reading a story to children sitting on a carpet"),
      p("Bukiet kwiatów dla Pani", "a bouquet of flowers with a ribbon bow"),
      p("Globus, kredki i kubek", "a globe, a cup with crayons and a small plant on a teacher's desk"),
    ],
  },
  {
    id: "jesien",
    kind: "okazja",
    name: "Złota jesień",
    emoji: "🍂",
    blurb: "Kasztany, grzyby, dynie i jeże.",
    title: "Złota jesień",
    theme: "Jesień",
    styleId: "zwierzaki",
    age: "przedszkolak",
    date: { month: 9, day: 23 },
    pages: [
      p("Jeż z jabłkiem na kolcach", "a hedgehog carrying an apple on its spines among autumn leaves"),
      p("Ludziki z kasztanów", "little figures made of chestnuts and matchsticks"),
      p("Grzyby w lesie", "mushrooms and acorns under a tree in a forest"),
      p("Wiewiórka zbiera orzechy", "a squirrel collecting nuts on a tree branch"),
      p("Dynie na grządce", "pumpkins in a garden with a scarecrow"),
      p("Dziecko w kaloszach skacze w kałużę", "a child in rain boots jumping into a puddle with an umbrella"),
    ],
  },
  {
    id: "mikolajki",
    kind: "okazja",
    name: "Mikołajki",
    emoji: "🎅",
    blurb: "Mikołaj, renifery i prezenty na 6 grudnia.",
    title: "Mikołajki",
    theme: "Mikołajki",
    styleId: "slodziaki",
    age: "przedszkolak",
    date: { month: 12, day: 6 },
    pages: [
      p("Mikołaj z workiem prezentów", "Santa Claus carrying a big sack of presents"),
      p("Renifer z dzwoneczkiem", "a cute reindeer with a bell on a collar"),
      p("But wystawiony na prezenty", "a boot by a window filled with candies and a small present"),
      p("Sanie Mikołaja nad dachami", "Santa's sleigh with reindeer flying over snowy rooftops"),
      p("Elfy pakują prezenty", "two cheerful elves wrapping presents in a workshop"),
    ],
  },
  {
    id: "boze-narodzenie",
    kind: "okazja",
    name: "Boże Narodzenie",
    emoji: "🎄",
    blurb: "Choinka, Wigilia, bałwanki i świąteczne pierniczki.",
    title: "Wesołych Świąt",
    theme: "Boże Narodzenie",
    styleId: "bajkowy",
    age: "przedszkolak",
    date: { month: 12, day: 24 },
    pages: [
      p("Choinka z bombkami i gwiazdą", "a Christmas tree with baubles, a star on top and presents under it"),
      p("Bałwanek w szaliku", "a snowman with a scarf, a hat and a carrot nose"),
      p("Pierniczki w kształcie gwiazdek i serc", "gingerbread cookies shaped like stars, hearts and a gingerbread man"),
      p("Szopka z żłóbkiem i zwierzętami", "a simple nativity stable with a manger, a donkey, a sheep and a star above"),
      p("Wigilijny stół z opłatkiem", "a festive table with a candle, plates and a basket of bread under a window with snow"),
      p("Dzieci lepią bałwana", "children building a snowman in a snowy garden"),
      p("Skrzat z latarenką w zimowym lesie", "a little gnome with a lantern in a snowy forest"),
      p("Kolędnicy z gwiazdą", "children carolers holding a big paper star on a stick"),
    ],
  },
  {
    id: "urodziny",
    kind: "okazja",
    name: "Urodziny",
    emoji: "🎂",
    blurb: "Tort, balony i przyjęcie. Ustaw datę, a przypomnimy przed urodzinami.",
    title: "Wszystkiego najlepszego!",
    theme: "Urodziny",
    styleId: "grube-kontury",
    age: "przedszkolak",
    pages: [
      p("Tort urodzinowy ze świeczkami", "a birthday cake with candles and sprinkles"),
      p("Prezenty z kokardami", "a pile of wrapped presents with big bows"),
      p("Zwierzątka w czapeczkach na przyjęciu", "cute animals wearing party hats at a birthday party"),
      p("Balony i girlanda", "balloons and a garland of little flags"),
      p("Dziecko zdmuchuje świeczki", "a happy child blowing out candles on a cake, friends clapping"),
      p("Pinata w kształcie osiołka", "a colorful donkey piñata hanging from a tree"),
    ],
  },

  // ---- Education: big letters, numbers and words are allowed on these pages.
  {
    id: "alfabet",
    kind: "edukacja",
    name: "Alfabet od A do Ż",
    emoji: "🔤",
    blurb: "Duża litera i rzecz na tę literę. Do nauki liter w domu i w przedszkolu.",
    title: "Mój alfabet",
    theme: "Alfabet: duża litera i obrazek na tę literę",
    styleId: "grube-kontury",
    age: "przedszkolak",
    allowText: true,
    pages: [
      ["A", "arbuz", "a watermelon slice"],
      ["B", "balon", "a balloon"],
      ["C", "cytryna", "a lemon"],
      ["D", "dom", "a small house"],
      ["E", "ekierka", "a triangle ruler"],
      ["F", "foka", "a seal"],
      ["G", "gruszka", "a pear"],
      ["H", "hipopotam", "a hippo"],
      ["I", "igła", "a sewing needle with thread"],
      ["J", "jabłko", "an apple"],
      ["K", "kot", "a cat"],
      ["L", "lew", "a lion"],
      ["Ł", "łódka", "a little boat"],
      ["M", "miś", "a teddy bear"],
      ["N", "nosorożec", "a rhinoceros"],
      ["O", "osioł", "a donkey"],
      ["P", "pies", "a dog"],
      ["R", "rower", "a bicycle"],
      ["S", "słoń", "an elephant"],
      ["T", "tygrys", "a tiger"],
      ["U", "ul", "a beehive with bees"],
      ["W", "wieloryb", "a whale"],
      ["Z", "zebra", "a zebra"],
      ["Ż", "żaba", "a frog"],
    ].map(([l, pl, en]) =>
      p(`Litera ${l} i ${pl}`, `one very large bold outlined capital letter "${l}" on the left, ${en} drawn next to it, nothing else written`),
    ),
  },
  {
    id: "cyferki",
    kind: "edukacja",
    name: "Cyferki 1–10",
    emoji: "🔢",
    blurb: "Duża cyfra i tyle rzeczy do policzenia. Dziecko liczy i koloruje.",
    title: "Liczę do 10",
    theme: "Cyfry od 1 do 10 z rzeczami do policzenia",
    styleId: "grube-kontury",
    age: "przedszkolak",
    allowText: true,
    pages: [
      [1, "słońce", "sun", "one smiling sun"],
      [2, "kotki", "kittens", "two kittens"],
      [3, "kaczuszki", "ducklings", "three ducklings"],
      [4, "jabłka", "apples", "four apples"],
      [5, "rybki", "fish", "five little fish"],
      [6, "biedronki", "ladybugs", "six ladybugs"],
      [7, "gwiazdki", "stars", "seven stars"],
      [8, "balony", "balloons", "eight balloons"],
      [9, "grzybki", "mushrooms", "nine mushrooms"],
      [10, "kwiatki", "flowers", "ten flowers"],
    ].map(([n, pl, , en]) =>
      p(`Cyfra ${n} i ${pl} do policzenia`, `one very large bold outlined number "${n}" at the top, below it exactly ${en} spread out so they are easy to count, nothing else written`),
    ),
  },
  {
    id: "angielski-zwierzeta",
    kind: "edukacja",
    name: "Angielski: zwierzęta",
    emoji: "🇬🇧",
    blurb: "Zwierzątko i jego angielska nazwa dużymi literami.",
    title: "Animals in English",
    theme: "Zwierzęta po angielsku",
    styleId: "slodziaki",
    age: "szkolny",
    allowText: true,
    pages: [
      ["CAT", "kot", "a cat"],
      ["DOG", "pies", "a dog"],
      ["COW", "krowa", "a cow"],
      ["PIG", "świnka", "a pig"],
      ["DUCK", "kaczka", "a duck"],
      ["FISH", "rybka", "a fish"],
      ["BIRD", "ptaszek", "a bird"],
      ["HORSE", "koń", "a horse"],
      ["FROG", "żaba", "a frog"],
      ["BEAR", "miś", "a bear"],
    ].map(([word, pl, en]) =>
      p(`${word}: ${pl}`, `${en} in the middle, and below it the English word "${word}" written in big bold outlined capital letters, nothing else written`),
    ),
  },
  {
    id: "angielski-dom",
    kind: "edukacja",
    name: "Angielski: w domu i owoce",
    emoji: "🍎",
    blurb: "Przedmioty z domu i owoce z angielskim słówkiem.",
    title: "My first English words",
    theme: "Pierwsze angielskie słówka",
    styleId: "grube-kontury",
    age: "szkolny",
    allowText: true,
    pages: [
      ["APPLE", "jabłko", "an apple"],
      ["BANANA", "banan", "a banana"],
      ["HOUSE", "dom", "a house"],
      ["CAR", "samochód", "a car"],
      ["BALL", "piłka", "a ball"],
      ["BOOK", "książka", "a book"],
      ["TREE", "drzewo", "a tree"],
      ["SUN", "słońce", "the sun"],
    ].map(([word, pl, en]) =>
      p(`${word}: ${pl}`, `${en} in the middle, and below it the English word "${word}" written in big bold outlined capital letters, nothing else written`),
    ),
  },
  {
    id: "ksztalty",
    kind: "edukacja",
    name: "Kształty i figury",
    emoji: "🔺",
    blurb: "Koło, kwadrat, trójkąt w rzeczach dookoła. Dla najmłodszych.",
    title: "Kształty wokół nas",
    theme: "Figury geometryczne",
    styleId: "grube-kontury",
    age: "maluch",
    pages: [
      p("Koło: słońce, piłka i zegar", "a big circle shape in the center with a sun, a ball and a clock around it"),
      p("Kwadrat: okno, kostka i prezent", "a big square shape with a window, a toy block and a gift box around it"),
      p("Trójkąt: dach, kawałek pizzy i żagiel", "a big triangle shape with a house roof, a pizza slice and a sailboat around it"),
      p("Prostokąt: drzwi, książka i telewizor", "a big rectangle shape with a door, a book and a television around it"),
      p("Gwiazda: rozgwiazda i gwiazdki na niebie", "a big star shape with a starfish and small stars around it"),
      p("Serce: lizak i balonik w kształcie serca", "a big heart shape with a heart lollipop and a heart balloon around it"),
    ],
  },
  {
    id: "pory-roku",
    kind: "edukacja",
    name: "Pory roku i pogoda",
    emoji: "🌦️",
    blurb: "Wiosna, lato, jesień, zima i pogoda. Na zajęcia przyrodnicze.",
    title: "Cztery pory roku",
    theme: "Pory roku",
    styleId: "bajkowy",
    age: "przedszkolak",
    pages: [
      p("Wiosna: kwitnące drzewo i ptaki", "spring: a blooming tree, birds and tulips"),
      p("Lato: słońce, plaża i lody", "summer: a big sun, a beach and an ice cream"),
      p("Jesień: liście, deszcz i parasol", "autumn: falling leaves, rain and a child with an umbrella"),
      p("Zima: śnieg, sanki i bałwan", "winter: snow, a sled and a snowman"),
      p("Tęcza po deszczu", "a rainbow over hills with clouds and raindrops"),
      p("Burza i chmury", "storm clouds with lightning over a little house"),
    ],
  },
];

export const getPack = (id: string | undefined) => PACKS.find((x) => x.id === id) ?? null;

/** Easter Sunday (Gregorian, "anonymous" algorithm). */
export function easter(year: number): Date {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

const dayUTC = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

/** The next date of an occasion (today counts), or null for packs without a date. */
export function nextDate(date: Pack["date"] | { month: number; day: number }, today = new Date()): Date | null {
  if (!date) return null;
  const t = dayUTC(today);
  for (const y of [today.getUTCFullYear(), today.getUTCFullYear() + 1]) {
    const d = date === "wielkanoc" ? easter(y) : new Date(Date.UTC(y, date.month - 1, date.day));
    if (dayUTC(d) >= t) return d;
  }
  return null;
}

export const daysUntil = (d: Date, today = new Date()) => Math.round((dayUTC(d) - dayUTC(today)) / 86_400_000);

export const formatDay = (d: Date) => d.toLocaleDateString("pl-PL", { day: "numeric", month: "long", timeZone: "UTC" });

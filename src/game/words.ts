import type { WordCard } from './types'

export interface Category {
  id: string
  name: string
  words: WordCard[]
}

// format: "hasło:skojarzenie dla impostora|..."
const RAW: [id: string, name: string, data: string][] = [
  ['zwierzeta', 'Zwierzęta',
    'żyrafa:sawanna|pingwin:lód|kangur:torba|sowa:noc|ośmiornica:macki|wielbłąd:pustynia|jeż:kolce|delfin:fale|pająk:sieć|bóbr:tama|kameleon:kolor|słoń:trąba|lis:spryt|nietoperz:jaskinia|żółw:skorupa|papuga:pióra|krokodyl:łzy|wiewiórka:orzech|leniwiec:drzewo|mrówkojad:język'],
  ['jedzenie', 'Jedzenie',
    'pierogi:farsz|pizza:Włochy|sushi:pałeczki|bigos:kapusta|naleśnik:patelnia|rosół:niedziela|kebab:noc|popcorn:kino|ogórek kiszony:słoik|czekolada:słodycz|frytki:ziemniak|lody:lato|jajecznica:śniadanie|żurek:Wielkanoc|pączek:lukier|tort:urodziny|kanapka:szkoła|gofry:nadmorze|schabowy:obiad'],
  ['miejsca', 'Miejsca',
    'szpital:lekarz|lotnisko:walizka|biblioteka:cisza|cmentarz:znicz|plaża:piasek|więzienie:krata|kościół:dzwon|siłownia:pot|zoo:klatka|kino:ekran|stadion:kibice|latarnia morska:światło|sauna:para|poczta:kolejka|piekarnia:poranek|cyrk:namiot|zamek:król|kopalnia:węgiel|aquapark:zjeżdżalnia|apteka:recepta'],
  ['zawody', 'Zawody',
    'strażak:drabina|chirurg:skalpel|pilot:chmury|kucharz:fartuch|listonosz:torba|nauczyciel:tablica|detektyw:lupa|fryzjer:nożyczki|astronauta:nieważkość|policjant:radiowóz|hydraulik:rura|rolnik:traktor|dentysta:wiertło|kelner:napiwek|iluzjonista:królik|ratownik:gwizdek|sędzia:młotek|górnik:hełm|weterynarz:pies|klaun:nos'],
  ['przedmioty', 'Przedmioty',
    'parasol:deszcz|klucz:drzwi|lustro:odbicie|zegar:czas|świeca:wosk|plecak:szkoła|okulary:wzrok|nożyczki:cięcie|poduszka:sen|latarka:bateria|szczoteczka do zębów:pasta|drabina:wysokość|kompas:północ|walizka:podróż|młotek:gwóźdź|grzebień:włosy|widelec:talerz|pilot do telewizora:kanapa|portfel:pieniądze|kłódka:szyfr'],
  ['sport', 'Sport',
    'piłka nożna:bramka|szachy:plansza|boks:rękawice|narty:stok|pływanie:basen|tenis:rakieta|skoki narciarskie:zima|kręgle:kula|golf:dołek|siatkówka:zagrywka|maraton:dystans|łyżwy:piruet|wspinaczka:lina|surfing:deska|rzutki:tarcza|jeździectwo:siodło|koszykówka:kosz|sumo:waga|paintball:farba'],
  ['bajki', 'Filmy i bajki',
    'Shrek:zielony|Harry Potter:różdżka|Batman:Gotham|Kopciuszek:pantofelek|Titanic:góra lodowa|Gwiezdne Wojny:galaktyka|Król Lew:sawanna|Pinokio:nos|Smerfy:niebieski|Spider-Man:sieć|Kubuś Puchatek:miód|Muminki:dolina|Bolek i Lolek:bracia|Piraci z Karaibów:statek|Wiedźmin:medalion|Kevin sam w domu:święta|Kraina Lodu:śnieg|Toy Story:zabawki|Gdzie jest Nemo:ocean'],
  ['natura', 'Natura i las',
    'grzyb:kapelusz|mech:wilgoć|wulkan:lawa|tęcza:kolory|burza:piorun|wodospad:szum|jaskinia:ciemność|mgła:poranek|księżyc:noc|ognisko:iskry|mrowisko:praca|bagno:błoto|jezioro:łódka|góra:szczyt|pustynia:upał|kaktus:doniczka|szyszka:sosna|paproć:noc świętojańska|zorza polarna:północ|trzęsienie ziemi:wstrząs'],
  ['transport', 'Transport',
    'rower:pedały|łódź podwodna:głębina|tramwaj:szyny|helikopter:śmigło|balon:kosz|hulajnoga:chodnik|statek:kotwica|rakieta:start|metro:tunel|taksówka:kierowca|karetka:syrena|sanie:śnieg|traktor:pole|motocykl:kask|autobus:przystanek|gondola:Wenecja|kolejka górska:pisk|samolot:skrzydła|wózek sklepowy:zakupy'],
  ['muzyka', 'Muzyka',
    'gitara:struny|perkusja:pałeczki|fortepian:klawisze|trąbka:jazz|skrzypce:smyczek|mikrofon:scena|karaoke:fałsz|akordeon:wesele|harfa:anioł|dudy:Szkocja|DJ:impreza|chór:głosy|koncert:bilety|flet:dmuchanie|słuchawki:uszy|kołysanka:dziecko|hymn:stadion|winyl:gramofon'],
  ['dom', 'Dom',
    'lodówka:zimno|pralka:skarpetki|kanapa:salon|wanna:piana|kominek:ciepło|strych:kurz|piwnica:schody|odkurzacz:hałas|mikrofalówka:podgrzewanie|firanka:okno|dzwonek do drzwi:goście|łóżko piętrowe:rodzeństwo|toster:chleb|żyrandol:sufit|wycieraczka:buty|balkon:widok|prysznic:woda|kosz na śmieci:worek'],
  ['technologia', 'Technologia',
    'smartfon:ekran|internet:sieć|robot:metal|drukarka:papier|selfie:uśmiech|hasło:bezpieczeństwo|dron:widok|konsola:pad|wirus komputerowy:infekcja|emoji:emocje|podcast:słuchawki|GPS:mapa|sztuczna inteligencja:przyszłość|powerbank:prąd|YouTube:filmiki|klawiatura:litery|ładowarka:kabel|aparat:zdjęcie'],
  ['fantastyka', 'Fantastyka i kosmos',
    'smok:skrzydła|wampir:kły|kosmita:UFO|zombie:mózg|czarodziej:kapelusz|syrenka:ogon|duch:prześcieradło|wilkołak:pełnia|jednorożec:róg|czarna dziura:grawitacja|kometa:warkocz|planeta:orbita|Mars:czerwień|rycerz:zbroja|czarownica:miotła|krasnoludek:czapka|wróżka:skrzydełka|mumia:bandaże|astronauta na Księżycu:krok'],
  ['swieta', 'Święta i okazje',
    'Wigilia:opłatek|Sylwester:fajerwerki|Halloween:dynia|wesele:oczepiny|urodziny:świeczki|Walentynki:serce|Wielkanoc:pisanki|Andrzejki:wosk|Dzień Dziecka:czerwiec|matura:stres|Mikołajki:grudzień|studniówka:polonez|komunia:rower|urlop:odpoczynek|śmigus-dyngus:woda|Dzień Babci:laurka|kawalerski:świadek|pierwszy dzień szkoły:wrzesień'],
  ['polska', 'Polska',
    'Kopernik:Słońce|Chopin:nokturn|Wawel:Kraków|kremówka:Wadowice|Bałtyk:mewa|Zakopane:Krupówki|polonez:taniec|Mazury:żagle|maluch:PRL|Pan Tadeusz:Litwo|Biedronka:zakupy|disco polo:remiza|Pałac Kultury:Warszawa|Maria Skłodowska-Curie:Nobel|Małysz:wąsy|smok wawelski:siarka|Rysy:szczyt|bursztyn:plaża|oscypek:góral'],
  ['czynnosci', 'Czynności',
    'chrapanie:noc|kichanie:katar|ziewanie:zmęczenie|łaskotki:śmiech|gwizdanie:usta|żonglowanie:piłeczki|malowanie:pędzel|wędkowanie:cierpliwość|opalanie:krem|sprzątanie:porządek|przeprowadzka:karton|nurkowanie:butla|randka:kwiaty|lunatykowanie:sen|odchudzanie:waga|ściąganie na teście:kartka|zakupy online:kurier|prasowanie:koszula|medytacja:spokój'],
  ['internet', 'Internet i memy',
    'mem:śmiech|TikTok:taniec|influencer:zasięgi|lajk:kciuk|hejter:komentarz|clickbait:tytuł|streamer:kamerka|Twitch:czat|unboxing:paczka|story:24 godziny|hashtag:krzyżyk|scrollowanie:kciuk|spoiler:zakończenie|Wikipedia:artykuł|Instagram:filtr|Discord:serwer|Netflix:serial|captcha:roboty|Rickroll:piosenka|kot z internetu:futro|GIF:pętla|trend:wiralowy|live:na żywo|followersi:obserwacja|ChatGPT:pytanie|Allegro:licytacja|OLX:ogłoszenie|Spotify:playlista|ban:moderator|fejk:prawda'],
  ['popkultura', 'Popkultura',
    'Taylor Swift:trasa|Messi:Argentyna|Lewandowski:gol|Iga Świątek:kort|Kim Kardashian:celebrytka|Elon Musk:rakiety|Minecraft:klocki|Barbie:róż|Pokémon:łapanie|Squid Game:gra|Stranger Things:lata 80.|Gra o Tron:tron|Marvel:superbohater|Mario:wąsy|Simpsonowie:żółci|Michael Jackson:moonwalk|Eurowizja:piosenka|Oscar:statuetka|Fortnite:taniec|LEGO:klocki|Star Wars:moc|Rocky:schody|Shrek 2:Daleko Daleko|Mandalorianin:hełm|Wednesday:taniec'],
  ['polskie', 'Polskie klimaty',
    'Żabka:hot dog|blokowisko:trzepak|trzepak:podwórko|działka:grill|wesele:wódka|ciocia na imieninach:pytania|kolejka w urzędzie:numerek|Paczkomat:kod|PKP:opóźnienie|kebab po imprezie:noc|grill w ogródku:kiełbasa|Mikołaj w kościele:prezent|majówka:długi weekend|Kraków:smok|Gdańsk:Neptun|Zakopianka:korek|Lidl:tydzień|Polsat:serial|Kiepscy:Ferdek|Klan:serial|M jak miłość:Grabina|Szkło kontaktowe:telewizja|pierogi babci:niedziela|kapcie:goście|dresiarz:trzy paski|Janusz:Passat|Grażyna:sklep'],
  ['gry', 'Gry i zabawy',
    'chowany:liczenie|berek:goniony|Monopoly:hotel|Uno:karty|Jenga:wieża|kalambury:gesty|Państwa-Miasta:litera|warcaby:plansza|kółko i krzyżyk:kratki|Tetris:klocki|Among Us:statek|GTA:auta|FIFA:mecz|The Sims:domek|Wiedźmin 3:Geralt|Counter-Strike:bomba|Candy Crush:cukierki|Snake:telefon|Twister:kolory|bilard:kij|statki:trafiony|Dixit:obrazki|poker:blef|ruletka:kasyno|kręgle w barze:strike'],
]

export const CATEGORIES: Category[] = RAW.map(([id, name, data]) => ({
  id,
  name,
  words: data.split('|').map((pair) => {
    const [word, hint] = pair.split(':')
    return { word: word.trim(), hint: (hint ?? '').trim(), category: name }
  }),
}))

export const ALL_CATEGORY_IDS = CATEGORIES.map((c) => c.id)

export const WORD_COUNT = CATEGORIES.reduce((n, c) => n + c.words.length, 0)

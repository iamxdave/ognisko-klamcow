import type { Lang } from '../i18n'
import type { WordCard } from './types'

export interface Category {
  id: string
  name: string
  words: WordCard[]
}

// format: "hasło:skojarzenie dla impostora|..."
const RAW_PL: [id: string, name: string, data: string][] = [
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
  ['oboz', 'Pod namiotem',
    'namiot:śledzie|śpiwór:zamek|karimata:plecy|komar:swędzenie|konserwa:otwieracz|menażka:zupa|harcerz:mundurek|kiełbasa na patyku:musztarda|straszna historia:szept|podchody:strzałki|zielona noc:pasta do zębów|hamak:drzewa|termos:herbata|kleszcz:pęseta|scyzoryk:ostrze|zgubiony szlak:mapa|kajak:wiosło|toi toi:festiwal|nocna warta:sen|dziurawy materac:pompka'],
  ['klamstwa', 'Kłamstwa i wymówki',
    'pies zjadł mi zadanie:szkoła|korek na drodze:spóźnienie|rozładowany telefon:bateria|ból głowy:tabletka|już wychodzę:prysznic|dieta od jutra:poniedziałek|zwolnienie lekarskie:termometr|Prima Aprilis:żart|wykrywacz kłamstw:pot|plotka:szept|fałszywy banknot:pieniądze|alibi:zbrodnia|peruka:włosy|przebranie:wąsy|blef:karty|szpieg:tajemnica|podrobiona torebka:targ|przeczytany regulamin:akceptuję|zdrada:szminka|oszust:zaufanie'],
  ['wpadki', 'Wpadki i wstyd',
    'rozpięty rozporek:spodnie|SMS do złej osoby:wyślij|potknięcie na schodach:poręcz|szpinak na zębach:uśmiech|papier na bucie:toaleta|zapomniane imię:znajomy|włączony mikrofon:spotkanie|spóźnienie na pociąg:peron|zatrzaśnięte drzwi:klucze|plama na koszuli:kawa|bąk w windzie:zapach|pęknięte spodnie:schylanie|machanie do obcego:ręka|zgubiony telefon:dzwonienie|zaspanie do pracy:budzik|przypalony obiad:dym|czkawka:oddech|ptasia kupa:ramię|odrzucona karta:kasa|mówienie do siebie:ulica'],
  ['strachy', 'Strachy i dreszcze',
    'horror:krzyk|klątwa:pech|nawiedzony dom:skrzypienie|koszmar:poduszka|czarny kot:przesąd|piątek trzynastego:kalendarz|laleczka voodoo:szpilki|zacięta winda:alarm|cień na ścianie:światło|straszny klaun:balonik|labirynt:wyjście|potwór pod łóżkiem:dzieciństwo|skrzypiąca podłoga:kroki|lęk wysokości:krawędź|trumna:wieko|wywoływanie duchów:stolik|Drakula:Transylwania|Frankenstein:śruby|szkielet:kości|ciemny las:gałęzie'],
  ['supermoce', 'Supermoce',
    'latanie:peleryna|niewidzialność:nikt|czytanie w myślach:głowa|teleportacja:chwila|podróż w czasie:przeszłość|supersiła:ciężar|rozmowa ze zwierzętami:szczekanie|nieśmiertelność:wieczność|zatrzymanie czasu:bezruch|rentgen w oczach:ściana|kontrola pogody:chmury|oddychanie pod wodą:skrzela|superszybkość:bieg|klonowanie:kopia|zmiana w zwierzę:futro|przewidywanie przyszłości:kula|telekineza:łyżka|uzdrawianie:rana|zmniejszanie się:mrówka|trzy życzenia:lampa'],
  ['seriale', 'Seriale',
    'Przyjaciele:kanapa|Breaking Bad:chemia|Sherlock:dedukcja|Dom z papieru:maski|Peaky Blinders:kaszkiet|Czarnobyl:reaktor|Ranczo:Wilkowyje|Czterej pancerni:czołg|Stawka większa niż życie:agent|Alternatywy 4:blok|Dr House:laska|The Office:szef|The Walking Dead:zombie|Scooby-Doo:zagadka|Rodzina Addamsów:czerń|Columbo:płaszcz|Teoria wielkiego podrywu:fizyka|Zagubieni:wyspa|Ojciec Mateusz:rower|Miodowe lata:sąsiedzi'],
  ['marki', 'Marki',
    'IKEA:klopsiki|McDonald’s:frytki|Coca-Cola:bąbelki|Apple:jabłko|Nike:buty|Adidas:paski|Tesla:prąd|Ferrari:czerwień|Rolex:zegarek|Google:szukanie|Red Bull:skrzydła|Starbucks:kawa|KFC:kubełek|Nutella:kanapka|Haribo:żelki|Rossmann:kosmetyki|Crocs:dziurki|Kinder Niespodzianka:jajko|Nokia:cegła|PlayStation:pad|Duolingo:sowa'],
  ['historia', 'Historia',
    'piramidy:faraon|Napoleon:kapelusz|Kleopatra:Nil|Juliusz Cezar:sztylet|dinozaury:meteoryt|wikingowie:łodzie|gladiator:arena|bitwa pod Grunwaldem:miecze|Krzysztof Kolumb:Ameryka|mur berliński:podział|lądowanie na Księżycu:flaga|potop szwedzki:Częstochowa|chrzest Polski:Mieszko|rewolucja francuska:gilotyna|epoka lodowcowa:mamut|zimna wojna:szpiedzy|średniowiecze:zamek|koń trojański:podstęp|Leonardo da Vinci:Mona Lisa|samuraj:honor'],
  ['szkola', 'Szkoła',
    'kartkówka:panika|przerwa:korytarz|wywiadówka:rodzice|układ okresowy:chemia|lekcja WF-u:strój|woźny:klucze|stołówka:tacka|wagary:park|świadectwo:pasek|plastelina:lepienie|kreda:pisk|tornister:ciężar|wycieczka klasowa:autokar|dyrektor:gabinet|lektura:streszczenie|dyktando:ortografia|globus:obrót|tabliczka mnożenia:liczby|ferie:zima|samorząd uczniowski:wybory'],
  ['milosc', 'Miłość i randki',
    'pierwszy pocałunek:motyle|zaręczyny:pierścionek|Tinder:przesuwanie|teściowa:obiad|rozstanie:łzy|były chłopak:przeszłość|czerwona róża:kolce|kolacja przy świecach:nastrój|podróż poślubna:hotel|list miłosny:koperta|zazdrość:podejrzenie|flirt:mrugnięcie|złamane serce:lody|przysięga małżeńska:obrączki|Romeo i Julia:balkon|swatka:para|trzymanie się za ręce:spacer|Kupidyn:strzała|randka w ciemno:nieznajomy|tajemniczy wielbiciel:liścik'],
  ['nostalgia', 'Nostalgia',
    'kaseta magnetofonowa:ołówek|dyskietka:zapis|telefon z tarczą:palec|Tamagotchi:karmienie|guma Turbo:naklejka|gra w kapsle:krawężnik|walkman:taśma|budka telefoniczna:żeton|Gadu-Gadu:słoneczko|Pegasus:kartridż|karteczki do segregatora:wymiana|oranżada w proszku:język|dobranocka:wieczór|magnetowid:przewijanie|saturator:szklanka|meblościanka:kryształy|kartki na mięso:kolejka|hula-hop:biodra|gra w gumę:skakanie|aparat na kliszę:wywołanie'],
  ['cialo', 'Ciało człowieka',
    'serce:rytm|mózg:myśli|łokieć:zgięcie|pępek:brzuch|kolano:siniak|język:smak|ucho:kolczyk|broda:golarka|paznokieć:lakier|kręgosłup:postawa|pięta:Achilles|nos:katar|rzęsy:tusz|żołądek:głód|dłoń:linie|blizna:pamiątka|tatuaż:igła|ząb mądrości:dentysta|krew:grupa|piegi:słońce'],
]

// angielski zestaw: te same id kategorii tam, gdzie się da (wybór kategorii przechodzi między językami)
const RAW_EN: [id: string, name: string, data: string][] = [
  ['zwierzeta', 'Animals',
    'giraffe:savanna|penguin:ice|kangaroo:pouch|owl:night|octopus:tentacles|camel:desert|hedgehog:spikes|dolphin:waves|spider:web|beaver:dam|chameleon:colour|elephant:trunk|fox:sly|bat:cave|turtle:shell|parrot:feathers|crocodile:tears|squirrel:nut|sloth:slow|anteater:tongue'],
  ['jedzenie', 'Food',
    'pizza:Italy|sushi:chopsticks|pancake:pan|burger:bun|popcorn:cinema|pickle:jar|chocolate:sweet|fries:potato|ice cream:summer|scrambled eggs:breakfast|doughnut:glaze|birthday cake:candles|sandwich:lunchbox|waffles:syrup|taco:Mexico|spaghetti:fork|soup:spoon|hot dog:mustard|cereal:milk|toast:butter'],
  ['miejsca', 'Places',
    'hospital:doctor|airport:suitcase|library:quiet|cemetery:candle|beach:sand|prison:bars|church:bell|gym:sweat|zoo:cage|cinema:screen|stadium:fans|lighthouse:light|sauna:steam|post office:queue|bakery:morning|circus:tent|castle:king|mine:coal|water park:slide|pharmacy:prescription'],
  ['zawody', 'Jobs',
    'firefighter:ladder|surgeon:scalpel|pilot:clouds|chef:apron|postman:bag|teacher:blackboard|detective:magnifier|hairdresser:scissors|astronaut:zero gravity|police officer:siren|plumber:pipe|farmer:tractor|dentist:drill|waiter:tip|magician:rabbit|lifeguard:whistle|judge:gavel|miner:helmet|vet:dog|clown:nose'],
  ['przedmioty', 'Objects',
    'umbrella:rain|key:door|mirror:reflection|clock:time|candle:wax|backpack:school|glasses:eyes|scissors:cut|pillow:sleep|torch:battery|toothbrush:paste|ladder:height|compass:north|suitcase:travel|hammer:nail|comb:hair|fork:plate|remote control:sofa|wallet:money|padlock:code'],
  ['sport', 'Sports',
    'football:goal|chess:board|boxing:gloves|skiing:slope|swimming:pool|tennis:racket|ski jumping:winter|bowling:ball|golf:hole|volleyball:serve|marathon:distance|ice skating:pirouette|climbing:rope|surfing:board|darts:target|horse riding:saddle|basketball:hoop|sumo:weight|paintball:paint|cycling:helmet'],
  ['bajki', 'Movies & cartoons',
    'Shrek:green|Harry Potter:wand|Batman:Gotham|Cinderella:slipper|Titanic:iceberg|Star Wars:galaxy|The Lion King:savanna|Pinocchio:nose|The Smurfs:blue|Spider-Man:web|Winnie the Pooh:honey|Pirates of the Caribbean:ship|Home Alone:Christmas|Frozen:snow|Toy Story:toys|Finding Nemo:ocean|Jurassic Park:dinosaurs|The Matrix:pill|Ghostbusters:slime|Jaws:shark'],
  ['natura', 'Nature & forest',
    'mushroom:cap|moss:damp|volcano:lava|rainbow:colours|storm:lightning|waterfall:roar|cave:darkness|fog:morning|moon:night|campfire:sparks|anthill:work|swamp:mud|lake:boat|mountain:peak|desert:heat|cactus:pot|pine cone:pine|fern:shade|acorn:oak|river:current'],
  ['transport', 'Transport',
    'bicycle:pedals|train:tracks|tram:city|helicopter:rotor|submarine:depth|hot-air balloon:basket|taxi:meter|scooter:kick|ferry:harbour|ambulance:siren|tractor:field|rocket:launch|skateboard:tricks|motorbike:helmet|bus:stop|sailboat:wind|limousine:wedding|sleigh:snow|canoe:paddle|plane:wings'],
  ['muzyka', 'Music',
    'guitar:strings|piano:keys|drums:sticks|violin:bow|trumpet:brass|microphone:singer|concert:stage|karaoke:lyrics|choir:voices|DJ:turntable|headphones:ears|opera:aria|orchestra:conductor|harmonica:pocket|accordion:folk|disco:mirror ball|lullaby:sleep|rap:rhymes|vinyl:needle|metronome:tempo'],
  ['dom', 'Home',
    'fridge:cold|sofa:cushions|bathtub:bubbles|kettle:boil|wardrobe:clothes|vacuum cleaner:dust|washing machine:spin|attic:boxes|basement:stairs|fireplace:logs|doorbell:ring|curtains:window|alarm clock:morning|oven:baking|toilet:flush|mailbox:letters|garden:flowers|balcony:view|bunk bed:ladder|chimney:smoke'],
  ['technologia', 'Technology',
    'smartphone:screen|laptop:keyboard|robot:metal|drone:camera|printer:paper|Wi-Fi:password|selfie:pose|smartwatch:wrist|3D printer:plastic|virtual reality:goggles|charger:cable|password:secret|emoji:smile|satellite:orbit|game console:controller|calculator:numbers|USB stick:files|GPS:route|speaker:bass|power bank:battery'],
  ['fantastyka', 'Fantasy & space',
    'dragon:fire|unicorn:horn|vampire:fangs|wizard:spell|mermaid:tail|alien:UFO|zombie:brains|ghost:sheet|black hole:gravity|astronaut:helmet|time machine:past|elf:ears|troll:bridge|werewolf:full moon|witch:broom|robot uprising:machines|Mars:red|comet:tail|fairy:wings|superhero:cape'],
  ['swieta', 'Holidays & occasions',
    'Christmas:tree|Easter:eggs|Halloween:pumpkin|birthday:candles|wedding:ring|New Year’s Eve:fireworks|Valentine’s Day:heart|graduation:cap|Thanksgiving:turkey|baby shower:gifts|carnival:costume|anniversary:roses|picnic:blanket|camping trip:tent|Mother’s Day:flowers|school prom:dance|housewarming:keys|first day of school:backpack|surprise party:shout|funeral:black'],
  ['swiat', 'Around the world',
    'Paris:Eiffel Tower|London:Big Ben|Egypt:pyramids|Japan:sushi|Australia:kangaroo|Venice:gondola|New York:skyscrapers|Brazil:carnival|Iceland:geysers|Sahara:dunes|Amazon:jungle|Antarctica:penguins|Hawaii:surfing|Las Vegas:casino|Rome:Colosseum|Switzerland:cheese|Mount Everest:summit|Hollywood:stars|Niagara Falls:mist|Great Wall of China:long'],
  ['czynnosci', 'Activities',
    'sleeping:bed|cooking:pot|dancing:music|fishing:rod|painting:brush|sneezing:dust|knitting:wool|whistling:lips|snoring:night|juggling:balls|ironing:shirt|shaving:razor|yawning:tired|gardening:spade|sunbathing:towel|hiccups:water|tickling:laugh|queueing:waiting|singing in the shower:steam|sleepwalking:night'],
  ['internet', 'Internet & memes',
    'meme:funny|hashtag:trend|influencer:followers|livestream:chat|podcast:microphone|unboxing:package|clickbait:title|cat video:cute|selfie stick:arm|password reset:email|spam:inbox|captcha:robot|emoji:face|GIF:loop|vlog:camera|comment section:argument|going viral:shares|online shopping:cart|dark mode:night|buffering:waiting'],
  ['popkultura', 'Pop culture',
    'Taylor Swift:tour|Messi:Argentina|Elon Musk:rockets|Minecraft:blocks|Barbie:pink|Pokémon:catching|Squid Game:game|Stranger Things:the 80s|Game of Thrones:throne|Marvel:superhero|Mario:moustache|The Simpsons:yellow|Michael Jackson:moonwalk|Eurovision:song|Oscar:statuette|Fortnite:dance|LEGO:bricks|Rocky:stairs|Wednesday:dance|James Bond:martini'],
  ['codzienne', 'Everyday life',
    'traffic jam:horn|alarm clock:snooze|laundry:socks|grocery list:milk|coffee break:mug|dentist appointment:drill|parking ticket:fine|rainy Monday:umbrella|lost keys:pockets|group chat:notifications|elevator:buttons|vending machine:snack|lunch break:sandwich|bus stop:timetable|haircut:mirror|job interview:tie|power cut:candles|moving house:boxes|neighbour’s dog:barking|weekend:lie-in'],
  ['gry', 'Games',
    'hide and seek:counting|tag:chasing|Monopoly:hotel|Uno:cards|Jenga:tower|charades:gestures|checkers:board|tic-tac-toe:grid|Tetris:blocks|Among Us:spaceship|GTA:cars|FIFA:match|The Sims:house|Counter-Strike:bomb|Candy Crush:sweets|Snake:phone|Twister:colours|pool:cue|Battleship:hit|poker:bluff'],
  ['oboz', 'Camping',
    'tent:pegs|sleeping bag:zip|mosquito:itch|marshmallow:stick|scout:badge|ghost story:whisper|hammock:trees|thermos:tea|tick:tweezers|penknife:blade|getting lost:map|kayak:paddle|bear in the camp:food|portable toilet:festival|night watch:sleepy|air mattress:pump|tinned beans:opener|hiking boots:blisters|bug spray:skin|starry sky:telescope'],
  ['klamstwa', 'Lies & excuses',
    'the dog ate my homework:school|stuck in traffic:late|dead phone battery:charger|headache:pill|on my way:shower|diet starts tomorrow:Monday|sick day:thermometer|April Fools’ Day:prank|lie detector:sweat|gossip:whisper|fake banknote:money|alibi:crime|wig:hair|disguise:moustache|bluff:cards|spy:secret|knock-off handbag:market|terms and conditions:accept|cheating:lipstick|con artist:trust'],
  ['wpadki', 'Awkward moments',
    'open zip:trousers|text to the wrong person:send|tripping on stairs:banister|spinach in teeth:smile|toilet paper on shoe:bathroom|forgotten name:acquaintance|microphone left on:meeting|missed train:platform|locked out:keys|coffee stain:shirt|farting in a lift:smell|ripped trousers:bending|waving at a stranger:hand|lost phone:ringing|oversleeping:morning|burnt dinner:smoke|calling the teacher mum:classroom|bird poop:shoulder|declined card:till|talking to yourself:street'],
  ['strachy', 'Spooky stuff',
    'horror movie:scream|curse:bad luck|haunted house:creak|nightmare:pillow|black cat:superstition|Friday the 13th:calendar|voodoo doll:pins|stuck lift:alarm|shadow on the wall:light|creepy clown:balloon|maze:exit|monster under the bed:childhood|creaky floor:footsteps|fear of heights:edge|coffin:lid|séance:table|Dracula:Transylvania|Frankenstein:bolts|skeleton:bones|dark forest:branches'],
  ['supermoce', 'Superpowers',
    'flying:cape|invisibility:nobody|mind reading:thoughts|teleportation:instant|time travel:past|super strength:weight|talking to animals:bark|immortality:forever|freezing time:still|X-ray vision:wall|weather control:clouds|breathing underwater:gills|super speed:running|cloning:copy|shapeshifting:fur|seeing the future:crystal ball|telekinesis:spoon|healing:wound|shrinking:ant|three wishes:lamp'],
  ['seriale', 'TV shows',
    'Friends:sofa|Breaking Bad:chemistry|Sherlock:deduction|Money Heist:masks|Peaky Blinders:flat cap|Chernobyl:reactor|The Office:boss|Doctor Who:phone box|The Walking Dead:zombies|Scooby-Doo:mystery|The Addams Family:black|Columbo:raincoat|The Big Bang Theory:physics|Lost:island|Bridgerton:ball|The Crown:queen|Baywatch:swimsuit|SpongeBob:pineapple|Black Mirror:technology|MasterChef:kitchen'],
  ['marki', 'Brands',
    'IKEA:meatballs|McDonald’s:fries|Coca-Cola:bubbles|Apple:fruit|Nike:shoes|Adidas:stripes|Tesla:electricity|Ferrari:red|Rolex:watch|Google:search|eBay:auction|Red Bull:wings|Starbucks:coffee|KFC:bucket|Nutella:toast|Haribo:gummies|Crocs:holes|Kinder Surprise:egg|Nokia:brick|PlayStation:controller|Duolingo:owl'],
  ['historia', 'History',
    'pyramids:pharaoh|Napoleon:hat|Cleopatra:Nile|Julius Caesar:dagger|dinosaurs:meteor|Vikings:longship|gladiator:arena|Christopher Columbus:America|Berlin Wall:division|Moon landing:flag|French Revolution:guillotine|Ice Age:mammoth|Cold War:spies|Middle Ages:castle|Trojan Horse:trick|Leonardo da Vinci:Mona Lisa|samurai:honour|pirates:treasure|Wild West:saloon|Albert Einstein:hair'],
  ['szkola', 'School',
    'pop quiz:panic|school bell:corridor|parents’ evening:teacher|periodic table:chemistry|PE class:trainers|caretaker:keys|canteen:tray|skipping class:park|report card:grades|plasticine:shaping|chalk:squeak|headteacher:office|school trip:coach|book report:summary|spelling test:letters|globe:spin|times tables:numbers|detention:after hours|summer holidays:freedom|school play:costume'],
  ['milosc', 'Love & dating',
    'first kiss:butterflies|engagement:ring|Tinder:swipe|mother-in-law:dinner|break-up:tears|ex-boyfriend:past|red rose:thorns|candlelit dinner:mood|honeymoon:hotel|love letter:envelope|jealousy:suspicion|flirting:wink|broken heart:ice cream|wedding vows:promise|Romeo and Juliet:balcony|matchmaker:couple|holding hands:walk|Cupid:arrow|blind date:stranger|secret admirer:note'],
  ['nostalgia', 'Nostalgia',
    'cassette tape:pencil|floppy disk:save|rotary phone:finger|Tamagotchi:feeding|Walkman:tape|phone box:coin|VHS:rewind|Game Boy:batteries|hula hoop:hips|skipping rope:jumping|film camera:developing|postcard:stamp|yo-yo:string|Rubik’s cube:colours|marbles:glass|arcade:coins|Saturday morning cartoons:cereal|sticker album:swap|dial-up internet:noise|mixtape:songs'],
  ['cialo', 'Human body',
    'heart:rhythm|brain:thoughts|elbow:bend|belly button:stomach|knee:bruise|tongue:taste|ear:earring|beard:razor|fingernail:polish|spine:posture|heel:Achilles|nose:cold|eyelashes:mascara|stomach:hunger|palm:lines|scar:memory|tattoo:needle|wisdom tooth:dentist|blood:type|freckles:sun'],
]

/** id własnej listy haseł (wklejonej przez gospodarza) */
export const CUSTOM_ID = 'custom'

function build(raw: [string, string, string][]): Category[] {
  return raw.map(([id, name, data]) => ({
    id,
    name,
    words: data.split('|').map((pair) => {
      const [word, hint] = pair.split(':')
      return { word: word.trim(), hint: (hint ?? '').trim(), category: name }
    }),
  }))
}

const BY_LANG: Record<Lang, Category[]> = { pl: build(RAW_PL), en: build(RAW_EN) }

export const categoriesFor = (lang: Lang): Category[] => BY_LANG[lang] ?? BY_LANG.pl

export const customCategoryName = (lang: Lang) => (lang === 'en' ? 'Custom words' : 'Własne hasła')

/** Kategoria z własnych haseł (puste, gdy lista jest pusta). */
export function customCategory(words: string[], lang: Lang): Category | null {
  const name = customCategoryName(lang)
  const list = words.map((w) => w.trim()).filter(Boolean)
  return list.length ? { id: CUSTOM_ID, name, words: list.map((word) => ({ word, hint: '', category: name })) } : null
}

/** Wklejony tekst → lista haseł: po przecinku, średniku albo w nowych liniach, bez powtórzeń. */
export function parseCustomWords(raw: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of raw.split(/[,;\n\r]+/)) {
    const w = part.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40)
    if (!w || seen.has(w.toLowerCase())) continue
    seen.add(w.toLowerCase())
    out.push(w)
    if (out.length >= MAX_CUSTOM_WORDS) break
  }
  return out
}

export const MAX_CUSTOM_WORDS = 300

/** wszystkie id kategorii z obu języków — domyślnie zaznaczone */
export const ALL_CATEGORY_IDS = [...new Set([...BY_LANG.pl, ...BY_LANG.en].map((c) => c.id))]

/** Kategorie dodane po pierwszej wersji (2026-12-22) — dołączane do starych zapisów, które miały zaznaczone wszystko. */
export const NEW_CATEGORY_IDS = ['oboz', 'klamstwa', 'wpadki', 'strachy', 'supermoce', 'seriale', 'marki', 'historia', 'szkola', 'milosc', 'nostalgia', 'cialo']

/** Ile haseł jest w grze; pusty wybór znaczy „ze wszystkich”, tak jak przy losowaniu. */
export function wordCount(lang: Lang, ids: string[]): number {
  const cats = categoriesFor(lang)
  const on = cats.filter((c) => ids.includes(c.id))
  return (on.length ? on : cats).reduce((n, c) => n + c.words.length, 0)
}

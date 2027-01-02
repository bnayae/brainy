/**
 * What there is to know about a country after it was found. Another country is another entry here, and no code: its flag is
 * drawn in flags.ts, and where things are in its paintings is said here. Every fact says where it was read.
 */
/** Its name stands beside it and never on it: so far `under` it, or above it when that is less than nothing, and so far `aside`. */
type Spot = [x: number, y: number, under?: number, aside?: number];
interface Told {
  title: string;
  text: string;
  source: string;
}
/** Something in the painting that people there are proud of. Where it is: x from the middle of the picture, and y from its top. */
export interface Proud extends Told {
  id: string;
  /** The word beside it. */
  name: string;
  up: Spot;
  wide: Spot;
}
/** A moment of its history. */
export interface Moment extends Told {
  id: string;
  /** When, as one says it. */
  when: string;
  name: string;
  /** On cords: the number that is tied into it, as the Inca tied numbers. */
  knots?: number;
}
export interface Journey {
  /** Where the capital is on the map, and where its name stands: on that side of it. */
  capital: Told & { name: string; at: [lon: number, lat: number]; side: "left" | "right" };
  /** How many people live there, in millions, and when they were counted. */
  people: { millions: number; year: number; source: string };
  /** Where the way to what they are proud of stands: at something that one sees beside the globe. */
  door: { up: [x: number, y: number]; wide: [x: number, y: number] };
  proud: readonly Proud[];
  /**
   * What its history hangs on, and what is said before one touches it: cords with knots, or painted sheets, whose picture is in
   * lands.ts. The oldest comes first.
   */
  line: { on: "cords" | "sheets"; text: string; source: string };
  history: readonly Moment[];
}

/** Next to whom one measures: how many people live in Israel, in millions. Read here: Israel's Central Bureau of Statistics. */
export const HOME = {
  millions: 10.3,
  year: 2026,
  source:
    "https://www.timesofisrael.com/ahead-of-rosh-hashanah-israel-population-is-at-10305000-up-1-2-over-last-year/",
};

export const journeys: Readonly<Record<string, Journey>> = {
  BR: {
    capital: {
      name: "ברזיליה",
      at: [-47.88, -15.79],
      side: "right",
      title: "ברזיליה היא עיר הבירה",
      text: "בנו אותה מאפס בכארבע שנים. לפניה הבירה הייתה ריו דה ז'ניירו.",
      source: "https://www.ebsco.com/research-starters/history/brazil-builds-new-capital-city",
    },
    people: {
      millions: 214.2,
      year: 2026,
      source:
        "https://agenciabrasil.ebc.com.br/en/economia/noticia/2026-08/brazils-population-growth-sinks-037-2026",
    },
    door: { up: [134, 420], wide: [290, 190] },
    proud: [
      {
        id: "sugarloaf",
        name: "הר הסוכר",
        title: "ברכבל אל הר הסוכר",
        text: "כבר ב־1912 אנשים עלו אליו ברכבל, אחד הראשונים בעולם.",
        source:
          "https://agenciabrasil.ebc.com.br/en/geral/noticia/2014-10/sugarloaf-cable-car-celebrates-102nd-aniversary",
        up: [132, 312],
        wide: [125, 160],
      },
      {
        id: "waves",
        name: "גלים מאבן",
        title: "מדרכה כמו ים",
        text: "בחוף קופקבנה יש פסיפס של גלים, שחור ולבן, באורך ארבעה קילומטרים.",
        source: "https://www.neh.gov/article/making-promenade-modern-0",
        up: [112, 536],
        wide: [196, 296],
      },
      {
        id: "kites",
        name: "עפיפונים",
        title: "השמיים מתמלאים בעפיפונים",
        text: "בשכונות של ריו ילדים ומבוגרים נפגשים ומעיפים אותם יחד.",
        source: "https://rioonwatch.org/?p=74647",
        up: [82, 236],
        wide: [282, 96],
      },
    ],
    line: {
      on: "sheets",
      text: "חוברות כאלה נקראות קורדל. מוכרים אותן תלויות על חבל. נוגעים בחוברת.",
      source:
        "https://agenciabrasil.ebc.com.br/en/geral/noticia/2018-09/cordel-literature-named-brazil-cultural-heritage",
    },
    history: [
      {
        id: "ships",
        when: "1500",
        name: "ספינות באות",
        title: "ספינות מפורטוגל, 1500",
        text: "עמים רבים כבר חיו כאן. הפורטוגלים הגיעו ואמרו שהארץ שלהם.",
        source: "https://www.worldhistory.org/timeline/Brazil/",
      },
      {
        id: "free",
        when: "1822",
        name: "עצמאות",
        title: "הנסיך שהכריז על עצמאות, 1822",
        text: "הנסיך פדרו אמר שברזיל כבר לא שייכת לפורטוגל. אחרי כשנתיים של מלחמה היא ניצחה.",
        source:
          "https://courses.lumenlearning.com/suny-fmcc-worldcivilization2/chapter/brazilian-independence/",
      },
      {
        id: "chains",
        when: "1888",
        name: "סוף העבדות",
        title: "חוק של חופש, 1888",
        text: "כארבעה מיליון אנשים הובאו מאפריקה בכוח ועבדו כעבדים. החוק הזה אסר את העבדות.",
        source: "https://wilsoncenter.org/blog-post/slavery-brazil",
      },
    ],
  },
  JP: {
    capital: {
      name: "טוקיו",
      at: [139.69, 35.69],
      side: "right",
      title: "טוקיו היא עיר הבירה",
      text: "יותר מ־14 מיליון אנשים גרים בה. זה יותר מאשר בכל ישראל.",
      source: "https://www.english.metro.tokyo.lg.jp/w/000-101-007591",
    },
    people: {
      millions: 123,
      year: 2025,
      source: "https://www.stat.go.jp/english/info/news/20261130.html",
    },
    door: { up: [134, 400], wide: [292, 196] },
    proud: [
      {
        id: "fuji",
        name: "הר פוג'י",
        title: "הר פוג'י",
        text: "כבר מאות שנים אמנים מציירים אותו, וכל אחד רואה הר אחר.",
        source: "https://whc.unesco.org/en/list/1418",
        up: [90, 290],
        wide: [132, 130],
      },
      {
        id: "cherry",
        name: "עצי הדובדבן",
        title: "חגיגה של פריחה",
        text: "כשהם פורחים, משפחות וחברים יושבים תחתיהם ואוכלים יחד.",
        source: "https://www.nippon.com/en/features/jg00010/hanami-flower-viewing.html",
        up: [-124, 330],
        wide: [-320, 146],
      },
      {
        id: "roof",
        name: "גג מקש",
        title: "כפר שלם על גג אחד",
        text: "בכפר שיראקאווה־גו עד 200 שכנים מחליפים יחד את הקש של גג אחד.",
        source: "https://www.mlit.go.jp/tagengo-db/en/R3-00611.html",
        up: [132, 420],
        wide: [292, 200],
      },
    ],
    line: {
      on: "sheets",
      text: "ביפן תולים ציורים על מגילות, ואפשר לגלגל אותן. נוגעים במגילה.",
      source: "https://asia.si.edu/whats-on/blog/posts/an-introduction-to-mounting-japanese-paintings",
    },
    history: [
      {
        id: "peace",
        when: "1600",
        name: "סוף המלחמות",
        title: "קרב סקיגהארה, 1600",
        text: "אחרי הרבה שנות מלחמה ניצח טוקוגאווה איאיאסו. אחריו היו ביפן כ־260 שנה של שלום.",
        source: "https://edolegacytravel.metro.tokyo.lg.jp/about/",
      },
      {
        id: "ships",
        when: "1853",
        name: "אוניות שחורות",
        title: "ארבע אוניות שחורות, 1853",
        text: "יותר מ־200 שנה יפן כמעט לא פגשה זרים. אוניות מאמריקה באו, ואחריהן נפתחו הנמלים.",
        source: "https://history.state.gov/milestones/1830-1860/opening-to-japan",
      },
      {
        id: "tokyo",
        when: "1868",
        name: "שם חדש",
        title: "אדו נהיית טוקיו, 1868",
        text: "השלטון חזר לקיסר. הוא עבר לטירה בעיר אדו, והעיר קיבלה שם חדש: טוקיו.",
        source: "https://www.english.metro.tokyo.lg.jp/w/000-101-007591",
      },
    ],
  },
  EG: {
    capital: {
      name: "קהיר",
      at: [31.24, 30.04],
      side: "left",
      title: "קהיר היא עיר הבירה",
      text: "היא על נהר הנילוס, ואחת הערים הגדולות באפריקה.",
      source: "https://sahistory.org.za/place/cairo-capital-city-egypt",
    },
    people: { millions: 109.5, year: 2026, source: "https://www.egypttoday.com/Article/1/149579" },
    door: { up: [132, 352], wide: [300, 166] },
    proud: [
      {
        id: "pyramids",
        name: "הפירמידות",
        title: "הפירמידה הגדולה",
        text: "בנו אותה לפני כ־4,500 שנה, מיותר משני מיליון אבנים.",
        source: "https://www.nationalgeographic.com/history/article/giza-pyramids",
        up: [62, 262],
        wide: [190, 104],
      },
      {
        id: "nile",
        name: "הנילוס",
        title: "כמעט כולם גרים לידו",
        text: "בלילה רואים מהחלל את אורות הערים, כמו פרח ארוך ומאיר.",
        source: "https://science.nasa.gov/earth/earth-observatory/city-lights-illuminate-the-nile-79807/",
        up: [16, 424, -18],
        wide: [-20, 214, -18],
      },
      {
        id: "dates",
        name: "תמרים",
        title: "תמרים מתוקים",
        text: "מצרים מגדלת יותר תמרים מכל ארץ אחרת בעולם.",
        source: "https://egypt.un.org/en/node/279819",
        up: [-122, 356],
        wide: [-296, 132],
      },
    ],
    line: {
      on: "sheets",
      text: "המצרים כתבו וציירו על פפירוס, שהכינו מצמח שגדל במים. נוגעים בציור.",
      source: "https://www.metmuseum.org/en/essays/papyrus-making-in-egypt",
    },
    history: [
      {
        id: "crown",
        when: "לפני 5100 שנה",
        name: "שני כתרים",
        title: "שתי ארצות נהיות אחת",
        text: "לדרום היה כתר לבן ולצפון כתר אדום. המלך נערמר איחד אותם, ואחריו באו מלכים עם כתר כפול.",
        source:
          "https://www.nationalgeographic.com/history/history-magazine/article/who-was-egypts-first-pharaoh",
      },
      {
        id: "peace",
        when: "לפני 3300 שנה",
        name: "שלום",
        title: "מלחמה, ואחריה שלום",
        text: "מצרים והחיתים נלחמו בקדש, ואף אחד לא ניצח. אחר כך כתבו הסכם שלום וחרתו אותו באבן.",
        source: "https://www.worldhistory.org/article/78/the-battle-of-kadesh--the-first-peace-treaty/",
      },
      {
        id: "canal",
        when: "1869",
        name: "תעלת סואץ",
        title: "דרך מים בין שני ימים, 1869",
        text: "פועלים חפרו אותה עשר שנים. מאז אוניות עוברות בה מהים התיכון לים סוף.",
        source:
          "https://www.smithsonianmag.com/smart-news/how-the-groundbreaking-suez-canal-forever-transformed-the-worlds-shipping-routes-180985273/",
      },
    ],
  },
  TZ: {
    capital: {
      name: "דודומה",
      at: [35.74, -6.17],
      side: "left",
      title: "דודומה היא עיר הבירה",
      text: "הבירה עברה לשם מהעיר דאר א־סלאם, כדי להיות קרובה יותר לכולם.",
      source: "https://weforum.org/agenda/2023/06/dodoma-tanzania-new-capital-city",
    },
    people: {
      millions: 70,
      year: 2026,
      source:
        "https://www.nbs.go.tz/uploads/statistics/documents/en-1764575980-National Projection Report – 2023-2050.pdf",
    },
    door: { up: [136, 366], wide: [290, 176] },
    proud: [
      {
        id: "mountain",
        name: "קילימנג'רו",
        title: "מהיער אל השלג",
        text: "ההר עולה מתוך הסוואנה, עובר דרך יער, ובפסגה שלו יש שלג.",
        source: "https://whc.unesco.org/ES/list/403",
        up: [46, 226],
        wide: [126, 112],
      },
      {
        id: "giraffes",
        name: "ג'ירפות",
        title: "החיה הלאומית",
        text: "לג'ירפות של טנזניה יש כתמים משוננים, כמו עלים של גפן.",
        source: "https://giraffeconservation.org/giraffe-species/masai-giraffe/",
        up: [-112, 424],
        wide: [-236, 204, -18],
      },
      {
        id: "baobab",
        name: "באובב",
        title: "עץ ששומר מים",
        text: "בגשמים הוא אוגר מים בגזע העבה שלו, ולכן הוא נותן פרי גם כשיבש.",
        source: "https://www.oneearth.org/species-of-the-week-african-baobab-tree/",
        up: [-146, 344],
        wide: [-322, 130],
      },
    ],
    line: {
      on: "sheets",
      text: "לבדים כאלה קוראים קנגה, ובדרך כלל כתובות עליהם מילים בסוואהילית. נוגעים בבד.",
      source: "https://www.aramcoworld.com/articles/2017/kangas-woven-voices",
    },
    history: [
      {
        id: "steps",
        when: "ממש מזמן",
        name: "עקבות",
        title: "עקבות מלפני 3.6 מיליון שנה",
        text: "שלושה הלכו על אפר רטוב של הר געש, והעקבות שלהם נשמרו עד היום.",
        source: "https://humanorigins.si.edu/evidence/behavior/footprints/laetoli-footprint-trails",
      },
      {
        id: "kilwa",
        when: "לפני 700 שנה",
        name: "קילווה",
        title: "עיר של סוחרים",
        text: "בקילווה החליפו זהב ושנהב בחרסינה מסין ובכלים מפרס. נוסע אחד כתב שהיא מהיפות בעולם.",
        source: "https://whc.unesco.org/en/list/144",
      },
      {
        id: "union",
        when: "1964",
        name: "איחוד",
        title: "שתי ארצות נהיות אחת, 1964",
        text: "הנשיא ניררה ערבב בכד אדמה מטנגניקה ומזנזיבר. משני השמות יצא שם אחד: טנזניה.",
        source:
          "https://thecitizen.co.tz/tanzania/magazines/sound-living/the-people-behind-the-union-ceremony-2508598",
      },
    ],
  },
  PE: {
    capital: {
      name: "לימה",
      at: [-77.04, -12.05],
      side: "left",
      title: "לימה היא עיר הבירה",
      text: "היא על חוף האוקיינוס השקט.",
      source: "https://www.newworldencyclopedia.org/entry/Lima,_Peru",
    },
    people: {
      millions: 34.2,
      year: 2025,
      source:
        "https://andina.pe/agencia/noticia-poblacion-total-del-peru-se-eleva-a-34-millones-157-mil-732-habitantes-informa-inei-1077241.aspx",
    },
    door: { up: [82, 447], wide: [186, 236] },
    proud: [
      {
        id: "cloth",
        name: "אריגים",
        title: "אורגים כמו לפני מאות שנים",
        text: "באי טקילה כולם אורגים: נשים וגברים, צעירים ומבוגרים.",
        source: "https://ich.unesco.org/en/RL/taquile-and-its-textile-art-00166",
        up: [82, 447],
        wide: [252, 236, -18],
      },
      {
        id: "potatoes",
        name: "תפוחי אדמה",
        title: "אלפי סוגים של תפוחי אדמה",
        text: "בהרי האנדים מגדלים יותר מ־4,000 סוגים, בהרבה צבעים וצורות.",
        source: "https://cipotato.org/potato/native-potato-varieties/",
        up: [-106, 462, -18],
        wide: [-296, 240, -18],
      },
      {
        id: "alpaca",
        name: "אלפקות",
        title: "צמר של אלפקות",
        text: "פרו מייצרת יותר צמר אלפקה מכל ארץ אחרת בעולם.",
        source:
          "https://peru.info/en-us/foreign-trade/news/7/32/peru-is-the-world-s-leading-producer-of-alpaca-fiber",
        up: [26, 420],
        wide: [186, 236],
      },
    ],
    line: {
      on: "cords",
      text: "האינקה קשרו מספרים על חוטים. נוגעים בחוט, וכל חוט מספר על זמן אחר.",
      source: "https://smarthistory.org/?p=62478",
    },
    // They hang as the years go: who reads from the right begins with the oldest.
    history: [
      {
        id: "inca",
        when: "לפני 600 שנה",
        name: "האינקה",
        knots: 600,
        title: "ממלכת האינקה",
        text: "מהעיר קוסקו צמחה ממלכה ענקית. מספרים זכרו בה בקשרים על חוטים.",
        source: "https://smarthistory.org/?p=62478",
      },
      {
        id: "spain",
        when: "1532",
        name: "הספרדים",
        knots: 1532,
        title: "הספרדים באים, 1532",
        text: "הם שבו את מלך האינקה, כבשו את הממלכה, ופרו נהייתה מושבה של ספרד.",
        source: "https://www.worldhistory.org/article/915/pizarro--the-fall-of-the-inca-empire/",
      },
      {
        id: "free",
        when: "1824",
        name: "עצמאות",
        knots: 1824,
        title: "קרב איאקוצ'ו, 1824",
        text: "צבא העצמאות ניצח את צבא ספרד, ופרו הפסיקה להיות מושבה שלה.",
        source: "https://www.ebsco.com/research-starters/military-history-and-science/battle-ayacucho",
      },
    ],
  },
  IS: {
    capital: {
      name: "רייקיאוויק",
      at: [-21.94, 64.15],
      side: "left",
      title: "רייקיאוויק היא עיר הבירה",
      text: "היא הבירה הכי צפונית בעולם של מדינה עצמאית.",
      source: "https://guinnessworldrecords.com/world-records/65049-most-northerly-capital-city",
    },
    people: {
      millions: 0.3965,
      year: 2026,
      source: "https://statice.is/publications/news-archive/inhabitants/population-in-the-2nd-quarter-2026/",
    },
    door: { up: [140, 404], wide: [286, 186] },
    proud: [
      {
        id: "puffins",
        name: "תוכי ים",
        title: "האי של תוכי הים",
        text: "מיליוני תוכי ים באים לקנן באיסלנד מדי שנה.",
        source: "https://fuglavernd.is/english/puffins/",
        up: [-118, 436],
        wide: [-292, 172, -18],
      },
      {
        id: "house",
        name: "בית מדשא",
        title: "בית עטוף בדשא",
        text: "כמעט לא היה עץ לבנייה, אז בנו קירות עבים מאדמה ומדשא. הם גם שמרו על החום.",
        source: "https://whc.unesco.org/fr/listesindicatives/5589",
        up: [142, 420],
        wide: [286, 186],
      },
      {
        id: "falls",
        name: "מפל",
        title: "חשמל ממים ומחום",
        text: "כמעט כל החשמל בא ממים זורמים ומהחום שבתוך האדמה.",
        source: "https://government.is/topics/business-and-industry/energy",
        up: [124, 318],
        wide: [112, 160, -18],
      },
    ],
    line: {
      on: "sheets",
      text: "לפני 800 שנה כתבו כאן סיפורים על עור של עגלים. נוגעים בדף.",
      source: "https://www.eurekalert.org/news-releases/1068619",
    },
    history: [
      {
        id: "ship",
        when: "874",
        name: "מתיישבים",
        title: "המתיישבים הראשונים, 874",
        text: "אינגולפור ארנרסון הגיע בספינה, ובנה את ביתו במקום שבו עומדת היום הבירה.",
        source: "https://www.worldhistory.org/article/1310/the-vikings-in-iceland/",
      },
      {
        id: "thing",
        when: "930",
        name: "אספה",
        title: "מחליטים יחד, 930",
        text: "אנשים מכל האי נפגשו בשדה סלעים וקבעו חוקים יחד. זה אחד הפרלמנטים הראשונים בעולם.",
        source: "https://www.worldhistory.org/article/1310/the-vikings-in-iceland/",
      },
      {
        id: "fish",
        when: "1976",
        name: "מלחמת הדגים",
        title: "מריבה על דגים, 1976",
        text: "איסלנד ובריטניה רבו מי ידוג בים. ספינות של איסלנד חתכו רשתות, ובסוף בריטניה ויתרה.",
        source:
          "https://www.usni.org/magazines/proceedings/2023/february/cod-wars-and-lessons-maritime-counterinsurgency",
      },
    ],
  },
  GR: {
    capital: {
      name: "אתונה",
      at: [23.73, 37.98],
      side: "right",
      title: "אתונה היא עיר הבירה",
      text: "לפני כ־2,500 שנה התחילו בה להחליט יחד. קראו לזה דמוקרטיה, שלטון העם.",
      source: "https://www.ebsco.com/research-starters/geography-and-cartography/athens-greece",
    },
    people: {
      millions: 10.4,
      year: 2026,
      source:
        "https://en.protothema.gr/2026/12/18/greeces-population-falls-by-0-1-as-nearly-one-in-four-residents-is-aged-65-or-over/",
    },
    door: { up: [136, 404], wide: [318, 186] },
    proud: [
      {
        id: "sea",
        name: "הים",
        title: "שומרים על הים",
        text: "בים של יוון חיים צבי ים וכלבי ים נדירים, ויש שמורות ששומרות עליהם.",
        source: "https://kids.nationalgeographic.com/explore/countries/greece/",
        up: [56, 256],
        wide: [134, 196],
      },
      {
        id: "olive",
        name: "עץ זית",
        title: "זקן ועדיין נותן זיתים",
        text: "בכרתים יש עץ זית בן 2,000 שנה לפחות, ועד היום גדלים עליו זיתים.",
        source: "https://atlasobscura.com/places/olive-tree-of-vouves",
        up: [-128, 352],
        wide: [-322, 150],
      },
      {
        id: "house",
        name: "בית לבן",
        title: "למה הבתים לבנים?",
        text: "הלבן מחזיר את אור השמש, ולכן קריר יותר בפנים.",
        source: "https://greekreporter.com/2026/05/10/why-greek-island-houses-blue-white/",
        up: [136, 412],
        wide: [318, 186],
      },
    ],
    line: {
      on: "sheets",
      text: "ביוון העתיקה ציירו על לוחות מחרס ותלו אותם בחורים שלמעלה. נוגעים בלוח.",
      source: "https://art.thewalters.org/detail/19887",
    },
    history: [
      {
        id: "games",
        when: "לפני 2800 שנה",
        name: "אולימפיאדה",
        title: "האולימפיאדה הראשונה",
        text: "היה בה רק מרוץ אחד. בזמן המשחקים הכריזו על הפסקה במלחמות.",
        source: "https://www.worldhistory.org/Olympic_Games/",
      },
      {
        id: "marathon",
        when: "לפני 2500 שנה",
        name: "מרתון",
        title: "קרב מרתון",
        text: "צבא פרס הגיע בים, והיוונים ניצחו. האגדה על הרץ שהביא את הבשורה נתנה למרוץ המרתון את שמו.",
        source: "https://www.worldhistory.org/marathon/",
      },
      {
        id: "free",
        when: "1821",
        name: "עצמאות",
        title: "המלחמה על העצמאות, 1821",
        text: "היוונים קמו נגד האימפריה העות'מאנית. אחרי כמעט עשר שנים יוון הייתה מדינה עצמאית.",
        source: "https://newworldencyclopedia.org/entry/Greek_War_of_Independence",
      },
    ],
  },
  NO: {
    capital: {
      name: "אוסלו",
      at: [10.75, 59.91],
      side: "right",
      title: "אוסלו היא עיר הבירה",
      text: "היא בקצה של פיורד ארוך, ויותר מחצי ממנה יערות ופארקים.",
      source: "https://www.uio.no/english/studies/study-at-uio/nature.html",
    },
    people: { millions: 5.65, year: 2026, source: "https://www.ssb.no/en/folkemengde" },
    door: { up: [140, 396], wide: [316, 170] },
    proud: [
      {
        id: "fjord",
        name: "פיורד",
        title: "עמק שהים נכנס אליו",
        text: "קרחונים ענקיים חפרו עמקים עמוקים, והים מילא אותם. הקירות מתנשאים עד 1,400 מטר.",
        source: "https://whc.unesco.org/en/list/1195",
        up: [6, 262],
        wide: [70, 168],
      },
      {
        id: "boat",
        name: "סירת עץ",
        title: "סירה מקרשים שעולים זה על זה",
        text: "כך בונים סירות בצפון כבר כמעט 2,000 שנה, בלי לשנות הרבה.",
        source: "https://ich.unesco.org/en/RL/nordic-clinker-boat-traditions-01686",
        up: [78, 440],
        wide: [228, 222],
      },
      {
        id: "roof",
        name: "גג עם דשא",
        title: "גג שגדל עליו דשא",
        text: "מתחת לאדמה יש קליפה של עץ לבנה, והיא לא נותנת למים לעבור.",
        source: "https://en.wikipedia.org/wiki/Sod_roof",
        up: [146, 340],
        wide: [330, 130],
      },
    ],
    line: {
      on: "sheets",
      text: "בנורווגיה אורגים ציורים מצמר כבר יותר מ־800 שנה. נוגעים בשטיח.",
      source: "https://nasjonalmuseet.no/en/collection/object/OK-02862",
    },
    history: [
      {
        id: "ship",
        when: "לפני 1200 שנה",
        name: "ויקינגים",
        title: "ספינה של ויקינגים",
        text: "בנו אותה מעץ אלון בערך בשנת 820. היא נקברה באדמה, ומצאו אותה אחרי יותר מאלף שנה.",
        source:
          "https://www.nationalgeographic.com/history/world-history-magazine/article/viking-oseberg-ship",
      },
      {
        id: "law",
        when: "1814",
        name: "חוקה",
        title: "חוקה ויום חג, 1814",
        text: "ב־17 במאי נורווגיה כתבה לעצמה חוקה. מאז חוגגים בו, וילדים צועדים עם דגלים.",
        source: "https://www.visitnorway.com/typically-norwegian/norways-national-day",
      },
      {
        id: "clip",
        when: "1942",
        name: "אטב נייר",
        title: "מורים ואטב נייר, 1942",
        text: "גרמניה הנאצית כבשה את נורווגיה. מורים סירבו ללמד לפי הכיבוש, וענדו אטב: אנחנו ביחד.",
        source:
          "https://medium.com/memory-action/why-did-norwegian-teachers-wear-paper-clips-during-world-war-ii-5a9aa379e293",
      },
    ],
  },
  CA: {
    capital: {
      name: "אוטווה",
      at: [-75.7, 45.42],
      side: "left",
      title: "אוטווה היא עיר הבירה",
      text: "השם בא כנראה ממילה של עם האלגונקין, שפירושה לסחור.",
      source: "https://thecanadianencyclopedia.ca/en/article/Ottawa",
    },
    people: {
      millions: 41.9,
      year: 2026,
      source:
        "https://www.cp24.com/news/canada/2026/12/16/statcan-reports-population-up-01-per-cent-at-41859936-in-third-quarter/",
    },
    door: { up: [112, 392], wide: [300, 190] },
    proud: [
      {
        id: "beaver",
        name: "בונה",
        title: "בונה וסמל של ארץ",
        text: "הבונה מקים סכרים בנחלים. מאז 1975 הוא סמל רשמי של קנדה.",
        source: "https://www.canada.ca/en/canadian-heritage/services/official-symbols-canada.html",
        up: [-98, 462, -24],
        wide: [-305, 238, -34],
      },
      {
        id: "canoe",
        name: "קאנו",
        title: "סירה מקליפה של עץ",
        text: "עמים ראשונים בנו קאנו מקליפת עץ לבנה. הוא קל, ואפשר לשאת אותו מנהר לנהר.",
        source: "https://thecanadianencyclopedia.ca/en/article/birchbark-canoe",
        up: [71, 390, 56, -12],
        wide: [292, 172, 14, -54],
      },
      {
        id: "hockey",
        name: "מקל הוקי",
        title: "מקל מחתיכת עץ אחת",
        text: "בני המיקמאק עשו מקלות הוקי מהגזע ומהשורש של עץ אחד, ולכן הם היו חזקים מאוד.",
        source: "https://canadashistory.ca/explore/first-nations-inuit-metis/the-mi-kmaw-hockey-stick",
        up: [166, 420, 22, -16],
        wide: [372, 200, 20],
      },
    ],
    line: {
      on: "sheets",
      text: "אמנים אינואיטים חורטים ציור באבן, ומדפיסים אותו על נייר. נוגעים בהדפס.",
      source: "https://historymuseum.ca/capedorsetprints/history/1950s.php",
    },
    history: [
      {
        id: "peace",
        when: "1701",
        name: "השלום הגדול",
        title: "השלום הגדול במונטריאול, 1701",
        text: "ההאודנושוני, הצרפתים ועוד עמים נלחמו כמעט מאה שנה. כ־40 עמים באו ועשו שלום.",
        source: "https://www.historymuseum.ca/blog/great-peace-of-montreal/",
      },
      {
        id: "union",
        when: "1867",
        name: "איחוד",
        title: "מושבות מתאחדות, 1867",
        text: "שלוש מושבות של בריטניה התאחדו לקנדה. את העמים הראשונים לא שיתפו בהחלטה.",
        source:
          "https://thecanadianencyclopedia.ca/index.php/en/article/confederation-plain-language-summary",
      },
      {
        id: "nunavut",
        when: "1999",
        name: "נונאווט",
        title: "הארץ שלנו, 1999",
        text: "המפה של קנדה צוירה מחדש, ונוסף בה נונאווט. בשפה של האינואיטים זה הארץ שלנו.",
        source: "https://canadashistory.ca/explore/politics-law/the-creation-of-nunavut",
      },
    ],
  },
  MX: {
    capital: {
      name: "מקסיקו סיטי",
      at: [-99.13, 19.43],
      side: "left",
      title: "מקסיקו סיטי היא עיר הבירה",
      text: "היא נבנתה על קרקעית של אגם עתיק, והיא שוקעת קצת בכל שנה.",
      source:
        "https://www.opb.org/article/2026/05/01/mexico-city-is-sinking-so-quickly-it-can-be-seen-from-space/",
    },
    people: {
      millions: 130.9,
      year: 2025,
      source: "https://www.inegi.org.mx/contenidos/saladeprensa/boletines/2026/ei/EIC2025-def_CP.pdf",
    },
    door: { up: [118, 352], wide: [300, 176] },
    proud: [
      {
        id: "skull",
        name: "גולגולת סוכר",
        title: "מתוק לזכר מי שאהבו",
        text: "ביום המתים שמים על השולחן גולגולות צבעוניות מסוכר. על חלק מהן כתוב שם.",
        source: "https://www.mexicodesconocido.com.mx/calaveras-de-azucar.html",
        up: [116, 384, -20],
        wide: [332, 169, -20],
      },
      {
        id: "cactus",
        name: "קקטוס",
        title: "עטלפים באים לשתות",
        text: "בלילה הם שותים צוף מהפרחים של הקקטוסים. בלי העטלפים לא היו להרבה מהם פירות.",
        source: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2803642",
        up: [-131, 320, -20, 92],
        wide: [-346, 110, 0, 96],
      },
      {
        id: "marigold",
        name: "ציפורני חתול",
        title: "פרח שמראה את הדרך",
        text: "השם סמפסוצ'יל אומר עשרים פרחים. מספרים שהפרחים מראים למתים את הדרך הביתה.",
        source: "https://nuevaescuelamexicana.sep.gob.mx/contenido/recurso/florecitas-del-sol-cempasuchil/",
        up: [52, 430, 30],
        wide: [273, 212, 8, -44],
      },
    ],
    line: {
      on: "sheets",
      text: "אמנים מעם הנאווה מציירים על אמטה, נייר מקליפה של עץ. נוגעים בציור.",
      source: "https://mexiconewsdaily.com/?p=143596",
    },
    history: [
      {
        id: "eagle",
        when: "1325",
        name: "נשר על קקטוס",
        title: "עיר על אי באגם, 1325",
        text: "בני המשיקה בנו עיר על אי. באגדה נשר על קקטוס הראה להם איפה, והוא על דגל מקסיקו.",
        source:
          "https://www.ksat.com/news/world/2025/11/15/why-a-centuries-old-mexica-myth-became-mexicos-enduring-symbol/",
      },
      {
        id: "spain",
        when: "1521",
        name: "הספרדים",
        title: "הספרדים באים, 1521",
        text: "ספרדים ועמים שכנים, כמו אנשי טלשקלה, ניצחו את המשיקה. על העיר נבנתה מקסיקו סיטי.",
        source: "https://www.worldhistory.org/article/2028/the-fall-of-tenochtitlan/",
      },
      {
        id: "bell",
        when: "1810",
        name: "הפעמון",
        title: "הפעמון של העצמאות, 1810",
        text: "הכומר הידלגו צלצל בפעמון וקרא לאנשים לקום. ב־1821 מקסיקו הייתה עצמאית מספרד.",
        source: "https://www.eluniversal.com.mx/english/story-behind-mexicos-independence-day/",
      },
    ],
  },
  NL: {
    capital: {
      name: "אמסטרדם",
      at: [4.9, 52.37],
      side: "left",
      title: "אמסטרדם היא עיר הבירה",
      text: "הממשלה דווקא יושבת בעיר אחרת, האג.",
      source: "https://www.ebsco.com/research-starters/geography-and-cartography/amsterdam-netherlands",
    },
    people: {
      millions: 18.2,
      year: 2026,
      source: "https://www.cbs.nl/en-gb/news/2026/44/population-growth-slows-for-fourth-consecutive-year",
    },
    door: { up: [144, 407], wide: [353, 190] },
    proud: [
      {
        id: "windmill",
        name: "טחנת רוח",
        title: "טחנה ששואבת מים",
        text: "האדמה כאן נמוכה. הרוח סובבה את הטחנה, והטחנה העלתה את המים מהשדות אל הנהר.",
        source: "https://kinderdijk.com/about-kinderdijk/story/windmills-pumps",
        up: [-103, 360, 40, 84],
        wide: [-321, 130, 10, 90],
      },
      {
        id: "bicycle",
        name: "אופניים",
        title: "יותר אופניים מאנשים",
        text: "גרים בה כ־18 מיליון אנשים, ויש להם יותר מ־22 מיליון זוגות אופניים.",
        source: "https://government.nl/topics/bicycles",
        up: [91, 444, 28],
        wide: [306, 222, 12, -46],
      },
      {
        id: "tulips",
        name: "צבעונים",
        title: "פרח שבא מרחוק",
        text: "הצבעונים הגיעו מהאימפריה העות'מאנית. ב־1593 שתל אותם חוקר צמחים בגן בעיר ליידן.",
        source: "https://amsterdamtulipmuseum.com/pages/part-3-arriving-in-holland",
        up: [-138, 464, 28],
        wide: [-352, 240, -12, 128],
      },
    ],
    line: {
      on: "sheets",
      text: "בהולנד ציירו תמונות בכחול על אריחים, וקישטו בהם את קירות הבית. נוגעים באריח.",
      source: "https://www.vam.ac.uk/articles/delftware-tiles",
    },
    history: [
      {
        id: "peace",
        when: "1648",
        name: "שלום",
        title: "שלום אחרי 80 שנה, 1648",
        text: "ההולנדים וספרד נלחמו כ־80 שנה. בעיר מינסטר הם נשבעו לשלום, והולנד הייתה עצמאית.",
        source: "https://www.rijksmuseum.nl/en/collection/SK-C-1683",
      },
      {
        id: "chains",
        when: "1863",
        name: "סוף העבדות",
        title: "סוף העבדות, 1863",
        text: "החוק אסר להחזיק עבדים בסורינאם, מושבה של הולנד. רבים נאלצו לעבוד שם עוד עשר שנים.",
        source: "https://www.iamsterdam.com/en/whats-on/festivals-and-events/about-keti-koti",
      },
      {
        id: "dike",
        when: "1932",
        name: "הסכר הגדול",
        title: "ים נהיה אגם, 1932",
        text: "סכר באורך 32 קילומטרים סגר מפרץ גדול של הים. המים שמאחוריו נהיו אגם.",
        source:
          "https://www.rijkswaterstaat.nl/water/waterbeheer/bescherming-tegen-het-water/waterkeringen/dijken/afsluitdijk",
      },
    ],
  },
  US: {
    capital: {
      name: "וושינגטון",
      at: [-77.04, 38.91],
      side: "left",
      title: "וושינגטון היא עיר הבירה",
      text: "היא לא שייכת לאף מדינה ממדינות הארץ. הנשיא הראשון, ג'ורג' וושינגטון, בחר את המקום.",
      source: "https://www.smithsonianmag.com/travel/washington-dc-history-and-heritage-179311951/",
    },
    people: {
      millions: 342.3,
      year: 2026,
      source: "https://content.govdelivery.com/accounts/USCENSUS/bulletins/436c294",
    },
    door: { up: [123, 372], wide: [334, 159] },
    proud: [
      {
        id: "condor",
        name: "קונדור",
        title: "הקונדור חזר לשמיים",
        text: "ב־1982 נשארו בטבע רק 22. גידלו גוזלים ושחררו אותם, ושוב רואים קונדורים בגרנד קניון.",
        source: "https://www.azgfd.com/?p=3891",
        up: [63, 236, 40],
        wide: [186, 133, 40],
      },
      {
        id: "glove",
        name: "כפפת בייסבול",
        title: "הכפפה שהתביישו בה",
        text: "ב־1875 שחקן בייסבול אחד לבש כפפה, וקצת התבייש בה. אחר כך כולם התחילו ללבוש.",
        source: "https://www.smithsonianmag.com/arts-culture/the-invention-of-the-baseball-mitt-12799848/",
        up: [140, 438, 34, -14],
        wide: [339, 217, 2, -90],
      },
      {
        id: "layers",
        name: "שכבות סלע",
        title: "ספר עם דפים מאבן",
        text: "כל שכבה היא כמו דף. בתחתית הקניון יש אבנים בנות יותר ממיליארד וחצי שנה.",
        source: "https://www.nps.gov/grca/learn/education/geology.htm",
        up: [-36, 300, 34],
        wide: [-141, 176, 34],
      },
    ],
    line: {
      on: "sheets",
      text: "הרייט פאוארס תפרה סיפורים בשמיכות, תמונה בכל ריבוע. נוגעים בשמיכה.",
      source: "https://www.georgiaencyclopedia.org/articles/arts-culture/harriet-powers-1837-1910/",
    },
    history: [
      {
        id: "havasupai",
        when: "לפני מאות שנים",
        name: "הוואסופאי",
        title: "העם של המים הכחולים ירוקים",
        text: "בני ההוואסופאי חיים באזור הקניון כבר מאות שנים. הכפר שלהם נמצא בתוכו גם היום.",
        source: "https://theofficialhavasupaitribe.com/About-Supai/about-supai.html",
      },
      {
        id: "free",
        when: "1776",
        name: "עצמאות",
        title: "הכרזת העצמאות, 1776",
        text: "13 מושבות הודיעו ב־4 ביולי שהן לא שייכות עוד לבריטניה. כך התחילה ארץ חדשה.",
        source: "https://history.state.gov/milestones/1776-1783/declaration",
      },
      {
        id: "chains",
        when: "1865",
        name: "סוף העבדות",
        title: "סוף העבדות, 1865",
        text: "בסוף מלחמת האזרחים הוסיפו לחוקה שורה חדשה, והיא ביטלה את העבדות.",
        source: "https://www.archives.gov/milestone-documents/13th-amendment",
      },
    ],
  },
  MG: {
    capital: {
      name: "אנטננריבו",
      at: [47.52, -18.91],
      side: "right",
      title: "אנטננריבו היא עיר הבירה",
      text: "השם שלה אומר עיר של אלף. המלך אנדריאנג'קה הקים אותה לפני כ־400 שנה, במקום גבוה.",
      source: "https://www.ebsco.com/research-starters/geography-and-cartography/antananarivo-madagascar",
    },
    people: { millions: 32.9, year: 2025, source: "https://fr.allafrica.com/stories/202601200253.html" },
    door: { up: [137, 414], wide: [347, 196] },
    proud: [
      {
        id: "sifaka",
        name: "סיפקה לבנה",
        title: "סיפקה רוקדת",
        text: "על הקרקע היא קופצת הצידה על שתי רגליים, והזרועות שלה מורמות.",
        source:
          "https://www.worldwildlife.org/news/magazine/winter-2024/in-madagascar-community-members-help-protect-a-rare-lemur/",
        up: [-111, 360, 12, 74],
        wide: [-270, 140, 10, 84],
      },
      {
        id: "baobab",
        name: "באובב",
        title: "אם היער",
        text: "כך קוראים במלגשית לבאובב הענק. שישה מיני באובב גדלים בטבע רק במדגסקר.",
        source:
          "https://www.livescience.com/planet-earth/plants/avenue-of-the-baobabs-madagascars-natural-monument-with-dozens-of-mother-of-the-forest-trees",
        up: [-31, 265, 68],
        wide: [-61, 146, 56],
      },
      {
        id: "rice",
        name: "שדות אורז",
        title: "אורז בבוקר, בצהריים ובערב",
        text: "אורז הוא המאכל העיקרי כאן. הרבה משפחות אוכלות אותו שלוש פעמים ביום.",
        source: "https://ricetoday.irri.org/?p=2901",
        up: [70, 445, 26],
        wide: [266, 222, -2, -66],
      },
    ],
    line: {
      on: "sheets",
      text: "במדגסקר אורגים בדי משי צבעוניים. לבד קוראים לאמבה. נוגעים בבד.",
      source: "https://smarthistory.org/?p=57999",
    },
    history: [
      {
        id: "sail",
        when: "לפני 1300 שנה",
        name: "מעבר לים",
        title: "באים מעבר לים",
        text: "לפני 1,300 שנה לפחות הפליגו לכאן אנשים מאסיה, ואחרים באו מאפריקה. יחד הם העם המלגשי.",
        source: "https://archaeology.org/issues/january-february-2027/features/madagascars-many-lives/",
      },
      {
        id: "treaty",
        when: "1817",
        name: "הסכם",
        title: "הסכם נגד סחר בעבדים, 1817",
        text: "המלך רדאמה חתם עם בריטניה על הסכם: לא מוכרים עוד אנשים מהאי כעבדים לארצות אחרות.",
        source:
          "https://kingscollections.org/exhibitions/specialcollections/voyage-to-madagascar-thomas-locke-lewis-and-the-anglo-merina-treaty-of-1817/an-imperial-presence-on-the-island/historical-context",
      },
      {
        id: "free",
        when: "1960",
        name: "עצמאות",
        title: "יום העצמאות, 1960",
        text: "מדגסקר הייתה מושבה של צרפת. ב־26 ביוני היא נהייתה ארץ עצמאית.",
        source: "https://independance.africamuseum.be/en/node/171",
      },
    ],
  },
};

/** So many people, as one says it. */
export const saysMany = (millions: number) =>
  millions < 1 ? `${Math.round(millions * 10) * 100} אלף` : `${Math.round(millions)} מיליון`;
/** One figure for every ten million, and a part of one for what is over. Less than half a million over is nobody. */
export function peopleOf(millions: number): number[] {
  if (millions < 1) return [millions / 10];
  const tenths = Math.round(millions);
  const full = Math.floor(tenths / 10);
  const over = (tenths % 10) / 10;
  return [...Array<number>(full).fill(1), ...(over ? [over] : [])];
}
/** The most places that a number on a cord has. */
export const KNOTS = 4;
/** How many knots are in every place of a cord, from the top: thousands, hundreds, tens and ones. */
export const knotsOf = (n: number): number[] => [...String(n)].map(Number);

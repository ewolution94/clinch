import type { Lang } from "./settings";

/**
 * Interface copy, in both languages.
 *
 * Football vocabulary deliberately stays English — Wild Card, Bye, Touchdown,
 * Seed, Division. That isn't laziness: RTL, ran and every German NFL broadcast
 * use the English terms, and "Erstrunden-Freilos" for a bye reads as a
 * translation exercise rather than as how anyone talks about the sport. The
 * interface around them translates; the game's own words don't.
 *
 * Flat keys, one table, following PLANUM's lib/planner-translations.ts.
 */
export const STRINGS = {
  en: {
    /* chrome */
    tagline: "WHO'S IN, WHO'S OUT",
    views: "Views",
    live: "LIVE",
    settings: "Settings",
    close: "Close",

    /* routes — one label per view, at every width. The nav scrolls sideways
       when they don't all fit, rather than abbreviating them down to fit an
       arbitrary phone. */
    routeStandings: "Standings",
    routeWeek: "Week Schedule",
    routeTeam: "Team Schedule",
    routePlayoffs: "In the Field",
    routeBracket: "Playoffs",
    routeStats: "Stats",

    /* team schedule */
    teamSchedule: "A TEAM'S SEASON",
    pickTeam: "Pick a team",
    teamScheduleFailed: "Couldn't load that team's schedule",
    teamScheduleEmpty: "Pick a team above to see their whole season — every game played, every game still to come.",
    teamFavouriteHint: "No favourite team yet. Set one and this view opens on it.",
    openSettings: "Open settings",
    byeWeek: "BYE",
    nextUp: "NEXT",
    played: "PLAYED",
    toCome: "TO COME",

    /* stats */
    statsLeaders: "Leaders",
    statsTeams: "Team ranks",
    statsSeason: "The season in numbers",
    statsTabPlayers: "Players",
    statsTabTeams: "Teams",
    statsRegular: "Regular season",
    statsThrough: "Regular season, through week {n}",
    statsFailed: "Couldn't load the stats",
    statsNotYet: "The stats start with the season's first game.",
    statsKind: "Kind of stat",
    statsAll: "All",
    statsAttack: "Attack",
    statsDefence: "Defence",
    statsDiscipline: "Discipline",
    showTop: "Show top {n}",
    showAll: "Show all {n}",
    showLess: "Show less",
    perGame: "per game",
    fewestFirst: "fewest first",
    ratingRule: "14+ throws a game",
    rankOf32: "rank of 32",
    playerStats: {
      passingYards: "Passing yards",
      passingTouchdowns: "Passing touchdowns",
      passerRating: "Passer rating",
      rushingYards: "Rushing yards",
      rushingTouchdowns: "Rushing touchdowns",
      receivingYards: "Receiving yards",
      receptions: "Catches",
      receivingTouchdowns: "Receiving touchdowns",
      sacks: "Sacks",
      interceptions: "Interceptions",
      tackles: "Tackles",
      touchdowns: "Touchdowns, all kinds",
    },
    teamStats: {
      points: "Points scored",
      pointsAllowed: "Points allowed",
      yards: "Yards gained",
      yardsAllowed: "Yards allowed",
      passing: "Passing yards",
      rushing: "Rushing yards",
      thirdDowns: "Third downs made",
      turnovers: "Turnover margin",
      sacks: "Sacks made",
      penalties: "Penalty yards",
    },
    /* the same ten in a fifth of a phone's width */
    teamStatsShort: {
      points: "Points scored",
      pointsAllowed: "Points allowed",
      yards: "Yards gained",
      yardsAllowed: "Yards allowed",
      passing: "Passing yards",
      rushing: "Rushing yards",
      thirdDowns: "Third downs",
      turnovers: "Turnover margin",
      sacks: "Sacks made",
      penalties: "Penalty yards",
    },
    mapBoth: "Good at both",
    mapDefence: "Defence carries",
    mapAttack: "Attack carries",
    mapNeither: "Neither",
    mapScored: "scored",
    mapAllowed: "allowed",
    mapCaption:
      "Further right scores more per game, further up allows less. The lines are the league average.",
    factPlayed: "{n} games played",
    factAverage: "points in an average game",
    factHome: "won by the home team",
    factHomeOf: "{n} of {total}, neutral grounds left out",
    factClose: "games decided by one score",
    factCloseOf: "{pct} finished 8 points apart or closer",
    factOvertime: "games went to overtime",
    factTies: "{n} of them ended level",
    factTie: "One of them ended level",
    factNoTies: "None of them ended level",
    factWildest: "points in the wildest game, {score}",
    factBlowout: "points, the biggest win, {score}",
    factAfterFirst: "points down after the first quarter and still won, {score}",
    factAtHalf: "points down at half-time and still won, {score}",
    factAfterThird: "points down after three quarters and still won, {score}",
    factRun: "wins in a row, the longest run",
    factRunTeams: "{n} teams",
    factGame: "{away} at {home}, week\u00a0{week}",

    /* how the schedule is made */
    scheduleHowTitle: "HOW THE SCHEDULE IS MADE",
    scheduleHowRules: [
      {
        title: "Six in your own division",
        body: "Two against each of the three teams you share a division with, one home and one away. More than a third of the season before anything else is decided.",
      },
      {
        title: "Two whole divisions",
        body: "Four games against every team in one other division in your conference, and four against every team in one division of the other. Both rotate — three years to come round inside a conference, four across them — so every team meets all thirty-one others within four years.",
      },
      {
        title: "Three from last year's table",
        body: "Two against the teams that finished where you did, in your conference's two remaining divisions, and one more against a same-place finisher from the other conference. It is how the league evens out who gets the hard year.",
      },
      {
        title: "Nine home games, or eight",
        body: "Seventeen won't split evenly, so one conference hosts nine and the other eight, and they swap each year. Which day and kickoff each game lands on is settled separately with the broadcasters, and some late-season games still move.",
      },
    ],
    scheduleHowSource: "The NFL publishes this formula; nothing here is read off the fixtures.",

    applyLiveScores: "APPLY LIVE SCORES",
    liveScoresOn: "LIVE SCORES APPLIED",
    liveScoresNote:
      "The table counts games in progress as if they ended now. Records and seeds move with the score; teams that come out level keep the order the NFL's tiebreakers already gave them, which the real result may not.",
    refresh: "Refresh",
    refreshing: "Refreshing",

    /* season archive */
    season: "Season",
    thisSeason: "This season",
    archive: "ARCHIVE",
    archiveNote:
      "The {year} season, finished — final table, every result, and the bracket as it was played.",
    backToCurrent: "BACK TO THIS SEASON",
    archiveFailed: "Couldn't load that season",

    /* loading + errors */
    loadingLeague: "Loading the league",
    loadingWeek: "Loading week",
    loadingGame: "Loading game detail",
    weekFailed: "Couldn't load this week",
    cantReach: "Can't reach the server",
    retrying: "RETRYING",
    staleData:
      "Showing the last good data — the league feed didn't answer on the most recent refresh.",
    gameFailed: "COULDN'T LOAD THIS GAME",

    /* standings */
    conference: "Conference",
    home: "Home",
    away: "Away",
    pointsFor: "Points for",
    pointsAgainst: "Against",
    pointDiff: "Point diff",
    winPct: "Win pct",
    lastN: "LAST {n}",
    inProgress: "in progress",
    gameBack: "{n} game back of the 7 seed",
    gamesBack: "{n} games back of the 7 seed",
    toPlay: "{n} to play",
    next: "NEXT",
    noGamesYet: "No games played yet",
    noGamesPlayed: "No games played",

    /* week */
    backToThisWeek: "BACK TO THIS WEEK",
    scheduleOnly:
      "Schedule and results only — the standings and bracket always show where the season stands today.",
    onBye: "On bye",
    dateTbd: "Date to be confirmed",
    noEarlierWeek: "No earlier week",
    noLaterWeek: "No later week",
    games: "GAMES",
    nextWeek: "next week",
    lastWeek: "last week",
    weeksAhead: "weeks ahead",
    weeksBack: "weeks back",
    thisWeek: "THIS WEEK",
    yourTeam: "YOUR TEAM",
    onByeThisWeek: "On bye this week",
    filterAll: "All games",
    filterTv: "On TV",
    noneOnTv: "Nothing on {where} this week yet.",

    /* playoff picture */
    inTheField: "IN THE FIELD",
    cutLine: "CUT LINE",
    stillAlive: "STILL ALIVE",
    eliminated: "ELIMINATED",
    teams: "TEAMS",

    /* bracket */
    wildCardRound: "WILD CARD ROUND",
    clearMyPicks: "CLEAR MY PICKS",
    pick: "PICK",
    pickHint: "Your prediction, not a result",
    gameDetail: "Game detail",
    reseeded:
      "RESEEDED — THE 1 SEED ALWAYS DRAWS THE LOWEST SURVIVOR, SO THESE LINES NO LONGER MATCH",
    bracketIntro:
      "The field as today's standings seed it. Later rounds stay empty until the games are actually played — nothing here assumes a winner. Tap a team to try a result of your own; the bracket reseeds after every round, exactly like the NFL does.",
    superBowl: "SUPER BOWL",
    neutralSite: "NEUTRAL SITE",

    /* game detail */
    team: "TEAM",
    byQuarter: "BY QUARTER",
    notKickedOff:
      "Quarter scores, scoring plays and team numbers appear here once the game kicks off.",
    addToGoogleCalendar: "Google Calendar",
    addToCalendar: "Add to calendar",
    icsHint:
      "Safari adds it straight away. Other browsers save the file — open it from your downloads to add it.",

    /* statuses */
    statusClinchedBye: "Clinched bye",
    statusClinchedDivision: "Clinched division",
    statusClinched: "Clinched berth",
    statusIn: "In the field",
    statusBubble: "On the bubble",
    statusHunt: "In the hunt",
    statusLongshot: "Long shot",
    statusEliminated: "Eliminated",

    /* broadcasts */
    listingsNotOut: "German listings for this week aren't published yet",
    ofGameOn: "of {total} game on {where}",
    ofGamesOn: "of {total} games on {where}",
    or: "or",
    moreCouldBe:
      "{n} more could be — RTL names its Sunday picks about a week ahead",

    /* settings */
    settingsTitle: "Settings",
    settingsHint: "Kept in this browser. Clinch has no account to sign in to.",
    theme: "Theme",
    themeDark: "Dark",
    themeLight: "Light",
    themeCreative: "Creative",
    themeHint: "Creative is the dark palette with the motion turned up.",
    language: "Language",
    favouriteTeam: "Favourite team",
    favouriteHint: "Starred wherever it appears, and its game leads the schedule.",
    favouriteNone: "None",
    tabs: "Tabs",
    tabsHint: "Drag to put them in your order. The ones you turn off leave the bar; links to them still open.",
    opensOn: "Opens on",
    opensOnHint: "Which view Clinch shows when you arrive.",
    landingLast: "Where I left off",
    defaultConference: "Default conference",
    defaultConferenceHint: "Which one the standings show first on a phone.",
    conferenceLast: "Last one I picked",
    germanTv: "Games on RTL and RTL+",
    germanTvHint: "Marks the games German TV shows, and lets the schedule show only those.",
    motion: "Motion",
    motionSystem: "Default",
    motionFull: "Full",
    motionReduced: "Reduced",
    motionHint: "Default follows your device's reduce-motion setting.",
    motionOverridesCreative:
      "Motion is set to reduced, so Creative keeps its palette but stays still.",

    /* words that used to be English in both languages */
    synced: "SYNCED",
    syncing: "SYNCING",
    offline: "OFFLINE",
    loading: "Loading",
    weekWord: "Week",
    weekOf: "{week} OF {total}",
    updatedAt: "UPDATED {time}",
    topSeed: "{conference} NO. 1 SEED",
    earlySeason:
      "It's week {n} of {total} — nearly every team is still within a game of the cut, so the seeding below moves a lot each Sunday. It starts holding its shape around week 8.",
    goToWeek: "Go to {week}",
    noGamesFor: "No games scheduled yet for {week}.",
    openGameAt: "{away} at {home} — game detail",
    tbd: "TBD",
    statusFinal: "Final",
    statusHalftime: "Halftime",
    statusEndOf: "End of {quarter}",
    statusPostponed: "Postponed",
    statusCanceled: "Canceled",
    statusDelayed: "Delayed",
    seedCol: "SEED",
    levelCol: "LEVEL",
    backCol: "BACK",
    confSeed: "Conf. seed",
    roleOutside: "Outside the field",
    roleBye: "Bye + home field",
    roleLeader: "Division leader",
    roleWildCard: "Wild card",
    clinchedTag: "CLINCHED",
    teamCountOne: "1 TEAM",
    teamCount: "{n} TEAMS",
    liveOn: "Live on {where} from {time}",
    and: "and",
    oneOfSlot: "{outlet} shows one of {n} games in this slot — not announced yet",
    legendTitle: "HOW THE NFL PLAYOFF FIELD WORKS",
    legendRules: [
      {
        title: "Seven per conference",
        body: "The four division winners take seeds 1–4, ranked by record. The three best records left over are the wild cards, seeds 5–7.",
      },
      {
        title: "Winning your division beats a better record",
        body: "A 9-8 division winner is seeded above a 12-5 wild card. That's why the standings and the seed order disagree so often.",
      },
      {
        title: "Only the 1 seed rests",
        body: "Seed 1 skips the wild card round and hosts every game it plays. Seeds 2–7 start the playoffs immediately: 2v7, 3v6, 4v5.",
      },
      {
        title: "What the labels mean",
        body: "Clinched and eliminated are only shown once the maths is settled — a clinched team cannot drop out even if it loses every remaining game, and an eliminated team cannot catch the 7 seed even if it wins them all.",
      },
    ],

    /* bracket, the rest */
    roadTo: "The road to {bowl}",
    theSuperBowl: "the Super Bowl",
    confTitle: "{conference} TITLE",
    advanceTeam: "Advance {team}",
    crownTeam: "Crown the {team}",
    points: "{n} pts",
    yourPick: "YOUR PICK",
    champions: "CHAMPIONS",
    tapToCrown: "TAP A TEAM TO CROWN THEM",
    waitingBoth: "WAITING ON BOTH CONFERENCES",
    firstRoundBye: "FIRST-ROUND BYE",
    sourceLowest: "Lowest survivor",
    sourceWildCard: "Wild card winner",
    sourceGame4: "Winner of Game 4",
    sourceGame5: "Winner of Game 5",
    sourceAfc: "AFC champion",
    sourceNfc: "NFC champion",

    /* game detail, the rest */
    kickoff: "KICKOFF",
    line: "LINE",
    venue: "VENUE",
    howScored: "HOW IT WAS SCORED",
    scoreCountOne: "1 SCORE",
    scoreCount: "{n} SCORES",
    standouts: "STANDOUTS",
    teamNumbers: "TEAM NUMBERS",
    statCount: "{n} STATS",
    inAttendance: "{n} in attendance",
    statTotalYards: "Total yards",
    statTurnovers: "Turnovers",
    statThirdDown: "3rd down",
    statPossession: "Possession",
  },

  de: {
    /* chrome */
    tagline: "WER DRIN IST, WER DRAUSSEN IST",
    views: "Ansichten",
    live: "LIVE",
    settings: "Einstellungen",
    close: "Schließen",

    /* routes */
    routeStandings: "Tabelle",
    routeWeek: "Wochen-Spielplan",
    routeTeam: "Team-Spielplan",
    routePlayoffs: "Im Feld",
    routeBracket: "Playoffs",
    routeStats: "Statistiken",

    /* team schedule */
    teamSchedule: "EINE SAISON, EIN TEAM",
    pickTeam: "Team auswählen",
    teamScheduleFailed: "Der Spielplan dieses Teams konnte nicht geladen werden",
    teamScheduleEmpty: "Oben ein Team auswählen und die ganze Saison sehen — jedes gespielte Spiel und jedes, das noch kommt.",
    teamFavouriteHint: "Noch kein Lieblingsteam. Leg eins fest, dann öffnet diese Ansicht damit.",
    openSettings: "Zu den Optionen",
    byeWeek: "BYE",
    nextUp: "NÄCHSTES",
    played: "GESPIELT",
    toCome: "AUSSTEHEND",

    /* stats */
    statsLeaders: "Bestenliste",
    statsTeams: "Teams im Vergleich",
    statsSeason: "Die Saison in Zahlen",
    statsTabPlayers: "Spieler",
    statsTabTeams: "Teams",
    statsRegular: "Regular Season",
    statsThrough: "Regular Season, bis Woche {n}",
    statsFailed: "Die Statistiken konnten nicht geladen werden",
    statsNotYet: "Die Statistiken beginnen mit dem ersten Spiel der Saison.",
    statsKind: "Art der Statistik",
    statsAll: "Alle",
    statsAttack: "Offense",
    statsDefence: "Defense",
    statsDiscipline: "Disziplin",
    showTop: "Top {n} zeigen",
    showAll: "Alle {n} zeigen",
    showLess: "Weniger zeigen",
    perGame: "pro Spiel",
    fewestFirst: "wenigste zuerst",
    ratingRule: "14+ Würfe pro Spiel",
    rankOf32: "Platz von 32",
    playerStats: {
      passingYards: "Passing Yards",
      passingTouchdowns: "Passing Touchdowns",
      passerRating: "Passer Rating",
      rushingYards: "Rushing Yards",
      rushingTouchdowns: "Rushing Touchdowns",
      receivingYards: "Receiving Yards",
      receptions: "Gefangene Pässe",
      receivingTouchdowns: "Receiving Touchdowns",
      sacks: "Sacks",
      interceptions: "Interceptions",
      tackles: "Tackles",
      touchdowns: "Touchdowns insgesamt",
    },
    teamStats: {
      points: "Erzielte Punkte",
      pointsAllowed: "Zugelassene Punkte",
      yards: "Erzielte Yards",
      yardsAllowed: "Zugelassene Yards",
      passing: "Passing Yards",
      rushing: "Rushing Yards",
      thirdDowns: "Verwandelte Third Downs",
      turnovers: "Turnover-Bilanz",
      sacks: "Sacks",
      penalties: "Strafen in Yards",
    },
    teamStatsShort: {
      points: "Punkte erzielt",
      pointsAllowed: "Punkte zugel.",
      yards: "Yards erzielt",
      yardsAllowed: "Yards zugel.",
      passing: "Passing Yards",
      rushing: "Rushing Yards",
      thirdDowns: "Third Downs",
      turnovers: "Turnover-Bilanz",
      sacks: "Sacks",
      penalties: "Straf-Yards",
    },
    mapBoth: "Beides stark",
    mapDefence: "Defense trägt",
    mapAttack: "Offense trägt",
    mapNeither: "Keins von beiden",
    mapScored: "erzielt",
    mapAllowed: "zugelassen",
    mapCaption:
      "Weiter rechts: mehr Punkte pro Spiel. Weiter oben: weniger zugelassen. Die Linien sind der Schnitt der Liga.",
    factPlayed: "{n} Spiele bisher",
    factAverage: "Punkte in einem durchschnittlichen Spiel",
    factHome: "gewann das Heimteam",
    factHomeOf: "{n} von {total}, ohne neutrale Orte",
    factClose: "Spiele mit einem Score Unterschied",
    factCloseOf: "{pct} endeten mit höchstens 8 Punkten Abstand",
    factOvertime: "Spiele gingen in die Overtime",
    factTies: "{n} davon endeten unentschieden",
    factTie: "Eins davon endete unentschieden",
    factNoTies: "Keins davon endete unentschieden",
    factWildest: "Punkte im wildesten Spiel, {score}",
    factBlowout: "Punkte, der höchste Sieg, {score}",
    factAfterFirst: "Punkte Rückstand nach dem ersten Viertel und doch gewonnen, {score}",
    factAtHalf: "Punkte Rückstand zur Halbzeit und doch gewonnen, {score}",
    factAfterThird: "Punkte Rückstand nach drei Vierteln und doch gewonnen, {score}",
    factRun: "Siege in Folge, die längste Serie",
    factRunTeams: "{n} Teams",
    factGame: "{away} bei {home}, Woche\u00a0{week}",

    /* how the schedule is made */
    scheduleHowTitle: "WIE DER SPIELPLAN ENTSTEHT",
    scheduleHowRules: [
      {
        title: "Sechs in der eigenen Division",
        body: "Zwei gegen jedes der drei Teams der eigenen Division, eines zu Hause, eines auswärts. Mehr als ein Drittel der Saison steht damit fest, bevor irgendetwas anderes entschieden ist.",
      },
      {
        title: "Zwei komplette Divisions",
        body: "Vier Spiele gegen alle Teams einer anderen Division der eigenen Conference, vier gegen alle einer Division der anderen. Beide rotieren — drei Jahre innerhalb einer Conference, vier über beide hinweg — so trifft jedes Team binnen vier Jahren auf alle anderen einunddreißig.",
      },
      {
        title: "Drei aus der Vorsaison",
        body: "Zwei gegen die Teams, die denselben Platz belegt haben, aus den beiden übrigen Divisions der eigenen Conference, und eines gegen ein platzgleiches Team der anderen Conference. So gleicht die Liga aus, wer das schwere Jahr erwischt.",
      },
      {
        title: "Neun Heimspiele, oder acht",
        body: "Siebzehn lassen sich nicht gleichmäßig teilen: Eine Conference hat neun Heimspiele, die andere acht, im nächsten Jahr umgekehrt. Tag und Uhrzeit legt die Liga getrennt davon mit den Übertragungspartnern fest, einzelne späte Spiele werden noch verlegt.",
      },
    ],
    scheduleHowSource: "Die NFL veröffentlicht diese Formel; nichts davon ist aus den Spielplänen abgeleitet.",

    applyLiveScores: "LIVE-ERGEBNISSE ANWENDEN",
    liveScoresOn: "LIVE-ERGEBNISSE ANGEWENDET",
    liveScoresNote:
      "Die Tabelle zählt laufende Spiele so, als wären sie jetzt zu Ende. Bilanzen und Seeds bewegen sich mit dem Spielstand; punktgleiche Teams behalten die Reihenfolge, die die NFL-Tiebreaker bereits ergeben haben — das echte Ergebnis kann anders ausfallen.",
    refresh: "Aktualisieren",
    refreshing: "Wird aktualisiert",

    /* season archive */
    season: "Saison",
    thisSeason: "Aktuelle Saison",
    archive: "ARCHIV",
    archiveNote:
      "Die Saison {year}, abgeschlossen — Endtabelle, alle Ergebnisse und der Bracket, wie er gespielt wurde.",
    backToCurrent: "ZURÜCK ZUR AKTUELLEN SAISON",
    archiveFailed: "Diese Saison konnte nicht geladen werden",

    /* loading + errors */
    loadingLeague: "Liga wird geladen",
    loadingWeek: "Woche wird geladen",
    loadingGame: "Spieldetails werden geladen",
    weekFailed: "Diese Woche konnte nicht geladen werden",
    cantReach: "Server nicht erreichbar",
    retrying: "NEUER VERSUCH",
    staleData:
      "Es werden die letzten gültigen Daten gezeigt — der Liga-Feed hat beim letzten Abruf nicht geantwortet.",
    gameFailed: "SPIEL KONNTE NICHT GELADEN WERDEN",

    /* standings */
    conference: "Conference",
    home: "Heim",
    away: "Auswärts",
    pointsFor: "Punkte erzielt",
    pointsAgainst: "Punkte kassiert",
    pointDiff: "Differenz",
    winPct: "Siegquote",
    lastN: "LETZTE {n}",
    inProgress: "läuft",
    gameBack: "{n} Spiel hinter dem 7 Seed",
    gamesBack: "{n} Spiele hinter dem 7 Seed",
    toPlay: "noch {n} offen",
    next: "NÄCHSTES",
    noGamesYet: "Noch keine Spiele",
    noGamesPlayed: "Keine Spiele gespielt",

    /* week */
    backToThisWeek: "ZURÜCK ZU DIESER WOCHE",
    scheduleOnly:
      "Nur Spielplan und Ergebnisse — Tabelle und Bracket zeigen immer den heutigen Stand.",
    onBye: "Bye",
    dateTbd: "Termin offen",
    noEarlierWeek: "Keine frühere Woche",
    noLaterWeek: "Keine spätere Woche",
    games: "SPIELE",
    nextWeek: "nächste Woche",
    lastWeek: "letzte Woche",
    weeksAhead: "Wochen voraus",
    weeksBack: "Wochen zurück",
    thisWeek: "DIESE WOCHE",
    yourTeam: "DEIN TEAM",
    onByeThisWeek: "Diese Woche spielfrei",
    filterAll: "Alle Spiele",
    filterTv: "Im TV",
    noneOnTv: "Diese Woche noch nichts auf {where}.",

    /* playoff picture */
    inTheField: "IM FELD",
    cutLine: "CUT LINE",
    stillAlive: "NOCH IM RENNEN",
    eliminated: "AUSGESCHIEDEN",
    teams: "TEAMS",

    /* bracket */
    wildCardRound: "WILD CARD ROUND",
    clearMyPicks: "MEINE TIPPS LÖSCHEN",
    pick: "TIPP",
    pickHint: "Dein Tipp, kein Ergebnis",
    gameDetail: "Spieldetails",
    reseeded:
      "NEU GESETZT — DER 1 SEED TRIFFT IMMER AUF DEN NIEDRIGSTEN VERBLIEBENEN, DIESE LINIEN PASSEN DAHER NICHT MEHR",
    bracketIntro:
      "Das Feld, wie es die heutige Tabelle setzt. Spätere Runden bleiben leer, bis die Spiele tatsächlich stattgefunden haben — hier wird kein Sieger angenommen. Tippe auf ein Team, um ein eigenes Ergebnis zu setzen; das Bracket wird nach jeder Runde neu gesetzt, genau wie in der NFL.",
    superBowl: "SUPER BOWL",
    neutralSite: "NEUTRALER ORT",

    /* game detail */
    team: "TEAM",
    byQuarter: "NACH VIERTELN",
    notKickedOff:
      "Viertel-Ergebnisse, Scoring-Plays und Team-Werte erscheinen hier, sobald das Spiel angepfiffen ist.",
    addToGoogleCalendar: "Google Kalender",
    addToCalendar: "Zum Kalender hinzufügen",
    icsHint:
      "Safari trägt es direkt ein. Andere Browser speichern die Datei — zum Eintragen in den Downloads öffnen.",

    /* statuses */
    statusClinchedBye: "Bye sicher",
    statusClinchedDivision: "Division sicher",
    statusClinched: "Playoffs sicher",
    statusIn: "Im Feld",
    statusBubble: "Auf der Kippe",
    statusHunt: "Noch im Rennen",
    statusLongshot: "Außenseiter",
    statusEliminated: "Ausgeschieden",

    /* broadcasts */
    listingsNotOut: "Das TV-Programm für diese Woche steht noch nicht fest",
    ofGameOn: "von {total} Spiel auf {where}",
    ofGamesOn: "von {total} Spielen auf {where}",
    or: "oder",
    moreCouldBe:
      "{n} weitere könnten dazukommen — RTL legt seine Sonntagsspiele etwa eine Woche vorher fest",

    /* settings */
    settingsTitle: "Einstellungen",
    settingsHint:
      "Wird nur in diesem Browser gespeichert. Clinch hat kein Benutzerkonto.",
    theme: "Design",
    themeDark: "Dunkel",
    themeLight: "Hell",
    themeCreative: "Kreativ",
    themeHint: "Kreativ ist das dunkle Design mit mehr Bewegung.",
    language: "Sprache",
    favouriteTeam: "Lieblingsteam",
    favouriteHint: "Überall mit Stern markiert, sein Spiel steht im Spielplan oben.",
    favouriteNone: "Keins",
    tabs: "Reiter",
    tabsHint: "Zum Sortieren ziehen. Was du ausschaltest, verschwindet aus der Leiste; Links dorthin funktionieren weiter.",
    opensOn: "Startansicht",
    opensOnHint: "Welche Ansicht Clinch beim Öffnen zeigt.",
    landingLast: "Wo ich aufgehört habe",
    defaultConference: "Standard-Conference",
    defaultConferenceHint: "Welche die Tabelle auf dem Handy zuerst zeigt.",
    conferenceLast: "Zuletzt gewählte",
    motion: "Bewegung",
    motionSystem: "Standard",
    motionFull: "Voll",
    motionReduced: "Reduziert",
    germanTv: "Spiele auf RTL und RTL+",
    germanTvHint: "Markiert Spiele, die im deutschen Fernsehen laufen, und der Spielplan kann nur diese zeigen.",
    motionHint: "Standard folgt der Einstellung deines Geräts.",
    motionOverridesCreative:
      "Bewegung steht auf reduziert — Kreativ behält seine Farben, bleibt aber ruhig.",

    /* was in beiden Sprachen Englisch stand */
    synced: "AKTUELL",
    syncing: "VERBINDET",
    offline: "OFFLINE",
    loading: "Lädt",
    weekWord: "Woche",
    weekOf: "{week} VON {total}",
    updatedAt: "STAND {time}",
    topSeed: "{conference} SEED NR. 1",
    earlySeason:
      "Woche {n} von {total}: Fast jedes Team liegt noch höchstens ein Spiel neben dem Cut, darum verschiebt sich die Setzliste jeden Sonntag stark. Ab etwa Woche 8 nimmt sie Form an.",
    goToWeek: "Zu {week}",
    noGamesFor: "Für {week} sind noch keine Spiele angesetzt.",
    openGameAt: "{away} bei {home} — Spieldetails",
    tbd: "OFFEN",
    statusFinal: "Endstand",
    statusHalftime: "Halbzeit",
    statusEndOf: "Ende {quarter}",
    statusPostponed: "Verschoben",
    statusCanceled: "Abgesagt",
    statusDelayed: "Verzögert",
    seedCol: "SEED",
    levelCol: "GLEICH",
    backCol: "ZURÜCK",
    confSeed: "Conference-Seed",
    roleOutside: "Nicht im Feld",
    roleBye: "Bye + Heimrecht",
    roleLeader: "Führt die Division",
    roleWildCard: "Wild Card",
    clinchedTag: "SICHER",
    teamCountOne: "1 TEAM",
    teamCount: "{n} TEAMS",
    liveOn: "Live auf {where} ab {time}",
    and: "und",
    oneOfSlot: "{outlet} zeigt eins von {n} Spielen in diesem Slot — noch nicht bekannt, welches",
    legendTitle: "SO KOMMT MAN IN DIE PLAYOFFS",
    legendRules: [
      {
        title: "Sieben pro Conference",
        body: "Die vier Division-Sieger bekommen die Seeds 1–4, nach Bilanz sortiert. Die drei besten übrigen Bilanzen sind die Wild Cards, Seeds 5–7.",
      },
      {
        title: "Division-Sieg schlägt Bilanz",
        body: "Ein Division-Sieger mit 9-8 steht vor einer Wild Card mit 12-5. Darum passen Tabelle und Setzliste so oft nicht zusammen.",
      },
      {
        title: "Nur Seed 1 hat frei",
        body: "Seed 1 überspringt die Wild Card Round und hat in jedem Spiel Heimrecht. Die Seeds 2–7 legen sofort los: 2 gegen 7, 3 gegen 6, 4 gegen 5.",
      },
      {
        title: "Was die Labels heißen",
        body: "„Sicher“ und „ausgeschieden“ stehen erst da, wenn es rechnerisch feststeht: Ein sicheres Team bleibt drin, selbst wenn es alles verliert. Ein ausgeschiedenes holt Seed 7 auch mit lauter Siegen nicht mehr ein.",
      },
    ],

    /* Bracket, der Rest */
    roadTo: "Der Weg zum {bowl}",
    theSuperBowl: "Super Bowl",
    confTitle: "{conference}-TITEL",
    advanceTeam: "{team} weiterkommen lassen",
    crownTeam: "{team} zum Champion machen",
    points: "{n} Punkte",
    yourPick: "DEIN TIPP",
    champions: "CHAMPIONS",
    tapToCrown: "TIPPE AUF DEINEN CHAMPION",
    waitingBoth: "BEIDE CONFERENCES NOCH OFFEN",
    firstRoundBye: "BYE IN RUNDE 1",
    sourceLowest: "Letzter Seed",
    sourceWildCard: "Wild-Card-Sieger",
    sourceGame4: "Sieger Spiel 4",
    sourceGame5: "Sieger Spiel 5",
    sourceAfc: "AFC-Champion",
    sourceNfc: "NFC-Champion",

    /* Spieldetails, der Rest */
    kickoff: "KICKOFF",
    line: "WETTQUOTE",
    venue: "STADION",
    howScored: "SO FIELEN DIE PUNKTE",
    scoreCountOne: "1 SCORE",
    scoreCount: "{n} SCORES",
    standouts: "BESTE SPIELER",
    teamNumbers: "TEAM-WERTE",
    statCount: "{n} WERTE",
    inAttendance: "{n} Zuschauer",
    statTotalYards: "Yards gesamt",
    statTurnovers: "Turnovers",
    statThirdDown: "3rd Down",
    statPossession: "Ballbesitz",
  },
} as const;

export type StringKey = keyof (typeof STRINGS)["en"];

/**
 * Each key keeps the *shape* English gave it — almost all are a string, and the
 * few that are a list stay a list. Written as a mapped type rather than
 * `Record<StringKey, string>` so a list doesn't force every other key to widen
 * into `string | string[]` at the call site.
 */
/** A titled paragraph, as the expandable info sections are built from. */
export interface RuleCopy {
  readonly title: string;
  readonly body: string;
}

/**
 * Each key keeps the *kind* English gave it — almost all are a string, and the
 * few that are a list of titled paragraphs stay that. Written as a mapped type
 * rather than `Record<StringKey, string>` so one list doesn't widen every other
 * key into a union at the call site.
 */
export type Strings = {
  readonly [K in StringKey]: (typeof STRINGS)["en"][K] extends string
    ? string
    : (typeof STRINGS)["en"][K] extends readonly unknown[]
      ? readonly RuleCopy[]
      : // The stat names: one string per stat, the same stats in each language.
        { readonly [N in keyof (typeof STRINGS)["en"][K]]: string };
};

/**
 * The keys that hold a plain string. Anything looking a key up dynamically
 * should use this rather than `StringKey`, or the result widens to include the
 * few entries that are lists and stops being renderable on its own.
 */
export type TextKey = {
  [K in StringKey]: Strings[K] extends string ? K : never;
}[StringKey];

/**
 * Every language must define every key, checked at compile time — a missing
 * German string should be a build error, not an English word appearing
 * mid-sentence at runtime.
 */
const COMPLETE: Record<Lang, Strings> = STRINGS;

export function stringsFor(lang: Lang): Strings {
  return COMPLETE[lang];
}

/** A line with its {places} filled in. */
export function fill(line: string, values: Record<string, string | number>): string {
  return line.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));
}

// Motivationszitate. text = deutsche Übertragung, orig = Originalwortlaut.
// Nur gut belegte Zitate. Ohne "by" sind es eigene Sätze der App.

export const QUOTES = [
  { text: 'Ich habe jede Minute des Trainings gehasst. Aber ich sagte mir: Gib nicht auf. Leide jetzt und lebe den Rest deines Lebens als Champion.', by: 'Muhammad Ali', orig: "I hated every minute of training, but I said, 'Don't quit. Suffer now and live the rest of your life as a champion.'" },
  { text: 'Die letzten drei, vier Wiederholungen lassen den Muskel wachsen.', by: 'Arnold Schwarzenegger', orig: 'The last three or four reps is what makes the muscle grow.' },
  { text: 'Jeder will Bodybuilder sein. Aber keiner will die schweren Gewichte heben.', by: 'Ronnie Coleman', orig: "Everybody wants to be a bodybuilder, but nobody wants to lift no heavy-ass weights." },
  { text: 'Light weight, baby!', by: 'Ronnie Coleman', orig: 'Light weight, baby!' },
  { text: 'Kein Mensch ist begrenzt.', by: 'Eliud Kipchoge', orig: 'No human is limited.' },
  { text: 'Nur die Disziplinierten sind im Leben wirklich frei.', by: 'Eliud Kipchoge', orig: 'Only the disciplined ones in life are free.' },
  { text: 'Ich bin in meinem Leben immer wieder gescheitert. Und genau deshalb habe ich Erfolg.', by: 'Michael Jordan', orig: "I've failed over and over and over again in my life. And that is why I succeed." },
  { text: 'Ein Champion zeigt sich nicht an seinen Siegen, sondern daran, wie er nach einem Sturz wieder aufsteht.', by: 'Serena Williams', orig: 'I really think a champion is defined not by their wins but by how they can recover when they fall.' },
  { text: 'Du verpasst 100 % der Schüsse, die du nicht abgibst.', by: 'Wayne Gretzky', orig: "You miss 100% of the shots you don't take." },
  { text: 'Weniger als dein Bestes zu geben heißt, dein Talent zu verschenken.', by: 'Steve Prefontaine', orig: 'To give anything less than your best is to sacrifice the gift.' },
  { text: 'Champions spielen so lange weiter, bis es sitzt.', by: 'Billie Jean King', orig: 'Champions keep playing until they get it right.' },
  { text: 'Setz dir keine Grenzen. Je mehr du träumst, desto weiter kommst du.', by: 'Michael Phelps', orig: "You can't put a limit on anything. The more you dream, the farther you get." },
  { text: 'Talent ohne harte Arbeit ist nichts.', by: 'Cristiano Ronaldo', orig: 'Talent without working hard is nothing.' },
  { text: 'Jeder hat einen Plan, bis er eins auf die Nase bekommt.', by: 'Mike Tyson', orig: 'Everybody has a plan until they get punched in the mouth.' },
  { text: 'Träume brauchen Entschlossenheit, Hingabe, Selbstdisziplin und Einsatz, um wahr zu werden.', by: 'Jesse Owens', orig: 'In order to make dreams come into reality, it takes an awful lot of determination, dedication, self-discipline, and effort.' },
  { text: 'Alles Negative, Druck und Herausforderungen, ist für mich eine Chance, über mich hinauszuwachsen.', by: 'Kobe Bryant', orig: 'Everything negative – pressure, challenges – is all an opportunity for me to rise.' },
  { text: 'Ein Satz mehr als letzte Woche. Mehr braucht es heute nicht.' },
  { text: 'Die schwerste Hantel im Studio ist die Tür nach draußen. Du hast sie schon gehoben.' },
  { text: 'Motivation bringt dich hin. Gewohnheit bringt dich wieder.' },
  { text: 'Kein Training ist zu kurz. Nur das ausgelassene zählt nicht.' },
  { text: '2,5 kg mehr sind kein kleiner Schritt. Sie sind der ganze Weg, nur in Stücken.' },
  { text: 'Du konkurrierst mit genau einer Person. Sie hat letzte Woche hier trainiert.' },
  { text: 'Fortschritt ist leise. Schreib ihn auf, dann hörst du ihn.' },
];

// Zitat des Tages: stabil pro Kalendertag.
export function quoteOfDay(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = Math.floor((date - start) / 86400000);
  return QUOTES[(day * 7 + date.getFullYear()) % QUOTES.length];
}

export function randomQuote(exclude) {
  const pool = QUOTES.filter((q) => q !== exclude && q.by);
  return pool[Math.floor(Math.random() * pool.length)];
}

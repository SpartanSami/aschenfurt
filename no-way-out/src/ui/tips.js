// Hinweise für den Ladebildschirm. Die Tastenzeichen passen sich an Tastatur, Touch und Controller an.
export const LOAD_TIPS = (g) => {
  const k = (a) => g.input.key(a);
  return [
    `Geduckt hört dich kaum jemand. Rennen dagegen hört man elf Meter weit. ${k('crouch')}`,
    'Türen dämpfen Geräusche. Schließ sie hinter dir.',
    `Eine geworfene Flasche lockt alles an, was sie hört. Wirf sie dorthin, wo du nicht hinwillst. ${k('throw')}`,
    'Ein Kopftreffer reicht. Am Körper brauchst du mehrere.',
    'Sie sind langsam. Aber geduckt bist du langsamer.',
    'Versteck dich erst, wenn dich niemand mehr sieht. Sonst zieht er dich wieder heraus.',
    `Im Versteck hört man deinen Atem. Halt ihn an, wenn sie nah sind. ${k('vault')}`,
    'Mit einem Skalpell geht es lautlos, wenn du von hinten kommst. Danach ist die Klinge hin.',
    `Deine Lampe verrät dich. Im Dunkeln sieht man dich schlechter. ${k('flashlight')}`,
    'Im Wasser ist jeder Schritt laut.',
    'Lies, was herumliegt. Manche Türen und Tresore öffnen sich nur damit.',
    'Fundstücke blinken: Munition gelb, Verbände grün, Wichtiges blau.',
    'Ein Schuss rettet dich vor einem und weckt fünf andere.',
    `Die Karte im Handy zeigt, wo du schon warst, und welche Türen verschlossen sind. ${k('map')}`,
    `Umdrehen kostet Zeit. Die schnelle Wende nicht. ${k('turn')}`,
    'Unter Betten, in Spinden, hinter Containern: Merk dir auf dem Hinweg, wo du dich verstecken kannst.',
  ];
};

export interface Example {
  id: string;
  title: string;
  stage: number;
  description: string;
  code: string;
  input?: string;
  /** Live-only examples are never precompiled; they always run through sillyc-stage5. */
  liveOnly?: boolean;
  /** Initial virtual files seeded into /workspace when selecting this example. */
  files?: { path: string; content: string }[];
}

/**
 * Ejemplos compilados por sillyc-stage5 (scripts/build-compiler.mjs los
 * precompila con el mismo binario que se embebe en la página).
 */
export const examples: Example[] = [
  {
    id: "hello",
    title: "Hola mundo",
    stage: 0,
    description: "Salida byte a byte con screams: en Stage 0 no hay cadenas.",
    code: `# Hola mundo en Stage 0: sin strings, Silly bot grita byte a byte.\nSilly bot learns greet\n    Silly bot screams 72\n    Silly bot screams 111\n    Silly bot screams 108\n    Silly bot screams 97\n    Silly bot screams 32\n    Silly bot screams 109\n    Silly bot screams 117\n    Silly bot screams 110\n    Silly bot screams 100\n    Silly bot screams 111\n    Silly bot screams 10\nthat is all\n\nSilly bot does greet`,
  },
  {
    id: "numbers",
    title: "Aritmética de objetos",
    stage: 0,
    description: "Mutación in-place de un number; shouts imprime el decimal.",
    code: `# No hay operadores infijos: todo es un mensaje pasivo.\nSilly bot creates number with 40 calls it answer\nanswer getsAdded 2\nSilly bot shouts answer\nSilly bot screams 10`,
  },
  {
    id: "box",
    title: "Colecciones heterogéneas",
    stage: 0,
    description: "Inserción, lectura por índice y longitud de un box.",
    code: `Silly bot creates box calls it items\nitems pushes 10\nitems pushes 20\nitems pushes 30\nSilly bot creates number calls it n\nitems getsAt 1 into n\nSilly bot shouts n\nSilly bot screams 10\nSilly bot shouts items says size`,
  },
  {
    id: "loop",
    title: "Bucle while",
    stage: 1,
    description: "Control de flujo con una guarda mutable (Stage 0/1: sólo while).",
    code: `Silly bot creates number with 0 calls it i\nSilly bot creates number with 1 calls it keepGoing\n\nSilly bot learns step\n    Silly bot shouts i\n    Silly bot screams 10\n    i getsAdded 1\n    keepGoing getsSet i\n    keepGoing getsLessThan 5\nthat is all\n\nSilly bot does step while keepGoing`,
  },
  {
    id: "compare",
    title: "Comparación destructiva",
    stage: 0,
    description: "getsCompared y getsLessThan sobrescriben el receptor con 0 o 1.",
    code: `Silly bot creates number with 42 calls it n\nn getsCompared 42\nSilly bot shouts n\nSilly bot screams 10\nSilly bot creates number with 3 calls it m\nm getsLessThan 5\nSilly bot shouts m`,
  },
  {
    id: "shouted",
    title: "Protocolo getsShouted",
    stage: 0,
    description: "shouts sobre un objeto de usuario invoca getsShouted.",
    code: `Silly bot learns class flag with on\n    self learns getsShouted\n        Silly bot screams 70\n        Silly bot screams 10\n    that is all\nthat is all\n\nSilly bot creates flag calls it bandera\nSilly bot shouts bandera`,
  },
  {
    id: "passive",
    title: "Inversión de control",
    stage: 0,
    description: "El objeto sabe recibir la acción aunque el sujeto no sepa actuar.",
    code: `Silly bot learns passive bought for buy\n\nSilly bot learns class bread with stock\n    self learns getsCreated taking amount\n        stock getsSet amount\n    that is all\n    self learns getsBought taking buyer\n        stock getsSubtracted 1\n        Silly bot shouts stock\n        Silly bot screams 10\n    that is all\nthat is all\n\nSilly bot learns class user with id\nthat is all\n\nSilly bot creates bread with 10 calls it barra\nSilly bot creates user calls it carlos\ncarlos buys barra`,
  },
  {
    id: "input",
    title: "Lectura de stdin",
    stage: 0,
    description: "Lee un byte con listens; en EOF el número vale -1.",
    input: "A",
    code: `Silly bot creates number calls it byte\nSilly bot listens to byte\nSilly bot shouts byte\nSilly bot screams 10\nSilly bot listens to byte\nSilly bot shouts byte`,
  },
  {
    id: "error",
    title: "Diagnóstico de visibilidad",
    stage: 0,
    description: "Error de compilación: does desde un objeto externo.",
    code: `Silly bot learns class user with id\nthat is all\nSilly bot creates user calls it carlos\ncarlos does buy to 1`,
  },
  {
    id: "vfs-import",
    title: "Import desde VFS (en vivo)",
    stage: 4,
    description: "Importa demo.silly desde /workspace y compila en vivo con sillyc-stage5.",
    liveOnly: true,
    files: [{ path: "demo.silly", content: "Silly bot learns class Demo\nthat is all\n" }],
    code: `Silly bot declares Demo from "demo.silly" is needed here\nSilly bot creates Demo calls it d\nSilly bot shouts "import ok\\n"`,
  },
  {
    id: "vfs-file",
    title: "Lectura con File (en vivo)",
    stage: 4,
    description: "Lee el primer byte de /workspace/data.bin usando la clase File real.",
    liveOnly: true,
    files: [{ path: "data.bin", content: "A" }],
    code: `Silly bot creates File with "data.bin" calls it f\nf opens\nf readsByte\nSilly bot shouts f says value\nSilly bot shouts "\\n"\nf closes`,
  },
];

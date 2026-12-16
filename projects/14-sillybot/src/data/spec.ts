export type Block =
  | { t: "p"; text: string }
  | { t: "label"; text: string }
  | { t: "rules"; items: string[] }
  | { t: "code"; code: string; label?: string }
  | { t: "table"; head: string[]; rows: string[][] };

export interface Section {
  id: string;
  num: string;
  title: string;
  blocks: Block[];
}

export interface Chapter {
  id: string;
  num: string;
  title: string;
  intro: string;
  sections: Section[];
}

export const chapters: Chapter[] = [
  {
    id: "cap-1",
    num: "1",
    title: "Generalidades",
    intro:
      "Este capítulo establece el alcance normativo del presente manual, los documentos de referencia, las convenciones de redacción y la terminología empleada en todo el texto.",
    sections: [
      {
        id: "1-1",
        num: "1.1",
        title: "Alcance",
        blocks: [
          {
            t: "p",
            text: "Este manual define la sintaxis, la semántica estática y dinámica, y los requisitos de implementación del lenguaje Silly Bot, desde el Stage 0 hasta el Stage 5 inclusive. Las propuestas posteriores al Stage 5 se recogen en el Anexo B con carácter no normativo.",
          },
        ],
      },
      {
        id: "1-2",
        num: "1.2",
        title: "Documentos de referencia",
        blocks: [
          {
            t: "rules",
            items: [
              "`SPEC.md`: especificación de referencia del lenguaje y hoja de ruta de bootstrapping.",
              "`docs/ARCHITECTURE.md`: arquitectura de `sillyc-stage0` (ABI, disposición de objetos y decisiones de implementación).",
              "`stage4/README.md` y `stage4/LIMITACIONES_TRANSICION.md`: alcance y límites del Stage 4.",
              "`docs/FUTURE_ROADMAP.md`: notas posteriores al Stage 4 y al Stage 5.",
              "En caso de discrepancia entre fuentes, prevalece el comportamiento del compilador de la etapa correspondiente, según lo descrito en `SPEC.md`.",
            ],
          },
        ],
      },
      {
        id: "1-3",
        num: "1.3",
        title: "Convenciones normativas",
        blocks: [
          {
            t: "p",
            text: "Las palabras DEBE, NO DEBE, PUEDE y DEBERÁ se emplean con el significado normativo de la práctica habitual de los documentos de requisitos. DEBE y DEBERÁ indican obligación. NO DEBE indica prohibición. PUEDE indica una opción permitida al implementador. Los ejemplos de código son informativos, salvo que el texto los declare normativos.",
          },
        ],
      },
      {
        id: "1-4",
        num: "1.4",
        title: "Terminología",
        blocks: [
          {
            t: "table",
            head: ["Término", "Definición"],
            rows: [
              ["Silly bot", "Entidad singleton global que actúa como programa principal, runtime y espacio de nombres."],
              ["Clase", "Plantilla de objetos declarada mediante `Silly bot learns class ... that is all`."],
              ["Verbo en infinitivo", "Forma base de un método (por ejemplo, `buy`). Se invoca en forma privada tras `does`."],
              ["Forma de tercera persona", "Forma conjugada con `-s` (por ejemplo, `buys`). Designa un método público."],
              ["Participio pasivo", "Forma que da nombre al método pasivo, por ejemplo `getsBought`."],
              ["class_id", "Entero de 64 bits en el desplazamiento 0 de todo objeto, que identifica su clase en tiempo de ejecución."],
              ["Punto fijo", "Estado en el que una generación del compilador produce un binario idéntico al de la generación siguiente (gen2 = gen3)."],
            ],
          },
        ],
      },
      {
        id: "1-5",
        num: "1.5",
        title: "Conformidad",
        blocks: [
          {
            t: "p",
            text: "Una implementación del compilador es conforme con este manual si, al compilarse a sí misma de forma sucesiva, alcanza el punto fijo: el binario de la generación N+1 es idéntico byte a byte (verificable mediante sha256sum) al de la generación N+2.",
          },
        ],
      },
    ],
  },
  {
    id: "cap-2",
    num: "2",
    title: "Elementos léxicos",
    intro:
      "Este capítulo describe las unidades léxicas del lenguaje: la estructura de línea, los comentarios, los identificadores, las palabras reservadas, los literales y la ausencia deliberada de operadores.",
    sections: [
      {
        id: "2-1",
        num: "2.1",
        title: "Estructura de línea",
        blocks: [
          {
            t: "p",
            text: "El lenguaje está orientado a línea. Cada sentencia ocupa exactamente una línea. Los bloques de declaración se cierran con la secuencia literal `that is all`.",
          },
        ],
      },
      {
        id: "2-2",
        num: "2.2",
        title: "Comentarios",
        blocks: [
          {
            t: "p",
            text: "El carácter `#` inicia un comentario que se extiende hasta el final de la línea. Un comentario no tiene efecto semántico.",
          },
        ],
      },
      {
        id: "2-3",
        num: "2.3",
        title: "Identificadores",
        blocks: [
          {
            t: "p",
            text: "Los identificadores de variables, campos, clases y métodos son secuencias alfanuméricas sin separadores. Por convención se emplea camelCase. Únicamente la palabra inicial `Silly` es insensible a mayúsculas y minúsculas: `Silly bot` y `silly bot` son equivalentes.",
          },
        ],
      },
      {
        id: "2-4",
        num: "2.4",
        title: "Palabras reservadas",
        blocks: [
          {
            t: "p",
            text: "Son palabras reservadas: Silly, bot, creates, calls, it, with, learns, class, taking, that, is, all, does, while, if, says, listens, screams, shouts, to, into, from, declares, needed, here, passive, for, self, forgets, mourns, compacts, at, precision, everything, pushes, getsAt, putsAt, getsSet, getsAdded, getsSubtracted, getsMultiplied, getsDivided, getsModulus, getsCompared, getsLessThan, getsCreated, getsShouted, getsForgotten, don't, be, obvious.",
          },
        ],
      },
      {
        id: "2-5",
        num: "2.5",
        title: "Literales",
        blocks: [
          {
            t: "rules",
            items: [
              "Enteros: secuencia decimal con signo opcional, por ejemplo `72`, `0` o `-5`.",
              "Caracteres (Stage 2 y posteriores): un único carácter entre comillas simples, por ejemplo `'H'`.",
              "Cadenas (Stage 3 y posteriores): secuencia entre comillas dobles con escapes de barra invertida, por ejemplo \"Hola mundo\\n\".",
              "Reales (Stage 3 y posteriores): float32, float64 y decimal de hasta 39 dígitos, según se describe en SPEC.md, §4.5.4.",
            ],
          },
        ],
      },
      {
        id: "2-6",
        num: "2.6",
        title: "Ausencia de operadores",
        blocks: [
          {
            t: "p",
            text: "El lenguaje NO DEBE definir operadores infijos, prefijos ni postfijos aritméticos, lógicos o de comparación. Las únicas marcas con significado léxico son `#` (comentario), las comillas (literales) y el apóstrofo de la directiva `self don't be obvious`.",
          },
        ],
      },
    ],
  },
  {
    id: "cap-3",
    num: "3",
    title: "Modelo de objetos",
    intro:
      "Este capítulo fija el modelo conceptual del lenguaje: la universalidad del objeto, el papel del demiurgo, la visibilidad determinada gramaticalmente y la identidad de clase en tiempo de ejecución.",
    sections: [
      {
        id: "3-1",
        num: "3.1",
        title: "Principio de universalidad",
        blocks: [
          {
            t: "p",
            text: "Todo valor manipulable es instancia de una clase. No existen tipos primitivos expuestos al programador. Un número es una instancia de `number`.",
          },
        ],
      },
      {
        id: "3-2",
        num: "3.2",
        title: "El demiurgo Silly bot",
        blocks: [
          {
            t: "p",
            text: "`Silly bot` es el único singleton del programa. Constituye el punto de entrada, expone las operaciones de entrada y salida y de control de flujo, y es el emisor de las llamadas privadas de nivel superior.",
          },
        ],
      },
      {
        id: "3-3",
        num: "3.3",
        title: "Visibilidad gramatical",
        blocks: [
          {
            t: "label",
            text: "Reglas de legalidad",
          },
          {
            t: "rules",
            items: [
              "Un método invocado mediante la forma de tercera persona (`buys`) es público.",
              "Un método invocado mediante `does` y la forma de infinitivo (`does buy`) es privado respecto de la clase que lo declara.",
              "Un método privado NO DEBE ser invocado desde un objeto externo.",
              "La forma de tercera persona NO DEBE utilizarse con `self` ni con `Silly bot`.",
            ],
          },
        ],
      },
      {
        id: "3-4",
        num: "3.4",
        title: "Identidad de clase en tiempo de ejecución",
        blocks: [
          {
            t: "table",
            head: ["class_id", "Clase", "Observaciones"],
            rows: [
              ["1", "number", "Clase nativa."],
              ["2", "box", "Clase nativa."],
              ["3", "bool", "Stage 2 y posteriores, mediante la biblioteca estándar embebida."],
              ["4", "char", "Stage 2 y posteriores, mediante la biblioteca estándar embebida."],
              ["5 o superior", "Clases de usuario", "Asignados de forma consecutiva según el orden de declaración."],
            ],
          },
          {
            t: "p",
            text: "En Stage 0 y Stage 1, sin biblioteca estándar, las clases de usuario comienzan en 3.",
          },
        ],
      },
      {
        id: "3-5",
        num: "3.5",
        title: "Polimorfismo estructural",
        blocks: [
          {
            t: "p",
            text: "El lenguaje NO DEBE definir herencia nominal ni interfaces explícitas. El polimorfismo es estructural (duck typing): un mensaje es válido si alguna clase activa lo implementa. La resolución se realiza mediante la rutina `__dispatch__<método>`, que compara secuencialmente el class_id del receptor con cada clase implementadora y salta a la implementación correspondiente. Si ninguna clase coincide en tiempo de ejecución, la ejecución se aborta mediante `__rt_panic_no_method`.",
          },
        ],
      },
      {
        id: "3-6",
        num: "3.6",
        title: "Invariante de aridad",
        blocks: [
          {
            t: "p",
            text: "Todo método admite como máximo un parámetro, expresado mediante `taking <objeto>`. Esta restricción es invariante del lenguaje y NO DEBE ser relajada. Para transmitir varios datos, DEBE encapsularse la información en una instancia de una clase.",
          },
        ],
      },
    ],
  },
  {
    id: "cap-4",
    num: "4",
    title: "Sentencias",
    intro:
      "Este capítulo define las formas sintácticas de las sentencias: instanciación, acceso a campos, mutación pasiva, llamadas públicas y privadas, control de flujo y declaración de clases y métodos.",
    sections: [
      {
        id: "4-1",
        num: "4.1",
        title: "Instanciación",
        blocks: [
          {
            t: "code",
            label: "forma",
            code: `Silly bot creates <Clase> calls it <variable>
Silly bot creates <Clase> with <argumento> calls it <variable>`,
          },
          {
            t: "p",
            text: "La instanciación reserva e inicializa el objeto en el heap. Si la clase declara el método `getsCreated`, el compilador emite a continuación la llamada `<variable> getsCreated <argumento>`.",
          },
        ],
      },
      {
        id: "4-2",
        num: "4.2",
        title: "Lectura de campos",
        blocks: [
          {
            t: "code",
            label: "forma",
            code: `<receptor> says <campo>
<destino> getsSet <receptor> says <campo>`,
          },
        ],
      },
      {
        id: "4-3",
        num: "4.3",
        title: "Mutación pasiva",
        blocks: [
          {
            t: "code",
            label: "forma",
            code: `<receptor> getsAdded <argumento>
<receptor> getsRegistered <grupo>`,
          },
          {
            t: "p",
            text: "Las formas `gets<Verbo>` modifican el estado interno del receptor. El objeto sufre la acción de forma pasiva.",
          },
        ],
      },
      {
        id: "4-4",
        num: "4.4",
        title: "Llamadas públicas y privadas",
        blocks: [
          {
            t: "code",
            label: "ejemplo",
            code: `carlos buys pan
self does validate to pan
Silly bot does initialize to mundo`,
          },
          {
            t: "label",
            text: "Reglas de legalidad",
          },
          {
            t: "rules",
            items: [
              "R1. La forma `<objeto externo> does <método>` es un error de compilación por violación de visibilidad privada.",
              "R2. La forma `self <método>s` es un error de compilación por conjugación ilegal en autorreferencia.",
            ],
          },
          {
            t: "label",
            text: "Semántica dinámica",
          },
          {
            t: "p",
            text: "Una llamada pública se resuelve en tiempo de ejecución mediante `__dispatch__` cuando el receptor no es conocido estáticamente. Una llamada privada se resuelve en tiempo de compilación.",
          },
        ],
      },
      {
        id: "4-5",
        num: "4.5",
        title: "Control de flujo",
        blocks: [
          {
            t: "code",
            label: "forma",
            code: `Silly bot does <método> while <condición>
Silly bot does <método> if <condición>
self does <método> if <condición>`,
          },
          {
            t: "p",
            text: "En Stage 0 y Stage 1 sólo existe `while`. La condicional se emula mediante una variable guarda que el método anula en su última línea. A partir del Stage 2, `if` se emite como una comparación con cero seguida de un salto condicional que omite la llamada.",
          },
        ],
      },
      {
        id: "4-6",
        num: "4.6",
        title: "Declaración de clases y métodos",
        blocks: [
          {
            t: "code",
            label: "ejemplo normativo informativo",
            code: `Silly bot learns class user with cartera grupo

    # Método privado: sólo invocable como self does check to cantidad
    self learns check taking cantidad
        ...
    that is all

    # Método público: invocable desde fuera como carlos buys precio
    self learns buy taking precio
        self does check to precio
        cartera getsSubtracted precio
    that is all

    # Método pasivo: invocable como carlos getsRegistered grupo
    self learns getsRegistered taking nuevoGrupo
        grupo getsSet nuevoGrupo
    that is all

that is all`,
          },
          {
            t: "p",
            text: "Los métodos globales de `Silly bot` se declaran mediante `Silly bot learns <infinitivo> [taking <parámetro>]`, y se cierran con `that is all`.",
          },
        ],
      },
    ],
  },
  {
    id: "cap-5",
    num: "5",
    title: "Clases nativas y de biblioteca",
    intro:
      "Este capítulo enumera las operaciones que el runtime ofrece de forma intrínseca y las clases de biblioteca construidas sobre ellas.",
    sections: [
      {
        id: "5-1",
        num: "5.1",
        title: "Operaciones de Silly bot",
        blocks: [
          {
            t: "table",
            head: ["Sentencia", "Stage", "Semántica"],
            rows: [
              ["Silly bot listens to <número>", "0 y posteriores", "Lee un byte de stdin en el número; -1 en fin de fichero."],
              ["Silly bot screams <número>", "0 y posteriores", "Escribe el byte bajo del número en stdout."],
              ["Silly bot adds <a> to <b>", "0 y posteriores", "Operación activa sobre dos números (SPEC.md, §2.2)."],
              ["Silly bot shouts <objeto>", "2 y posteriores", "Imprime un número en texto o invoca `getsShouted` sobre el objeto."],
              ["Silly bot receives from the one above into <box>", "5", "Forma de recepción de datos del proceso progenitor, según docs/FUTURE_ROADMAP.md, §8."],
              ["Silly bot fancies a cuppa [for <ms>]", "5", "Suspensión del proceso. Valor por defecto: 240000 ms."],
              ["Silly bot gets all bossy and executes <fichero> [...]", "5", "Ejecución síncrona de un programa externo mediante fork, execve y wait4."],
            ],
          },
        ],
      },
      {
        id: "5-2",
        num: "5.2",
        title: "Clase number",
        blocks: [
          {
            t: "p",
            text: "`number` representa un entero con signo de 64 bits. Sus operaciones pasivas mutan el receptor: getsSet, getsAdded, getsSubtracted, getsMultiplied, getsDivided, getsModulus, getsCompared (vale 1 si son iguales, 0 en caso contrario) y getsLessThan (vale 1 si el receptor es menor que el argumento, 0 en caso contrario).",
          },
        ],
      },
      {
        id: "5-3",
        num: "5.3",
        title: "Clase box",
        blocks: [
          {
            t: "code",
            label: "forma",
            code: `Silly bot creates box calls it memoria
memoria pushes <objeto>
memoria getsAt <índice> into <variable>
memoria putsAt <índice> from <variable>
memoria says size`,
          },
          {
            t: "p",
            text: "A partir del Stage 5 se añaden `<box> pops [into <variable>]` y `<directorio> lists into <box>`.",
          },
        ],
      },
      {
        id: "5-4",
        num: "5.4",
        title: "Clases bool y char",
        blocks: [
          {
            t: "p",
            text: "`bool` y `char` son clases de biblioteca respaldadas por `number` (Stage 2). En el protocolo `getsShouted`, `bool` imprime las palabras `true` o `false`, y `char` imprime el carácter ASCII que contiene.",
          },
        ],
      },
      {
        id: "5-5",
        num: "5.5",
        title: "Clase string",
        blocks: [
          {
            t: "p",
            text: "`string` (Stage 3) es una composición de un `box` de instancias de `char`. Su implementación vigente amplifica en torno a 32 veces el uso de memoria frente a un buffer compacto de bytes (véase el Anexo B). Sus métodos de manipulación se definen en `stdlib/stage3.silly`.",
          },
        ],
      },
    ],
  },
  {
    id: "cap-6",
    num: "6",
    title: "Protocolo pasivo e inversión de control",
    intro:
      "Este capítulo define el mecanismo mediante el cual un verbo activo se resuelve contra el objeto receptor, la morfología de los participios, la directiva de no-obviedad y la matriz de decisión del despacho.",
    sections: [
      {
        id: "6-1",
        num: "6.1",
        title: "Diccionario morfológico",
        blocks: [
          {
            t: "code",
            label: "forma",
            code: `Silly bot learns passive <participio> for <infinitivo>

# Ejemplos canónicos
Silly bot learns passive bought for buy
Silly bot learns passive eaten for eat
Silly bot learns passive struck for strike
Silly bot learns passive killed for kill`,
          },
        ],
      },
      {
        id: "6-2",
        num: "6.2",
        title: "Regla regular de respaldo",
        blocks: [
          {
            t: "rules",
            items: [
              "Los verbos terminados en `e` añaden `d` (create, created).",
              "Los verbos terminados en consonante seguida de `y` sustituyen la `y` por `ied` (carry, carried).",
              "En el resto de casos se añade `ed` (register, registered; kick, kicked).",
              "El identificador resultante es siempre `gets` seguido del participio con la inicial en mayúscula, por ejemplo `getsBought`.",
            ],
          },
        ],
      },
      {
        id: "6-3",
        num: "6.3",
        title: "Regla de no-obviedad",
        blocks: [
          {
            t: "code",
            label: "forma",
            code: `self don't be obvious`,
          },
          {
            t: "label",
            text: "Efectos",
          },
          {
            t: "rules",
            items: [
              "Como sujeto, anula el despacho pasivo automático secundario hacia el objeto receptor.",
              "Como sujeto inerte, sin método activo, veta la inversión de control: la acción pasiva del receptor no se ejecuta.",
              "Como objeto receptor, desactiva la reacción pasiva cuando otro sujeto interactúa con él.",
            ],
          },
        ],
      },
      {
        id: "6-4",
        num: "6.4",
        title: "Algoritmo de despacho activo",
        blocks: [
          {
            t: "p",
            text: "Dada la sentencia `<sujeto> <verbo con s> <objeto>`, el compilador o el runtime normaliza el verbo a su infinitivo, resuelve el método pasivo `gets<Participio>` y evalúa tres predicados: A, presencia del infinitivo en la clase del sujeto; P, presencia de `gets<Participio>` en la clase del objeto; O, directiva de no-obviedad activa en el sujeto. La acción se determina por la siguiente matriz.",
          },
          {
            t: "table",
            head: ["Caso", "A", "P", "O", "Acción ejecutada"],
            rows: [
              ["Normal completo", "Sí", "Sí", "No", "Ejecuta sujeto.infinitivo(objeto) y después objeto.gets<Participio>(sujeto)."],
              ["Activo puro", "Sí", "No", "Cualquiera", "Ejecuta sujeto.infinitivo(objeto)."],
              ["Activo sin reacción", "Sí", "Sí", "Sí", "Ejecuta sólo sujeto.infinitivo(objeto). La reacción queda suprimida."],
              ["Inversión de control", "No", "Sí", "No", "Ejecuta objeto.gets<Participio>(sujeto)."],
              ["Veto de inversión", "No", "Sí", "Sí", "Error de compilación o pánico. El objeto no puede recibir la acción."],
              ["Incapacidad total", "No", "No", "Cualquiera", "Error de compilación o pánico."],
            ],
          },
        ],
      },
      {
        id: "6-5",
        num: "6.5",
        title: "Ejemplo normativo informativo",
        blocks: [
          {
            t: "code",
            label: "ejemplo",
            code: `Silly bot learns passive bought for buy

Silly bot learns class bread with stock
    self learns getsCreated taking cantidad
        stock getsSet cantidad
    that is all

    self learns getsBought taking cliente
        stock getsSubtracted 1
        Silly bot screams stock
    that is all
that is all

Silly bot learns class user with id
    # No posee el método buy
that is all

Silly bot learns class stoicUser with id
    self don't be obvious
    # Tampoco posee el método buy
that is all

Silly bot creates bread with 10 calls it barra
Silly bot creates user calls it carlos
Silly bot creates stoicUser calls it hermogenes

# CASO 1: inversión de control. barra.stock pasa de 10 a 9.
carlos buys barra

# CASO 2: veto por no-obviedad. La transacción se bloquea.
hermogenes buys barra`,
          },
        ],
      },
    ],
  },
  {
    id: "cap-7",
    num: "7",
    title: "Recursos y gestión de memoria",
    intro:
      "Este capítulo describe las facilidades introducidas a partir del Stage 4: ficheros, bloqueos, enteros compactos, recolección de basura conservadora y destructores.",
    sections: [
      {
        id: "7-1",
        num: "7.1",
        title: "Clase File",
        blocks: [
          {
            t: "code",
            label: "ejemplo",
            code: `Silly bot creates File with pathStr calls it opened
opened setsMode 1
opened creates
opened truncates 0
file writesByte b
file seeks 0
file readsByte`,
          },
          {
            t: "p",
            text: "`File` ofrece entrada y salida por descriptor sobre `sys_openat`, `sys_read`, `sys_write` y `sys_close`, con posicionamiento (`seeks`, `tells`), truncado (`truncates`), lectura y escritura de bytes y cierre (`closes`). Los directorios se listan mediante `getdents64`.",
          },
        ],
      },
      {
        id: "7-2",
        num: "7.2",
        title: "FileSync y FileLock",
        blocks: [
          {
            t: "p",
            text: "`FileSync` fuerza la sincronización del fichero con el almacenamiento (`syncer syncs file`). `FileLock` aplica un bloqueo consultivo sobre un `File` (`l locks file`).",
          },
        ],
      },
      {
        id: "7-3",
        num: "7.3",
        title: "Enteros compactos",
        blocks: [
          {
            t: "code",
            label: "forma",
            code: `n compacts <precisión>
Silly bot creates number with <valor> at precision <precisión> calls it n`,
          },
          {
            t: "p",
            text: "Los enteros -5 a 0, 1 y 3 pueden declararse con precisión compacta. Las instancias con idéntico valor comparten identidad. La precisión queda bloqueada tras su fijación y los bloques liberados se reutilizan internamente.",
          },
        ],
      },
      {
        id: "7-4",
        num: "7.4",
        title: "Recolección de basura y desvinculación",
        blocks: [
          {
            t: "code",
            label: "forma",
            code: `Silly bot forgets everything
carlos forgets barra
Silly bot forgets barra`,
          },
          {
            t: "rules",
            items: [
              "`Silly bot forgets everything` ejecuta una recolección conservadora sobre el asignador dinámico basado en `mmap`.",
              "`<holder> forgets <ref>` desvincula la referencia local sin destruir el objeto.",
              "`Silly bot forgets <ref>` destruye el objeto de inmediato e invalida todos sus alias. Es aplicable a clases de usuario, a `File`, a `PackedInts` y a los cinco tipos incorporados: `number`, `box`, `bool`, `char` y `string`.",
            ],
          },
        ],
      },
      {
        id: "7-5",
        num: "7.5",
        title: "Destructores y observadores débiles",
        blocks: [
          {
            t: "p",
            text: "El método pasivo `getsForgotten` actúa como destructor del objeto antes de su liberación. `mourns` registra observadores débiles que son notificados en orden LIFO cuando el objeto observado es liberado.",
          },
        ],
      },
      {
        id: "7-6",
        num: "7.6",
        title: "Devolución de memoria al sistema",
        blocks: [
          {
            t: "p",
            text: "A partir del Stage 5, la recolección detecta los fragmentos `mmap` completamente vacíos tras el barrido, purga sus bloques de las listas libres y los devuelve al sistema mediante `sys_munmap`.",
          },
        ],
      },
    ],
  },
  {
    id: "cap-8",
    num: "8",
    title: "Módulos",
    intro:
      "Este capítulo define la importación de clases desde ficheros externos a partir del Stage 4.",
    sections: [
      {
        id: "8-1",
        num: "8.1",
        title: "Importación de clases",
        blocks: [
          {
            t: "code",
            label: "forma",
            code: `Silly bot declares <clase> from <fichero> is needed here`,
          },
          {
            t: "p",
            text: "La importación resuelve la ruta del fichero, deduplica las inclusiones repetidas y protege frente a inclusiones cíclicas, con objeto de evitar colisiones de clases o métodos entre módulos (SPEC.md, §4.6).",
          },
        ],
      },
    ],
  },
  {
    id: "cap-9",
    num: "9",
    title: "Semántica de diagnósticos y errores",
    intro:
      "Este capítulo establece qué situaciones son errores de compilación, cuáles son pánicos de ejecución y cómo termina un programa.",
    sections: [
      {
        id: "9-1",
        num: "9.1",
        title: "Errores de compilación",
        blocks: [
          {
            t: "rules",
            items: [
              "Declaración duplicada de una clase no sobrescribible: `duplicate class`.",
              "Violación de las reglas R1 y R2 del apartado 4.4.",
              "Veto de inversión y incapacidad total según la matriz del apartado 6.4.",
              "Todo diagnóstico DEBE referenciar la línea del programa del usuario.",
            ],
          },
        ],
      },
      {
        id: "9-2",
        num: "9.2",
        title: "Sobrescritura de clases estándar",
        blocks: [
          {
            t: "p",
            text: "Si el programa de usuario declara `Silly bot learns class bool` o `class char`, el compilador desactiva la definición de biblioteca previa en lugar de fallar. Si el propio usuario redeclara la misma clase dos veces, se emite el error `duplicate class`.",
          },
        ],
      },
      {
        id: "9-3",
        num: "9.3",
        title: "Pánicos de ejecución",
        blocks: [
          {
            t: "rules",
            items: [
              "`__rt_panic_no_method`: ninguna clase activa implementa el método solicitado para el class_id en tiempo de ejecución.",
              "Violación de límites en un `box`, división por cero y agotamiento de la arena de memoria terminan la ejecución con un diagnóstico.",
            ],
          },
        ],
      },
      {
        id: "9-4",
        num: "9.4",
        title: "Terminación",
        blocks: [
          {
            t: "p",
            text: "La terminación normal de un programa se realiza mediante `sys_exit` (número 60) con código de retorno 0.",
          },
        ],
      },
    ],
  },
  {
    id: "cap-10",
    num: "10",
    title: "Requisitos de implementación del backend",
    intro:
      "Este capítulo fija el formato de salida, la disposición de objetos en memoria, las llamadas al sistema y el uso de registros. Todo ello es obligatorio para cualquier implementación conforme.",
    sections: [
      {
        id: "10-1",
        num: "10.1",
        title: "Formato de salida",
        blocks: [
          {
            t: "rules",
            items: [
              "El compilador DEBE emitir directamente un ejecutable ELF64 para x86_64 Linux.",
              "El compilador NO DEBE utilizar C como lenguaje intermedio ni depender de libc.",
              "La cabecera ELF DEBE ocupar 120 bytes y el ejecutable DEBE contener un único segmento PT_LOAD con permisos RWX cargado en 0x400000.",
            ],
          },
        ],
      },
      {
        id: "10-2",
        num: "10.2",
        title: "Disposición de objetos",
        blocks: [
          {
            t: "table",
            head: ["Objeto", "Desplazamiento 0", "Resto"],
            rows: [
              ["number", "class_id = 1", "+8: entero de 64 bits con signo."],
              ["box", "class_id = 2", "+8: puntero al número de tamaño. +16: capacidad. +24: puntero al bloque de referencias."],
              ["Clase de usuario", "class_id >= 3", "+8 · (i+1): puntero al campo i."],
            ],
          },
        ],
      },
      {
        id: "10-3",
        num: "10.3",
        title: "Llamadas al sistema",
        blocks: [
          {
            t: "table",
            head: ["Llamada", "rax", "Uso"],
            rows: [
              ["sys_read", "0", "Silly bot listens to; lectura de 1 byte desde stdin."],
              ["sys_write", "1", "Silly bot screams; escritura de 1 byte en stdout."],
              ["sys_munmap", "11", "Devolución de fragmentos vacíos del GC (Stage 5)."],
              ["sys_mmap", "9", "Reserva del heap al arrancar y de fragmentos del asignador."],
              ["sys_brk", "12", "Alternativa de reserva del heap."],
              ["sys_openat", "257", "Apertura de ficheros (Stage 4)."],
              ["sys_getdents64", "217", "Listado de directorios (Stage 5)."],
              ["fork / execve / wait4", "57 / 59 / 61", "Ejecución de programas externos (Stage 5)."],
              ["sys_exit", "60", "Terminación del programa."],
            ],
          },
          {
            t: "p",
            text: "Los números corresponden a la convención estándar de Linux x86_64.",
          },
        ],
      },
      {
        id: "10-4",
        num: "10.4",
        title: "Uso de registros",
        blocks: [
          {
            t: "table",
            head: ["Registro", "Uso"],
            rows: [
              ["r12", "self dentro de un método de clase."],
              ["r14", "Base de la tabla de ranuras de variables."],
              ["r15", "Siguiente byte libre del heap (asignador por avance)."],
              ["rdi", "Argumento (objeto) en la llamada a un método."],
              ["rax", "Valor de trabajo y valor de retorno de las rutinas del runtime."],
            ],
          },
        ],
      },
      {
        id: "10-5",
        num: "10.5",
        title: "Modelo de memoria",
        blocks: [
          {
            t: "p",
            text: "En Stage 0 y Stage 1 se realiza una única reserva de 256 MB mediante `sys_mmap` al arrancar. Los ejecutables emitidos por Stage 2 y Stage 3 reservan 1 GiB de memoria virtual. A partir del Stage 4 el asignador es dinámico, y se apoya en el recolector descrito en el capítulo 7.",
          },
        ],
      },
    ],
  },
  {
    id: "cap-11",
    num: "11",
    title: "Bootstrapping y conformidad",
    intro:
      "Este capítulo regula el proceso de arranque del compilador, la retirada de las etapas anteriores y las condiciones de conformidad.",
    sections: [
      {
        id: "11-1",
        num: "11.1",
        title: "Cadena de arranque",
        blocks: [
          {
            t: "rules",
            items: [
              "Cada etapa N DEBE compilarse con el compilador de la etapa N-1.",
              "Tras verificar la etapa N, el código fuente de la etapa N-1 PUEDE retirarse del camino de construcción.",
              "La verificación de cada etapa se realiza mediante la comprobación de punto fijo descrita en el apartado 1.5.",
              "El estado de cada etapa se refleja en la sección Estado del bootstrap de esta página.",
            ],
          },
        ],
      },
      {
        id: "11-2",
        num: "11.2",
        title: "Evolución posterior al Stage 5",
        blocks: [
          {
            t: "p",
            text: "Las extensiones posteriores al Stage 5, como enum, herencia, when y la gestión de errores por negación, no forman parte del lenguaje vigente y se describen en el Anexo B.",
          },
        ],
      },
    ],
  },
  {
    id: "anexo-a",
    num: "A",
    title: "Gramática (forma informal)",
    intro:
      "Este anexo ofrece una descripción de la gramática en notación EBNF. Es informativo. La gramática normativa es la implementada por stage0/src/parser.rs y stage0/src/stmt_parser.rs.",
    sections: [
      {
        id: "a-1",
        num: "A.1",
        title: "Producciones",
        blocks: [
          {
            t: "code",
            label: "EBNF informal",
            code: `programa       ::= { declaración | sentencia NL }
declaración    ::= clase | método-global
clase          ::= "Silly bot learns class" Ident { "with" Ident { Ident } } NL
                   { método-clase } "that is all" NL
método-clase   ::= "self learns" (Infinitivo | Pasivo) [ "taking" Ident ] NL
                   { sentencia NL } "that is all" NL
método-global  ::= "Silly bot learns" Infinitivo [ "taking" Ident ] NL
                   { sentencia NL } "that is all" NL
sentencia      ::= instanciación | lectura | mutación | llamada | control
instanciación  ::= ("Silly bot creates" Clase [ "with" Expr ]) "calls it" Ident
lectura        ::= Receptor "says" Campo
mutación       ::= Receptor "gets" Verbo [ Expr ]
llamada-pub    ::= Sujeto Verbo3s Objeto
llamada-priv   ::= ("self" | "Silly bot") "does" Infinitivo [ "to" Expr ]
control        ::= ("Silly bot" | "self") "does" Infinitivo ("while" | "if") Expr`,
          },
        ],
      },
    ],
  },
  {
    id: "anexo-b",
    num: "B",
    title: "Limitaciones medidas y propuestas posteriores al Stage 5",
    intro:
      "Este anexo recoge las limitaciones medidas por las pruebas del repositorio y las propuestas de trabajo futuro. Su contenido es no normativo.",
    sections: [
      {
        id: "b-1",
        num: "B.1",
        title: "Limitaciones medidas",
        blocks: [
          {
            t: "rules",
            items: [
              "Fragmentación y fijación en el GC no compactador: con 9 objetos vivos repartidos en fragmentos de 16 MiB, se conservan 336 MiB mapeados (relación 5016,8 veces el tamaño vivo).",
              "Ausencia de operadores a nivel de bit (band, bor, shl, shr). Las máscaras de flags de ELF y de syscalls se emulan mediante división y módulo.",
              "`gets all bossy and executes` es síncrono y bloqueante. No soporta ejecución en segundo plano, tuberías entre procesos hijos ni envp personalizado.",
              "`string` amplifica el consumo de memoria en torno a 32 veces. La autocompilación de Stage 5 requiere alrededor de 793 MiB de RSS máximo.",
              "SillyOS v0.5: almacenamiento volátil, espacio de direcciones único en Ring-0, `sys_munmap` de usuario sin reutilización de regiones, y ejecución cooperativa sin hilos ni planificación preventiva.",
            ],
          },
        ],
      },
      {
        id: "b-2",
        num: "B.2",
        title: "Propuestas para Stage 6 y posteriores",
        blocks: [
          {
            t: "rules",
            items: [
              "GC compactador, asignación por clases de tamaño (slab) o clases de propiedad única con liberación determinista (`we ain't hippies`).",
              "Operadores a nivel de bit en los enteros (getsBitwiseAnd, Or, Xor, Shl, Shr).",
              "Enumeraciones (`enum`), manejadores reactivos `when` y `does ... when`.",
              "Representación de `string` mediante un buffer compacto de bytes, manteniendo intacto el contrato de la interfaz.",
              "SillyOS v0.6: tablas de páginas por proceso en Ring-3, gestor de páginas libres, sistema de ficheros persistente sobre virtio-blk, tuberías reales e interrupciones de temporizador.",
              "Herencia (`reminds him of`), interfaces (`looks like`), introspección (`says what it is`, `is`) y manejo de errores por negación.",
              "Soporte multiarch real — Wasm is coming: existe una prueba de concepto experimental (parche sobre `sillyc-stage5`, no una nueva versión del compilador) que añade `--target wasm32` y emite módulos WebAssembly MVP directamente desde el AST y el pool de cadenas reales del frontend para `Silly bot shouts \"<literal>\"`, ejecutables sin Unicorn mediante `env.write(fd, ptr, len) -> i32`. El backend completo y la autocompilación del propio compilador a `sillyc.wasm` siguen pendientes.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "anexo-c",
    num: "C",
    title: "Registro de verificación",
    intro:
      "Este anexo documenta las comprobaciones efectuadas sobre el repositorio al preparar esta página, así como el alcance de dichas comprobaciones.",
    sections: [
      {
        id: "c-1",
        num: "C.1",
        title: "Instalación y obtención del repositorio",
        blocks: [
          {
            t: "rules",
            items: [
              "Radicle 1.10.3 instalado y nodo operativo en el entorno de verificación.",
              "Clonado de rad:z6TA5VYjHtofdcrtWTFWFya9fYeD completado. Repositorio sillybot, rama main, último commit ff8ca67 («feat: implement Stage 5 compiler, SillyOS kernel, and runtime features»).",
            ],
          },
        ],
      },
      {
        id: "c-2",
        num: "C.2",
        title: "Resultados de las pruebas del repositorio",
        blocks: [
          {
            t: "rules",
            items: [
              "Registro stage4_full_validation.log: «All Stage 0, Stage 1, Stage 2 & Stage 3 tests and research prototype passed.»",
              "Oráculos independientes citados en el registro: 835 casos decimal e int128, 814 de cadenas, 754 de float32 y float64, 154 sentencias de Silly-QL comparadas con SQLite en tres semillas (502721, 19 y 314159) y 626 comprobaciones del prototipo packed4.",
              "Punto fijo del Stage 5 verificado (gen2 = gen3), según docs/FUTURE_ROADMAP.md, §8.",
            ],
          },
        ],
      },
      {
        id: "c-3",
        num: "C.3",
        title: "Alcance de la verificación",
        blocks: [
          {
            t: "p",
            text: "La reconstrucción del compilador desde el código fuente no se ha ejecutado en este entorno, por no estar disponible la cadena de herramientas de Rust. Las afirmaciones de este documento sobre resultados de pruebas proceden de los registros versionados en el propio repositorio.",
          },
        ],
      },
    ],
  },
];

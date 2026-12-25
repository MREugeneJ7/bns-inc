export type ClassKind = "Nativa" | "Biblioteca" | "Recurso";

export interface Method {
  name: string;
  signature: string;
  description: string;
  params: string;
  returns: string;
  stage: number;
  quirk?: string;
  example?: string;
  nativeOnly?: boolean;
  playground?: boolean;
}

export interface ClassReference {
  id: string;
  name: string;
  kind: ClassKind;
  stage: number;
  classId?: string;
  description: string;
  constructor: string;
  fields: [string, string][];
  methods: Method[];
  quirks: string[];
  source: string;
  example: string;
  nativeOnly?: boolean;
  playground?: boolean;
}

export const repoUrl = "https://radicle.network/nodes/iris.radicle.network/rad:z6TA5VYjHtofdcrtWTFWFya9fYeD";

const m = (name: string, signature: string, description: string, params = "Ninguno", returns = "void; muta el receptor", stage = 0, quirk?: string, example?: string, nativeOnly = false, playground?: boolean): Method => ({ name, signature, description, params, returns, stage, quirk, example, nativeOnly, playground });

export const classes: ClassReference[] = [
  {
    id: "silly-bot", name: "Silly bot", kind: "Nativa", stage: 0,
    description: "Singleton global del programa. Es el punto de entrada, el espacio de nombres de los métodos de script y la interfaz de entrada/salida del runtime. No se instancia.",
    constructor: "Silly bot — instancia global implícita",
    fields: [],
    methods: [
      m("creates", "Silly bot creates <Clase> [with <arg>] calls it <nombre>", "Reserva e inicializa un objeto. Si la clase define getsCreated, lo invoca inmediatamente.", "Clase; argumento opcional; nombre de variable", "Instancia ligada al nombre", 0, "El constructor es una sentencia, no un método ordinario. Los campos de una clase se inicializan a cero.", "Silly bot creates number with 42 calls it answer\nSilly bot shouts answer"),
      m("listens", "Silly bot listens to <number>", "Lee un byte de stdin. En EOF escribe -1 en el receptor.", "number de destino", "void; escribe en el destino", 0, "No lee líneas ni cadenas. La entrada del editor es un buffer de bytes; el runtime nativo usa sys_read.", "Silly bot creates number calls it byte\nSilly bot listens to byte\nSilly bot shouts byte"),
      m("screams", "Silly bot screams <number>", "Escribe el byte bajo del número en stdout, sin añadir salto de línea.", "number o literal entero", "void", 0, "No imprime la representación decimal. 72 produce H; para imprimir 72 use shouts.", "Silly bot screams 72\nSilly bot screams 105\nSilly bot screams 10"),
      m("shouts", "Silly bot shouts <objeto>", "Imprime number como decimal; bool como true/false; char y string como texto. Otros objetos reciben getsShouted.", "Cualquier objeto; literal de texto desde Stage 3", "void", 2, "No añade salto de línea. Incluya \\n en una cadena o screams 10.", "Silly bot creates number with 42 calls it n\nSilly bot shouts n\nSilly bot screams 10", false, true),
      m("does", "Silly bot does <método> [to <arg>] [if|while <cond>]", "Invoca un método global; if lo ejecuta una vez y while lo repite mientras la condición no sea cero.", "Infinitivo; argumento opcional; condición opcional", "void", 0, "Stage 0–1 sólo tiene while. Un if se emula con una guarda que se pone a cero al final del método.", "Silly bot learns greet\n    Silly bot screams 72\n    Silly bot screams 105\n    Silly bot screams 10\nthat is all\nSilly bot does greet"),
      m("learns", "Silly bot learns <método> [taking <parámetro>] … that is all", "Declara un método global. Cada método admite como máximo un parámetro.", "Nombre en infinitivo; parámetro opcional", "Declaración", 0, "No hay return explícito; el resultado se comunica mutando objetos o campos."),
      m("learns class", "Silly bot learns class <nombre> [with <campos>] … that is all", "Declara una clase y sus métodos. Los campos se listan separados por espacios.", "Nombre y campos opcionales", "Declaración", 0, "No existe herencia nominal. Los métodos externos se resuelven por class_id."),
      m("learns passive", "Silly bot learns passive <participio> for <infinitivo>", "Registra la forma irregular del participio pasivo para el despacho activo.", "Participio e infinitivo", "Declaración", 0, "Sin registro se aplica la regla regular: -e → -ed; consonante+y → -ied; resto → -ed.", "Silly bot learns passive bought for buy\nSilly bot learns class bread with stock\n    self learns getsBought taking buyer\n        Silly bot screams 67\n        Silly bot screams 10\n    that is all\nthat is all\nSilly bot learns class user with id\nthat is all\nSilly bot creates bread calls it pan\nSilly bot creates user calls it carlos\ncarlos buys pan"),
      m("adds", "Silly bot adds <valor> to <number>", "Forma activa que cataliza la mutación pasiva getsAdded del objeto destino.", "Valor y número destino", "void; muta el destino", 0, "No es un operador infijo ni una expresión que devuelva un número.", "Silly bot creates number with 3 calls it n\nSilly bot adds 4 to n\nSilly bot shouts n"),
      m("declares", "Silly bot declares <clase> from <ruta> is needed here", "Importa una clase desde un fichero .silly y sus dependencias.", "Nombre de clase y ruta de fichero", "Declaración", 4, "No hay aislamiento de nombres. Las rutas relativas se resuelven desde el fichero importador; la deduplicación usa dispositivo e inodo y las cadenas de más de 32 archivos fallan.", undefined, true),
      m("forgets", "Silly bot forgets <objeto> | everything", "Destruye inmediatamente un objeto e invalida sus alias, o solicita una colección conservadora si se usa everything.", "Objeto o everything", "void", 4, "forgets everything no destruye objetos alcanzables. La destrucción explícita invoca getsForgotten antes de liberar recursos.", undefined, true),
      m("mourns", "Silly bot mourns <objeto> by <método>", "Registra un observador débil de una sola ejecución para la destrucción del objeto.", "Instancia y método global", "void", 4, "Los observadores se invocan en orden LIFO después del destructor. No admite cancelación ni seguridad multihilo.", undefined, true),
      m("receives", "Silly bot receives from the one above into <box>", "Recibe los argumentos del proceso progenitor en un box de cadenas.", "box destino", "void", 5, "Es la interfaz de argumentos del runtime de Stage 5; no equivale a stdin.", undefined, true),
      m("peeks / pokes", "Silly bot peeks <dir> into <n> | Silly bot pokes <dir> with <byte>", "Acceso bare-metal a memoria: lectura y escritura de un byte.", "Dirección y destino/valor", "void", 5, "Sólo modo --freestanding. Las variantes peeksQuad y pokesQuad operan sobre 8 bytes.", undefined, true),
      m("inhales / exhales", "Silly bot inhales port <puerto> into <n> | Silly bot exhales <byte> to port <puerto>", "Entrada y salida por puertos de hardware en modo bare-metal.", "Puerto y destino/valor", "void", 5, "Primitivas de SillyOS; no se exponen al navegador ni al runtime Linux ordinario.", undefined, true),
      m("fancies a cuppa", "Silly bot fancies a cuppa [for <ms>]", "Suspende el proceso durante el tiempo indicado.", "Milisegundos opcionales; por defecto 240000", "void", 5, "Es una espera bloqueante. No se expone en el editor para evitar bloquear el hilo del navegador.", undefined, true),
      m("gets all bossy", "Silly bot gets all bossy and executes <archivo> [passing <arg>] [into <rc>]", "Ejecuta un programa externo de forma síncrona con fork, execve y wait4.", "Ruta; argumentos opcionales; código de retorno opcional", "Código de retorno en rc", 5, "No usa /bin/sh. No soporta pipes, ejecución en segundo plano ni envp personalizado.", undefined, true),
    ],
    quirks: ["No hay public ni private: la visibilidad se codifica en la conjugación del verbo.", "<objeto externo> does <método> y self <método>s son errores de compilación.", "Todo método admite como máximo un parámetro. Agrupe varios valores en una clase con campos."],
    source: "SPEC.md §§2.1, 3.4, 4.4; stage0/src/stmt_parser.rs",
    example: "Silly bot learns greet\n    Silly bot screams 72\n    Silly bot screams 111\n    Silly bot screams 10\nthat is all\n\nSilly bot does greet",
  },
  {
    id: "number", name: "number", kind: "Nativa", stage: 0, classId: "1",
    description: "Valor numérico empaquetado como objeto. Las operaciones son mensajes pasivos que mutan el receptor; no existen operadores infijos. En Stage 0–2 es i64; desde Stage 3 el runtime nativo amplía el modelo a int128 y reales.",
    constructor: "Silly bot creates number [with <valor>] calls it <nombre>",
    fields: [["subset", "0 = entero; 1 = real (Stage 3)."], ["precision", "0 = 32 bits; 1 = 64 bits; 3 = 128 bits (Stage 3)."], ["raw_value", "Valor de 64 bits en el layout de Stage 0–2; no es un campo público del lenguaje."]],
    methods: [
      m("getsSet", "<n> getsSet <valor>", "Asigna el valor al receptor. Copia el valor, no la identidad del número.", "number o literal entero", "void; n = valor", 0, "Los números se copian por valor al insertarlos en un box.", "Silly bot creates number calls it n\nn getsSet 42\nSilly bot shouts n"),
      m("getsAdded", "<n> getsAdded <valor>", "Suma in-place.", "number o literal entero", "void; n = n + valor", 0, "No devuelve un objeto nuevo.", "Silly bot creates number with 21 calls it n\nn getsAdded 21\nSilly bot shouts n"),
      m("getsSubtracted", "<n> getsSubtracted <valor>", "Resta in-place.", "number o literal entero", "void; n = n - valor", 0),
      m("getsMultiplied", "<n> getsMultiplied <valor>", "Multiplica in-place.", "number o literal entero", "void; n = n × valor", 0),
      m("getsDivided", "<n> getsDivided <valor>", "División entera in-place.", "number o literal entero", "void; n = n / valor", 0, "Dividir por cero es un pánico de runtime.", "Silly bot creates number with 10 calls it n\nn getsDivided 2\nSilly bot shouts n"),
      m("getsModulus", "<n> getsModulus <valor>", "Resto entero in-place.", "number o literal entero", "void; n = n % valor", 0, "El divisor cero es un error de ejecución."),
      m("getsCompared", "<n> getsCompared <valor>", "Compara igualdad y sobrescribe el receptor con 1 si son iguales o 0 si no.", "number o literal entero", "void; n = 0 o 1", 0, "Destructivo: el valor original se pierde. Guarde una copia si lo necesita.", "Silly bot creates number with 42 calls it n\nn getsCompared 42\nSilly bot shouts n"),
      m("getsLessThan", "<n> getsLessThan <valor>", "Compara menor que y sobrescribe el receptor con 1 o 0.", "number o literal entero", "void; n = 0 o 1", 0, "También es destructivo."),
      m("getsSubset", "<n> getsSubset <0|1>", "Selecciona el subconjunto entero o real del valor.", "0 = entero; 1 = real", "void", 3, "Introducido en Stage 3; no probado en la batería del emulador del navegador.", undefined, true),
      m("getsPrecision", "<n> getsPrecision <0|1|3>", "Selecciona precisión de 32, 64 o 128 bits.", "Código de precisión", "void", 3, "El código 3 significa int128 o decimal de 39 dígitos, no 128 bits de float IEEE.", undefined, true),
      m("getsReal / getsInt", "<n> getsReal | <n> getsInt", "Convierte el receptor entre los subconjuntos real y entero.", "Ninguno", "void", 3, "Las conversiones y la aritmética decimal son experimentales fuera de los casos cubiertos por pruebas.", undefined, true),
      m("compacts", "<n> compacts <precisión>", "Compacta un entero con precisión inmutable y conserva la identidad entre alias.", "-5, -4, -3, -2, -1, 0, 1 o 3", "void", 4, "No se puede cambiar la precisión después de compactar. Los reales compactos no existen en Stage 4.", undefined, true),
    ],
    quirks: ["No hay operadores +, -, ==, < ni precedencia de operadores. Todo es un mensaje.", "Los métodos de comparación mutan el receptor; no son predicados puros.", "Stage 3 usa 64 bytes por número (frente a 16 bytes en Stage 0–2); en el playground se ejecuta el binario real de Stage 5, aunque int128/reales no están verificados en la batería del host.", "La escala compacta es -5=1 bit, -4=2, -3=4, -2=8, -1=16, 0=32, 1=64 y 3=128 bits."],
    source: "SPEC.md §§2.2, 4.5.4; stage4/README.md §3; stage0/src/codegen/runtime.rs",
    example: "Silly bot creates number with 40 calls it answer\nanswer getsAdded 2\nSilly bot shouts answer\nSilly bot screams 10",
  },
  {
    id: "box", name: "box", kind: "Nativa", stage: 0, classId: "2",
    description: "Array dinámico heterogéneo de referencias a objetos. Es la estructura de listas, buffers, tablas de símbolos y ASTs del compilador. Los índices empiezan en cero.",
    constructor: "Silly bot creates box calls it <nombre>",
    fields: [["size", "Objeto number con la longitud actual. Se obtiene mediante <box> says size."]],
    methods: [
      m("pushes", "<box> pushes <objeto>", "Añade una referencia al final del array.", "Objeto o literal", "void", 0, "Los number se copian por valor; las demás clases se comparten por referencia.", "Silly bot creates box calls it items\nitems pushes 10\nitems pushes 20\nSilly bot shouts items says size"),
      m("getsAt", "<box> getsAt <índice> into <destino>", "Lee el elemento del índice y lo asigna al destino.", "Índice entero; variable destino", "void; destino apunta al elemento", 0, "Índice negativo o fuera de rango: pánico. El destino debe existir previamente en el compilador nativo.", "Silly bot creates box calls it items\nitems pushes 42\nSilly bot creates number calls it n\nitems getsAt 0 into n\nSilly bot shouts n"),
      m("putsAt", "<box> putsAt <índice> from <fuente>", "Sustituye el elemento del índice por el objeto fuente.", "Índice y fuente", "void", 0, "No extiende el array. El índice debe existir."),
      m("pops", "<box> pops [into <destino>]", "Quita y opcionalmente devuelve el último elemento.", "Variable destino opcional", "void; destino opcional", 5, "El pop de Stage 5 se documenta como operación final. La limpieza de referencias en Stage 4 era una limitación pendiente.", "Silly bot creates box calls it items\nitems pushes 7\nSilly bot creates number calls it n\nitems pops into n\nSilly bot shouts n"),
      m("says size", "<box> says size", "Obtiene la longitud actual como objeto number.", "Ninguno", "number", 0, "Es una expresión de lectura, no un método mutador."),
    ],
    quirks: ["La cabecera ocupa 32 bytes: class_id, size, capacity y puntero al buffer.", "No hay comprobación de tipo de los elementos: un box puede contener clases distintas.", "En el playground el crecimiento está limitado por el tope de mmap del emulador (128 MiB por petición) y la memoria disponible en WebAssembly."],
    source: "SPEC.md §2.3; stage0/src/codegen/runtime.rs; docs/FUTURE_ROADMAP.md §8",
    example: "Silly bot creates box calls it items\nitems pushes 10\nitems pushes 20\nSilly bot creates number calls it n\nitems getsAt 1 into n\nSilly bot shouts n",
  },
  {
    id: "bool", name: "bool", kind: "Biblioteca", stage: 2, classId: "3",
    description: "Clase de biblioteca respaldada por number. Toda entrada distinta de cero se normaliza a verdadero. Los métodos de comparación y lógica mutan el valor del receptor.",
    constructor: "Silly bot creates bool [with <valor>] calls it <nombre>",
    fields: [["valor", "number interno normalizado a 0 o 1."]],
    methods: [
      m("getsCreated", "<bool> getsCreated <valor>", "Constructor pasivo; normaliza el argumento a 0 o 1.", "number, bool o literal", "void", 2, "El compilador lo invoca al crear la instancia."),
      m("getsTruth", "<bool> getsTruth <valor>", "Asigna la verdad del argumento, normalizando a 0 o 1.", "number o bool", "void", 2),
      m("negates", "<bool> negates", "Invierte el valor lógico del receptor.", "Ninguno", "void", 2, "El método se declara como negate; la llamada pública lleva -s.", "Silly bot creates bool with true calls it flag\nflag negates\nSilly bot shouts flag"),
      m("equals", "<bool> equals <otro>", "Compara igualdad lógica y sobrescribe valor.", "bool o número", "void; valor = 0 o 1", 2, "El nombre del método es equals, no equal; no se pierde la s al buscarlo."),
      m("ands / ors", "<bool> ands <otro> | <bool> ors <otro>", "AND y OR lógicos in-place.", "bool o número", "void", 2, "No hay cortocircuito de expresiones: los argumentos son valores ya evaluados."),
      m("getsShouted", "<bool> getsShouted", "Imprime true o false en minúsculas.", "Ninguno", "void", 2),
    ],
    quirks: ["bool y char son clases de usuario de la stdlib, no primitivas del runtime.", "El usuario puede sobrescribir la clase estándar bool; una redeclaración duplicada del usuario sí es error.", "Los métodos equals, and y or modifican el propio bool."],
    source: "stdlib/stage3.silly; stdlib/stage2.silly",
    example: "Silly bot creates bool with 0 calls it flag\nflag negates\nSilly bot shouts flag\nSilly bot screams 10",
  },
  {
    id: "char", name: "char", kind: "Biblioteca", stage: 2, classId: "4",
    description: "Carácter respaldado por un código numérico ASCII. Los literales de un carácter se escriben entre comillas simples. No es un tipo Unicode completo.",
    constructor: "Silly bot creates char [with <código|carácter>] calls it <nombre>",
    fields: [["ascii", "Código numérico del carácter."]],
    methods: [
      m("getsCreated", "<char> getsCreated <código>", "Inicializa el código ASCII.", "number o literal char", "void", 2),
      m("getsAscii", "<char> getsAscii <código>", "Cambia el código ASCII del receptor.", "number o literal char", "void", 2),
      m("screams", "<char> screams", "Escribe el carácter mediante Silly bot screams.", "Ninguno", "void", 2, "El método se declara como scream; la llamada externa es screams."),
      m("getsShouted", "<char> getsShouted", "Protocolo de salida polimórfica para shouts.", "Ninguno", "void", 2),
      m("equals", "<char> equals <otro>", "Compara códigos ASCII y sobrescribe ascii con 0 o 1.", "char o number", "void; ascii = 0 o 1", 2, "Quirk importante: después de equals el objeto deja de contener el carácter original.", "Silly bot creates char with 'A' calls it ch\nSilly bot shouts ch\nSilly bot screams 10"),
    ],
    quirks: ["El constructor acepta un número; el lexer de Stage 2 también admite literales 'H' y '\\n'.", "No existe decodificación UTF-8 en el runtime: es un byte ASCII.", "equals es destructivo: convierte ascii en un resultado booleano."],
    source: "stdlib/stage3.silly; stdlib/stage2.silly",
    example: "Silly bot creates char with 'H' calls it ch\nSilly bot shouts ch\nSilly bot screams 10",
  },
  {
    id: "string", name: "string", kind: "Biblioteca", stage: 3, classId: "5",
    description: "Cadena compuesta por un box de char. Los literales se almacenan en el pool de datos del ELF; las operaciones de la clase se implementan en Silly Bot, no en C.",
    constructor: "Silly bot creates string [with <cadena>] calls it <nombre>",
    fields: [["chars", "box de instancias char."], ["len", "Longitud; se actualiza en las operaciones de la clase."], ["size", "Alias de longitud de Stage 3; también puede consultarse len."], ["eq", "bool con el resultado de equals, getsCompared o contains."]],
    methods: [
      m("getsCreated", "<string> getsCreated <fuente>", "Copia la cadena fuente al construir la instancia.", "string", "void", 3),
      m("getsSet", "<string> getsSet <fuente>", "Sustituye el contenido por una copia de la fuente.", "string", "void", 3, "La autoasignación s getsSet s es segura gracias al helper _strOp.", "Silly bot creates string with \"Hola\" calls it s\ns getsSet \"Mundo\"\nSilly bot shouts s"),
      m("getsAdded", "<string> getsAdded <cola>", "Concatena la cola al final del receptor.", "string", "void", 3, "s getsAdded s está soportado; se preserva la fuente al iterar.", "Silly bot creates string with \"Hola\" calls it s\ns getsAdded \" mundo\\n\"\nSilly bot shouts s"),
      m("pushChars", "<string> pushChars <char>", "Añade una copia del char al final.", "char", "void", 3, "El método se declara pushChar; la llamada pública añade -s.", "Silly bot creates string with \"Hi\" calls it s\nSilly bot creates char with '!' calls it ch\ns pushChars ch\nSilly bot shouts s"),
      m("fromBoxs", "<string> fromBoxs <box>", "Reconstruye la cadena desde un box de char.", "box de char", "void", 3, "El método se declara fromBox y se invoca como fromBoxs."),
      m("clears", "<string> clears", "Vacía la cadena y reinicia len a cero.", "Ninguno", "void", 3),
      m("equals", "<string> equals <otra>", "Compara contenido y escribe el resultado en eq.", "string", "void; eq = bool", 3, "No devuelve un bool directamente: consulte <string> says eq.", "Silly bot creates string with \"Ada\" calls it s\ns equals \"Ada\"\nSilly bot shouts s says eq"),
      m("getsCompared", "<string> getsCompared <otra>", "Alias pasivo de equals; escribe eq.", "string", "void; eq = bool", 3),
      m("contains", "<string> contains <aguja>", "Busca una subcadena y escribe el resultado en eq.", "string", "void; eq = bool", 3, "La búsqueda es por caracteres, no por bytes Unicode normalizados.", "Silly bot creates string with \"Silly Bot\" calls it s\ns contains \"Bot\"\nSilly bot shouts s says eq"),
      m("getsShouted", "<string> getsShouted", "Emite todos los caracteres de la cadena.", "Ninguno", "void", 3),
    ],
    quirks: ["La representación actual amplifica el uso de memoria aproximadamente 32× frente a un buffer de bytes compacto.", "El helper _strOp conserva el estado de iteración por llamada para evitar corrupción en autoasignación y autoconcatenación.", "Las cadenas no son UTF-8 normalizado: son secuencias de char."],
    source: "stdlib/stage3.silly; SPEC.md §4.5.4; docs/FUTURE_ROADMAP.md §8",
    example: "Silly bot creates string with \"Silly\" calls it s\ns getsAdded \" Bot\\n\"\nSilly bot shouts s",
  },
  {
    id: "file", name: "File", kind: "Recurso", stage: 4, nativeOnly: true,
    description: "Descriptor de fichero o directorio con syscalls directas de Linux. Los errores se comunican mediante status, no excepciones. La API de cursor y listado se amplió en Stage 5.",
    constructor: "Silly bot creates File with <ruta:string> calls it <nombre>",
    fields: [["path", "Ruta como string."], ["mode", "0 = sólo lectura; 1 = lectura/escritura."], ["type", "0 = fichero regular; 1 = directorio."], ["fd", "Descriptor; -1 si está cerrado."], ["status", "0 = éxito; 1 = EOF; negativo = errno."], ["value", "Último byte leído."], ["position", "Cursor consultado mediante tells."]],
    methods: [
      m("setsMode / setsType", "<file> setsMode <0|1> | <file> setsType <0|1>", "Configura modo y tipo antes de abrir.", "Código de modo o tipo", "void", 4),
      m("opens / creates", "<file> opens | <file> creates", "Abre un recurso existente o crea uno nuevo.", "Ninguno", "void; status", 4, "creates falla si ya existe y no trunca. Permisos: 0600 fichero, 0700 directorio, sujetos a umask."),
      m("readsByte / writesByte", "<file> readsByte | <file> writesByte <byte>", "Lee o escribe un byte en la posición actual.", "Byte para escritura", "void; status y value", 4, "value sólo es válido si status = 0. EOF se comunica con status = 1."),
      m("closes", "<file> closes", "Cierra el descriptor y libera el bloqueo consultivo asociado.", "Ninguno", "void; status", 4, "Use closes explícito si necesita detectar errores de cierre sin abortar."),
      m("removes", "<file> removes", "Elimina el fichero o directorio vacío; requiere modo 1.", "Ninguno", "void; status", 4),
      m("makeExecutable", "<file> makeExecutable", "Añade el bit de ejecución del propietario.", "Ninguno", "void; status", 4, "Devuelve -22 en directorios. fstat seguido de fchmod no es atómico frente a cambios concurrentes."),
      m("seeks / tells", "<file> seeks <offset> | <file> tells", "Posiciona el cursor desde el inicio o consulta la posición actual.", "Offset no negativo de 32/64 bits", "void; position sólo si status = 0", 4, "position no se actualiza automáticamente con readsByte/writesByte. Llame tells."),
      m("truncates", "<file> truncates <longitud>", "Trunca o extiende el fichero sin mover el cursor.", "Longitud no negativa de 32/64 bits", "void; status", 4, "Si crece, Linux expone ceros en el hueco. No hay append atómico."),
      m("lists", "<dir> lists into <box>", "Lista entradas de directorio mediante getdents64, excluyendo . y ..", "box destino", "void", 5, "Disponible en Stage 5; no forma parte de la transición 3.1."),
    ],
    quirks: ["No hay API por bloques, renombrado, recuperación ni transacciones.", "Abrir un descriptor ya abierto devuelve -16; un descriptor cerrado devuelve -9; truncar en sólo lectura devuelve -13; tipo u offset inválido devuelve -22.", "Rutas de más de 4095 bytes o con NUL embebido se rechazan. No hay política segura de symlinks ni protección de carreras.", "openat sigue symlinks y valida el tipo después con fstat; abrir dispositivos puede tener efectos antes del rechazo.", "En el Playground, File opera sobre un VFS en memoria (/workspace) con openat, read, write, lseek, fstat y close. truncates (ftruncate), removes (unlinkat), mkdirat, makeExecutable (fchmod) y lists (getdents64) devuelven -38 (ENOSYS)."],
    source: "stage4/file_transition.silly; stage4/README.md §§2, 3.11; stage4/LIMITACIONES_TRANSICION.md",
    example: "Silly bot creates File with \"datos.txt\" calls it f\nf setsMode 1\nf creates\nf writesByte 65\nf closes",
  },
  {
    id: "file-sync", name: "FileSync", kind: "Recurso", stage: 4, nativeOnly: true,
    description: "Sincroniza un descriptor abierto con fsync. No realiza búsqueda de rutas después de abrir el fichero.",
    constructor: "Silly bot creates FileSync calls it <nombre>", fields: [["status", "0 o errno negativo de fsync."]],
    methods: [m("syncs", "<sync> syncs <file>", "Invoca fsync sobre el descriptor del File abierto.", "File abierto", "void; status", 4, "No garantiza persistencia transaccional ni recuperación del estado de la aplicación.")],
    quirks: ["El descriptor debe estar abierto. Un descriptor cerrado produce -9.", "No sincroniza el directorio padre al crear un fichero nuevo."],
    source: "stage4/file_sync.silly; stage4/README.md §3.4",
    example: "Silly bot creates FileSync calls it syncer\nsyncer syncs file\nSilly bot shouts syncer says status",
  },
  {
    id: "file-lock", name: "FileLock", kind: "Recurso", stage: 4, nativeOnly: true,
    description: "Bloqueo consultivo exclusivo y no bloqueante sobre un descriptor abierto mediante flock(LOCK_EX | LOCK_NB).",
    constructor: "Silly bot creates FileLock calls it <nombre>", fields: [["status", "0 o errno negativo de flock."]],
    methods: [m("locks", "<lock> locks <file>", "Intenta obtener un bloqueo exclusivo no bloqueante.", "File abierto", "void; status", 4, "No hay unlock explícito: el bloqueo permanece unido al descriptor hasta closes o forgets.")],
    quirks: ["Consultivo: otros procesos que no usen flock pueden ignorarlo.", "No coordina hilos; no es una primitiva de seguridad.", "El bloqueo se libera al cerrar el descriptor; no hay timeout ni espera."],
    source: "stage4/file_sync.silly; stage4/README.md §3.4",
    example: "Silly bot creates FileLock calls it locker\nlocker locks file\nSilly bot shouts locker says status",
  },
  {
    id: "packed-ints", name: "PackedInts", kind: "Recurso", stage: 4, nativeOnly: true,
    description: "Almacenamiento nativo de enteros empaquetados en una región mmap. Es distinto de number compacts: el contenedor conserva un buffer de valores, no objetos number individuales.",
    constructor: "Silly bot creates PackedInts with <precisión> calls it <nombre>",
    fields: [["size", "Número de elementos reservados."], ["precision", "Código de precisión."], ["status", "Estado de la última operación."], ["value", "Último valor leído."], ["bytes", "Bytes lógicos empaquetados; excluye redondeo a página y controles."]],
    methods: [
      m("allocates", "<packed> allocates <n>", "Reserva almacenamiento para n enteros.", "Cantidad no negativa", "void; status", 4),
      m("puts", "<packed> puts <PackedCell>", "Escribe un valor en el índice del PackedCell.", "PackedCell con index y value", "void; status", 4),
      m("reads", "<packed> reads <índice>", "Lee el valor del índice y lo escribe en value.", "Índice entero", "void; value y status", 4),
      m("releases", "<packed> releases", "Libera la región mmap del buffer.", "Ninguno", "void; status", 4, "Debe llamarse explícitamente para detectar errores de liberación. forgets también libera, pero un fallo de munmap aborta."),
    ],
    quirks: ["Precisión -5..-1, 0, 1 y 3: 1, 2, 4, 8, 16, 32, 64 y 128 bits.", "El contador de bytes no incluye redondeo a página ni objetos de control.", "No confundir con packed4, el prototipo histórico basado en number estándar."],
    source: "stage4/packed_native.silly; stage4/README.md §3.3; stage4/LIMITACIONES_TRANSICION.md",
    example: "Silly bot creates PackedInts with -3 calls it packed\npacked allocates 8\nSilly bot creates PackedCell with 0 calls it cell\ncell setsValue 7\npacked puts cell\npacked releases",
  },
  {
    id: "packed-cell", name: "PackedCell", kind: "Recurso", stage: 4, nativeOnly: true,
    description: "Objeto de transporte para una escritura en PackedInts. Encapsula un índice y un valor para respetar la aridad máxima de un parámetro.",
    constructor: "Silly bot creates PackedCell with <índice> calls it <nombre>", fields: [["index", "Índice del elemento."], ["value", "Valor a escribir."]],
    methods: [m("setsValue", "<cell> setsValue <valor>", "Asigna el valor que se escribirá en PackedInts.", "number", "void", 4)],
    quirks: ["No almacena el valor empaquetado; sólo transporta los datos de una operación puts."],
    source: "stage4/packed_native.silly",
    example: "Silly bot creates PackedCell with 0 calls it cell\ncell setsValue 7",
  },
  {
    id: "memory", name: "Memory", kind: "Recurso", stage: 4, nativeOnly: true,
    description: "Interfaz de control y métricas del recolector conservador. Las métricas son instantáneas y no garantizan la liberación inmediata de objetos inalcanzables.",
    constructor: "Silly bot creates Memory calls it <nombre>",
    fields: [["live", "Bytes vivos."], ["collected", "Bytes recolectados."], ["reclaimed", "Bytes reclamados."], ["mapped", "Bytes mapeados; excluye páginas de observadores débiles."], ["allocations", "Número de asignaciones."]],
    methods: [
      m("collects", "<memory> collects", "Solicita una pasada del GC conservador.", "Ninguno", "void", 4, "Falsos positivos en pila/registros pueden retener objetos."),
      m("pauses / resumes", "<memory> pauses | <memory> resumes", "Pausa o reanuda las colecciones automáticas.", "Ninguno", "void", 4),
      m("measures", "<memory> measures", "Actualiza live, collected, reclaimed, mapped y allocations.", "Ninguno", "void; métricas", 4, "mapped no incluye las páginas de la tabla débil de mourns."),
    ],
    quirks: ["Stage 4 reutiliza bloques liberados dentro del proceso; no devuelve chunks al SO salvo PackedInts.", "Stage 5 añade munmap de chunks vacíos, pero el GC no compacta: 9 objetos pueden fijar 336 MiB por fragmentación."],
    source: "stage4/gc_api.silly; stage4/LIMITACIONES_TRANSICION.md; docs/FUTURE_ROADMAP.md §8",
    example: "Silly bot creates Memory calls it memory\nmemory collects\nmemory measures\nSilly bot shouts memory says live",
  },
  {
    id: "socket", name: "Socket", kind: "Recurso", stage: 6, nativeOnly: true,
    description: "Socket TCP IPv4 nativo sobre syscalls Linux (socket, setsockopt SO_REUSEADDR, bind, listen, accept, read, sendto MSG_NOSIGNAL, close). Libera el descriptor automáticamente vía GC si se pierde la referencia.",
    constructor: "Silly bot creates Socket calls it <nombre>",
    fields: [["fd", "Descriptor del socket o -1."], ["status", "0 o errno negativo / bytes leídos o escritos."], ["bytesRead", "Bytes leídos en la última lectura."], ["bytesWritten", "Bytes enviados en la última escritura."]],
    methods: [
      m("listens", "<server> listens <puerto>", "Abre, activa SO_REUSEADDR, enlaza INADDR_ANY y escucha en el puerto TCP.", "Puerto entero", "void; fd y status", 6),
      m("accepts", "<server> accepts <clientSocket>", "Acepta una conexión entrante y adopta el descriptor en clientSocket.", "Socket", "void; status (-EINTR si SIGINT/SIGTERM)", 6),
      m("connects", "<client> connects <puerto>", "Conecta a 127.0.0.1:<puerto>.", "Puerto entero", "void; fd y status", 6),
      m("reads / appends", "<client> reads <str> | <client> appends <str>", "Lee o concatena directamente en un string compacto sin conversiones intermedias.", "string", "void; bytesRead y status", 6),
      m("writes", "<client> writes <str>", "Envía bytes usando sendto(..., MSG_NOSIGNAL) para que un cliente desconectado no mate al servidor con SIGPIPE.", "string", "void; bytesWritten y status", 6),
      m("streams", "<client> streams <File>", "Envía un File abierto en chunks de 16 KiB directamente por el socket sin alojar el fichero en el heap.", "File abierto", "void; bytesWritten y status", 6),
      m("closes", "<sock> closes", "Cierra el descriptor del socket.", "Ninguno", "void; fd = -1", 6),
    ],
    quirks: ["Ignora SIGPIPE en listens y usa MSG_NOSIGNAL en writes/streams.", "Si accept devuelve -EINTR tras kickingTheBucket, ejecuta el hook de cierre cleanly."],
    source: "stage6/runtime/rt_stage6.s; stage6/compiler/02_stdlib_payload.silly",
    example: "Silly bot creates Socket calls it srv\nsrv listens 8080\nSilly bot creates Socket calls it cli\nsrv accepts cli\ncli writes \"HTTP/1.1 200 OK\\r\\n\\r\\nok\"\ncli closes\nsrv closes",
  },
  {
    id: "str-query", name: "StrQuery", kind: "Biblioteca", stage: 6, nativeOnly: true,
    description: "Compañero navaja suiza para string (especialmente string compacts, 1 byte/carácter con bloque NO_SCAN seguro para el GC): indexOf, slice, byteAt, trim, lowercase e inspección de compactación.",
    constructor: "Silly bot creates StrQuery calls it <nombre>",
    fields: [["target", "Cadena objetivo."], ["start", "Índice inicial."], ["len", "Longitud para slice."], ["result", "Resultado numérico (índice, byte o 0/1)."], ["str", "Cadena compacta resultante."]],
    methods: [
      m("finds", "<q> finds <needle>", "Busca needle desde start y deja el índice en result (-1 si no aparece).", "string", "void; result", 6),
      m("slices", "<q> slices", "Extrae el subrango [start, start+len) como string compacto en str.", "Ninguno", "void; str", 6),
      m("peekBytes", "<q> peekBytes <idx>", "Lee el byte bruto en idx (0..255 o -1).", "number", "void; result", 6),
      m("lowercases / trims", "<q> lowercases | <q> trims", "Genera una versión compacta en minúsculas o sin espacios ASCII extremos.", "Ninguno", "void; str", 6),
      m("inspectCompacts", "<q> inspectCompacts", "Deja 1 en result si target es compacto (SBUF), 0 si es legacy.", "Ninguno", "void; result", 6),
    ],
    quirks: ["Un string se compacta in-place con `s compacts` o se crea compacto directamente con `Silly bot creates string compacts calls it s`."],
    source: "stage6/runtime/rt_stage6.s; stage6/compiler/02_stdlib_payload.silly",
    example: "Silly bot creates string compacts calls it s\ns getsAdded \"Hola Sillyboot\"\nSilly bot creates StrQuery calls it q\nq setTargets s\nq finds \"Sillyboot\"",
  },
  {
    id: "anatomy", name: "Anatomy", kind: "Recurso", stage: 6, nativeOnly: true,
    description: "Vista privada de reflexión por pudor: sólo nace si la clase declaró `self is naked` (directamente o por herencia). Permite listar, leer y escribir campos por nombre para IoC/autowiring, Silly-JPA y JSON genérico.",
    constructor: "Silly bot creates Anatomy with <instancia> calls it <nombre>",
    fields: [["className", "Nombre de la clase concreta."], ["value", "Valor leído por fetches."], ["result", "1 si tuvo éxito, 0 si el campo no existe."]],
    methods: [
      m("lists", "<anatomy> lists <box>", "Llena el box con los nombres de todos los campos (heredados primero).", "box", "void", 6),
      m("targets", "<anatomy> targets <campo>", "Selecciona el campo objetivo para fetches o writes.", "string", "void", 6),
      m("fetches", "<anatomy> fetches", "Lee el valor del campo seleccionado en value.", "Ninguno", "void; value y result", 6),
      m("writes", "<anatomy> writes <valor>", "Escribe valor en el campo seleccionado de la instancia.", "cualquier objeto", "void; result", 6),
    ],
    quirks: ["Si la clase no es naked, aborta con pudor victoriano: `silly runtime: how indecent, class is not naked`.", "Si la clase declaró `self don't be nosey`, también bloquea herencia e introspección."],
    source: "stage6/runtime/rt_stage6.s; stage6/compiler/09_dispatch_and_driver.silly",
    example: "Silly bot creates Anatomy with contact calls it a\na targets \"name\"\na writes \"Ada\"\na fetches\nSilly bot shouts a says value",
  },
  {
    id: "mirror", name: "Mirror", kind: "Recurso", stage: 6, nativeOnly: true,
    description: "Descubrimiento de clases por rol (`looks like`) e instanciación dinámica de clases `is naked`. Motor de component scanning de SillyContext y de entidades en Silly-JPA.",
    constructor: "Silly bot creates Mirror calls it <nombre>",
    fields: [["classes", "box con nombres de clases descubiertas."], ["instance", "Instancia creada por conjures."], ["result", "Cantidad descubierta o 1/0."]],
    methods: [
      m("scans", "<mirror> scans <rol>", "Busca todas las clases activas `is naked` que declaran o heredan `looks like <rol>`.", "string", "void; classes y result", 6),
      m("conjures", "<mirror> conjures <clase>", "Invoca el constructor de fábrica de la clase `is naked` indicada.", "string", "void; instance y result", 6),
    ],
    quirks: ["Sólo descubre e instancia clases que hayan declarado `self is naked`."],
    source: "stage6/runtime/rt_stage6.s; stage6/compiler/09_dispatch_and_driver.silly",
    example: "Silly bot creates Mirror calls it m\nm scans \"Controller\"\nm conjures \"ContactController\"",
  },
];

export const totalMethods = classes.reduce((n, c) => n + c.methods.length, 0);

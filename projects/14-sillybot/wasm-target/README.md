# Prueba de concepto: target `wasm32` en `sillyc-stage5`

> **No es una nueva versión de `sillyc` ni es `sillyc.wasm`.** Es un parche
> mínimo y experimental sobre las fuentes de `stage5/` del repositorio
> `rad:z6TA5VYjHtofdcrtWTFWFya9fYeD` (commit `ff8ca674400629cf00df9439525fdb8d466f7841`).

## Distinción fundamental

- **A. `sillyc.wasm` (NO hecho):** el propio compilador Silly ejecutándose como
  módulo WebAssembly nativo en el navegador (sin Unicorn).
- **B. Target `wasm32` (esta prueba):** un programa Silly compilado por el
  compilador real (`sillyc-stage5 --target wasm32`) a un módulo `.wasm` MVP
  que Node o el navegador ejecutan directamente con `WebAssembly.instantiate`,
  sin Unicorn.

Para eliminar Unicorn del playground hacen falta **A y B**. Este directorio
demuestra únicamente **B** en un subconjunto acotado.

## Subconjunto soportado

- Cero o más sentencias de nivel superior `Silly bot shouts "<literal>"`
  (incluyendo escapes del lexer real como `\n`, `\t`, `\"`, `\\`, `\0`, bytes
  UTF-8, cadenas vacías y cadenas largas que cruzan los límites de LEB128 de
  64 y 128 bytes).
- Cualquier otra sentencia, `shouts` no literal, clase de usuario, método
  global de usuario o `import` se rechaza en compilación con código de salida `1`.
- `--target x86_64` sigue siendo el predeterminado y produce binarios ELF64
  (y `--freestanding`) byte a byte idénticos al compilador sin parchear.

## ABI mínima emitida

- **Import:** `env.write(fd: i32, ptr: i32, len: i32) -> i32`
- **Exports:** `memory` (memoria lineal, ≥ 1 página de 64 KiB) y `_start() -> ()`
- **Datos:** el pool real de literales internados del frontend (`rdStrBytes`,
  indexado por `rdStrOff` / `rdStrLen`) se vuelca en un segmento de datos
  activo a partir del offset `16`.

## Archivos

- `sillyc-wasm32-target.patch` — diff completo contra `ff8ca67` (5 archivos
  tocados + `stage5/compiler/11_wasm_backend.silly`).
- `11_wasm_backend.silly` — copia legible del módulo emisor Wasm escrito en
  Silly Bot.
- `examples/*.silly` y `examples/*.wasm` — fuentes y módulos `.wasm` reales
  emitidos por el compilador parcheado.

## Reproducción desde fuentes

```sh
# 1. Clonar el repositorio original y hacer bootstrap de sillyc-stage5
git clone https://iris.radicle.network/z6TA5VYjHtofdcrtWTFWFya9fYeD.git /tmp/sillybot
cd /tmp/sillybot
# (ejecutar la cadena stage0 -> stage5 de run_tests.sh para obtener build/sillyc-stage5)

# 2. Aplicar el parche experimental
git apply /ruta/a/wasm-target/sillyc-wasm32-target.patch

# 3. Compilar el compilador parcheado y comprobar punto fijo (gen2 == gen3)
build/sillyc-stage5 stage5/compiler_s5.silly build/sillyc-wasm-gen1
build/sillyc-wasm-gen1 stage5/compiler_s5.silly build/sillyc-wasm-gen2
build/sillyc-wasm-gen2 stage5/compiler_s5.silly build/sillyc-wasm-gen3
cmp -s build/sillyc-wasm-gen2 build/sillyc-wasm-gen3

# 4. Compilar programas Silly a WebAssembly
build/sillyc-wasm-gen2 --target wasm32 /ruta/a/wasm-target/examples/hola.silly /tmp/hola.wasm
build/sillyc-wasm-gen2 --target wasm32 /ruta/a/wasm-target/examples/adios.silly /tmp/adios.wasm

# 5. Validar y ejecutar con el harness de Node (sin Unicorn)
cd /ruta/al/proyecto-web
node scripts/test-wasm-target.mjs \
  --compiler /tmp/sillybot/build/sillyc-wasm-gen2 \
  --orig-compiler /tmp/sillybot/build/sillyc-stage5 \
  --repo /tmp/sillybot

# 6. Regenerar fixtures embebidos de la UI de Vite
node scripts/build-wasm-fixtures.mjs /tmp/sillybot/build/sillyc-wasm-gen2
```

## Qué falta para convertir el propio compilador en `sillyc.wasm`

1. **Codegen Wasm completo de sentencias y expresiones** (`06_statement_codegen.silly`):
   `creates`, `listens`, `screams`, `shouts` polimórfico, `does` (`if`/`while`),
   `number` ops, `box` (`pushes`/`getsAt`/`putsAt`/`pops`), llamadas activas/pasivas,
   `says`, `forgets`, `mourns`, `compacts`, `receives from the one above`.
2. **Modelo de slots y frames de métodos:** sustituir `r14`/`r15`/`r12`/`rsp`
   por una tabla de slots en memoria lineal (o globales/locales Wasm) con
   guardado/restauración de variables locales al entrar/salir de cada método.
3. **Despacho dinámico y protocolo pasivo** (`09_dispatch_and_driver.silly`):
   emitir `__dispatch__<método>` y dispatchers de campos como funciones Wasm
   (con `call` / `br_table` / `call_indirect`), sustituyendo saltos `rel32`.
4. **Runtime y GC propios en Wasm** (reemplazo de `stage5/runtime/rt_stage5.s`):
   asignador sobre memoria lineal (`memory.grow`, sin pretender que devuelva
   memoria al SO), tabla de raíces explícita/shadow stack (en Wasm no se puede
   escanear la pila nativa de forma conservadora como en x86-64), `box`,
   finalizadores `getsForgotten`, `mourns` y `PackedInts`.
5. **Aritmética extendida sin `Number` de JS:** `int64` (`i64`), `int128`
   (par de `i64`), `float32`/`float64` (`f32`/`f64`) y el formato decimal
   propio de 39 dígitos (3 limbs base `10^13` en `i64`).
6. **ABI de host (o WASI preview1):** `read` (stdin y ficheros), `write`
   (stdout/stderr/ficheros), `openat`/`close`/`lseek`/`fstat`/`unlinkat`
   (para `File` e imports multifichero), `args_get` (`argv`) y `proc_exit`.
7. **Separación formal de backend:** abstraer la interfaz entre AST (`04`/`05`)
   y emisores (`x86_64` vs `wasm32`) para que `sillyc-stage5` pueda compilarse
   a sí mismo con `--target wasm32` y alcanzar punto fijo `gen2 == gen3` en Wasm.

export interface Stage {
  id: string;
  name: string;
  status: "Completado" | "Cerrado";
  compiler: string;
  summary: string;
}

export const stages: Stage[] = [
  {
    id: "0",
    name: "El pecado original",
    status: "Completado",
    compiler: "stage0/ (Rust)",
    summary: "Semilla externa. Lee while, number y box y emite un ejecutable ELF64 x86_64 directamente.",
  },
  {
    id: "1",
    name: "La redención",
    status: "Completado",
    compiler: "compiler_s1.silly",
    summary: "Primer compilador autohospedado. Paridad binaria verificada mediante sha256.",
  },
  {
    id: "2",
    name: "La ilustración",
    status: "Completado",
    compiler: "compiler_s2.silly + stdlib/stage2.silly",
    summary: "Sentencia if nativa, clases char y bool, getsCreated y shouts. Punto fijo gen2 = gen3.",
  },
  {
    id: "3",
    name: "La civilización",
    status: "Completado",
    compiler: "compiler_s3.silly + stdlib/stage3.silly",
    summary: "Clase string, literales de texto, enteros int32 a int128 y reales float32, float64 y decimal.",
  },
  {
    id: "4",
    name: "Recursos, compactación y GC",
    status: "Completado",
    compiler: "stage4/compiler_s4.silly",
    summary: "File, FileLock, imports multifichero, enteros compactos, GC conservador y forgets / mourns.",
  },
  {
    id: "5",
    name: "Procesos y SillyOS",
    status: "Cerrado",
    compiler: "stage5/compiler_s5.silly",
    summary: "munmap, modo freestanding, procesos, cuppa y SillyOS v0.5 ejecutándose en QEMU.",
  },
  {
    id: "6",
    name: "Sillyboot",
    status: "Cerrado",
    compiler: "stage6/compiler_s6.silly",
    summary: "string compacts (1 B/char), Socket TCP con streaming de File, reminds him of / looks like, reflexión opt-in self is naked (Anatomy / Mirror), when local (AOP vía SillyEventBus) y when kickingTheBucket. Sirve esta propia landing y una Agenda de Contactos CRUD con Silly-JPA.",
  },
];

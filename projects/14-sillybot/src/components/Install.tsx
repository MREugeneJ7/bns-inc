import CodeBlock from "./CodeBlock";
import { RID } from "./Header";

const steps = [
  {
    title: "Instalar el cliente Radicle",
    text: "Descarga e instala el binario oficial. El script deja rad y git-remote-rad disponibles en la ruta de usuario.",
    code: "curl -sSLf https://radicle.dev/install | sh",
    label: "shell",
  },
  {
    title: "Crear la identidad del dispositivo",
    text: "Genera el par de claves Ed25519 de este dispositivo. No requiere correo electrónico ni datos personales. Puede protegerse con contraseña.",
    code: "rad auth --alias <tu-alias>",
    label: "shell",
  },
  {
    title: "Arrancar el nodo",
    text: "El nodo sincroniza el repositorio con la red. Se conecta automáticamente a los nodos de arranque iris y rosa.",
    code: "rad node start",
    label: "shell",
  },
  {
    title: "Clonar el repositorio",
    text: "Obtiene el código fuente, incluido el historial completo, directamente desde los nodos de la red mediante su identificador.",
    code: `rad clone ${RID}`,
    label: "shell",
  },
];

export default function Install() {
  return (
    <section id="instalar" className="scroll-mt-20 border-b border-slate-300 bg-white">
      <div className="mx-auto max-w-7xl px-6 py-20">
        <p className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-slate-500">Sección I</p>
        <h2 className="mt-2 text-4xl font-bold tracking-tight text-slate-900">Obtención del código fuente mediante Radicle</h2>
        <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-600">
          Radicle es una forja de código peer-to-peer construida sobre Git. El repositorio de Silly Bot no depende de
          ningún servidor central: se identifica por su RID y se replica entre los nodos que lo siembran.
        </p>

        <ol className="mt-12 grid gap-6 lg:grid-cols-2">
          {steps.map((s, i) => (
            <li key={s.title} className="border border-slate-300 bg-slate-50 p-6">
              <div className="flex items-baseline gap-4">
                <span className="font-mono text-3xl font-bold text-slate-400">0{i + 1}</span>
                <h3 className="text-lg font-bold text-slate-900">{s.title}</h3>
              </div>
              <p className="mt-3 text-[15px] leading-7 text-slate-700">{s.text}</p>
              <CodeBlock code={s.code} label={s.label} />
            </li>
          ))}
        </ol>

        <div className="mt-10 grid gap-6 border border-slate-300 bg-slate-950 p-6 text-slate-100 lg:grid-cols-2">
          <div>
            <h3 className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-slate-400">Verificación</h3>
            <p className="mt-3 text-[15px] leading-7 text-slate-300">
              Tras clonar, <code className="font-mono text-slate-100">rad inspect</code> dentro del directorio del
              repositorio debe mostrar el identificador {RID}. El historial se consulta con Git ordinario.
            </p>
          </div>
          <div>
            <CodeBlock code={`cd sillybot\nrad inspect\ngit log --oneline -n 5`} label="shell" />
          </div>
        </div>
      </div>
    </section>
  );
}

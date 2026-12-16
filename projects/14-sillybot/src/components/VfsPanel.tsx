import { useState, type FormEvent } from "react";
import { EISDIR, ENOENT, ENOTDIR, VFS_ROOT, VfsStore, resolveVfsPath, toRelativeVfsPath, type VfsFileSnapshot } from "../runtime/vfs";
import Icon from "./Icon";

export type VfsChangeKind = "nuevo" | "modificado";

interface VfsPanelProps {
  files: VfsFileSnapshot[];
  selectedPath: string | null;
  changes: Record<string, VfsChangeKind>;
  disabled?: boolean;
  onSelect: (path: string | null) => void;
  onChange: (next: VfsFileSnapshot[]) => void;
}

const utf8Fatal = new TextDecoder("utf-8", { fatal: true });
const utf8Encoder = new TextEncoder();

function decodeText(data: Uint8Array): { text: string; binary: boolean } {
  try {
    return { text: utf8Fatal.decode(data), binary: false };
  } catch {
    const hex = Array.from(data.subarray(0, 512), (b) => b.toString(16).padStart(2, "0")).join(" ");
    const suffix = data.length > 512 ? ` … (+${data.length - 512} bytes)` : "";
    return { text: hex + suffix, binary: true };
  }
}

function errnoMessage(errno: number): string {
  if (errno === ENOENT) return "Ruta vacía o fuera de /workspace.";
  if (errno === EISDIR) return "La ruta apunta a un directorio, no a un archivo.";
  if (errno === ENOTDIR) return "Un componente intermedio ya existe como archivo.";
  return "Nombre de archivo inválido (sin NUL y máximo 4095 bytes).";
}

export default function VfsPanel({ files, selectedPath, changes, disabled, onSelect, onChange }: VfsPanelProps) {
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const selected = files.find((f) => f.path === selectedPath) ?? null;
  const decoded = selected ? decodeText(selected.data) : null;

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    const raw = newName.trim();
    const resolved = resolveVfsPath(raw, VFS_ROOT);
    if (!resolved.ok) { setError(errnoMessage(resolved.errno)); return; }
    if (resolved.path === VFS_ROOT || resolved.trailingSlash) { setError(errnoMessage(EISDIR)); return; }
    const rel = toRelativeVfsPath(resolved.path);
    if (files.some((f) => f.path === rel)) {
      setError(`Ya existe /workspace/${rel}. Selecciónelo para editarlo.`);
      onSelect(rel);
      return;
    }
    const store = new VfsStore(files);
    const put = store.putFile(rel, new Uint8Array(0));
    if (!put.ok) { setError(errnoMessage(put.errno)); return; }
    setError(null);
    setNewName("");
    onChange(store.snapshot());
    onSelect(rel);
  };

  const handleEdit = (text: string) => {
    if (!selected) return;
    const store = new VfsStore(files);
    const put = store.putFile(selected.path, utf8Encoder.encode(text), selected.ino);
    if (put.ok) onChange(store.snapshot());
  };

  const handleDelete = (path: string) => {
    const next = files.filter((f) => f.path !== path);
    onChange(next);
    if (selectedPath === path) onSelect(next[0]?.path ?? null);
  };

  return (
    <div className="vfs-panel" aria-label="Sistema de archivos virtual">
      <div className="vfs-header">
        <span className="vfs-title">
          <Icon name="folder" size={14} />
          VFS <code>{VFS_ROOT}</code>
          <span className="vfs-count">{files.length} {files.length === 1 ? "archivo" : "archivos"}</span>
        </span>
        <span className="vfs-notice">Sólo en memoria de esta sesión · recargar la página resetea los archivos</span>
      </div>
      <div className="vfs-body">
        <div className="vfs-sidebar">
          <form className="vfs-create" onSubmit={handleCreate}>
            <input
              type="text"
              value={newName}
              onChange={(e) => { setNewName(e.target.value); if (error) setError(null); }}
              placeholder="demo.silly o sub/a.silly"
              aria-label="Nombre del archivo virtual"
              disabled={disabled}
            />
            <button type="submit" disabled={disabled} title="Crear archivo virtual">
              <Icon name="plus" size={14} />
              <span>Crear</span>
            </button>
          </form>
          {error && <p className="vfs-error" role="alert">{error}</p>}
          {files.length === 0 ? (
            <p className="vfs-empty-list">Sin archivos en <code>{VFS_ROOT}</code>.</p>
          ) : (
            <ul className="vfs-list" aria-label="Archivos virtuales">
              {files.map((f) => {
                const badge = changes[f.path];
                const isSelected = selected?.path === f.path;
                return (
                  <li key={f.path} className={isSelected ? "selected" : ""}>
                    <button
                      type="button"
                      className="vfs-file-btn"
                      onClick={() => onSelect(f.path)}
                      aria-current={isSelected ? "true" : undefined}
                    >
                      <Icon name="file" size={13} />
                      <span className="vfs-file-name">{f.path}</span>
                      {badge && <span className={`vfs-badge ${badge}`}>{badge}</span>}
                      <span className="vfs-file-size">{f.data.length} B</span>
                    </button>
                    <button
                      type="button"
                      className="vfs-delete-btn"
                      onClick={() => handleDelete(f.path)}
                      disabled={disabled}
                      aria-label={`Borrar ${f.path}`}
                      title={`Borrar ${f.path}`}
                    >
                      <Icon name="trash" size={13} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="vfs-editor">
          {selected && decoded ? (
            <>
              <div className="vfs-editor-bar">
                <code>{VFS_ROOT}/{selected.path}</code>
                <span>{selected.data.length} B · ino {selected.ino ?? "—"}</span>
              </div>
              {decoded.binary ? (
                <div className="vfs-binary">
                  <p>Contenido binario (UTF-8 no válido); vista hexadecimal de sólo lectura. Los bytes exactos se conservan en el VFS.</p>
                  <pre>{decoded.text}</pre>
                </div>
              ) : (
                <textarea
                  value={decoded.text}
                  onChange={(e) => handleEdit(e.target.value)}
                  placeholder="Contenido del archivo virtual…"
                  aria-label={`Contenido de ${selected.path}`}
                  spellCheck={false}
                  disabled={disabled}
                />
              )}
            </>
          ) : (
            <div className="vfs-editor-empty">
              <p>Cree o seleccione un archivo para editarlo.</p>
              <span>Disponible para <code>declares … from</code> y <code>File</code> durante la compilación y ejecución.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

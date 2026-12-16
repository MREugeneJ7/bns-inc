// Linux x86-64 syscall names (subset covering sillyc-stage5 runtime and common calls)
// and diagnostic record type for unsupported syscalls.

export type ExecPhase = "compilación" | "ejecución";

export interface UnsupportedSyscallRecord {
  nr: number;
  name: string | null;
  phase: ExecPhase;
  count: number;
}

export const SYSCALL_NAMES: Record<number, string> = {
  0: "read",
  1: "write",
  2: "open",
  3: "close",
  4: "stat",
  5: "fstat",
  6: "lstat",
  7: "poll",
  8: "lseek",
  9: "mmap",
  10: "mprotect",
  11: "munmap",
  12: "brk",
  13: "rt_sigaction",
  14: "rt_sigprocmask",
  16: "ioctl",
  17: "pread64",
  18: "pwrite64",
  19: "readv",
  20: "writev",
  21: "access",
  22: "pipe",
  28: "madvise",
  32: "dup",
  33: "dup2",
  35: "nanosleep",
  39: "getpid",
  41: "socket",
  42: "connect",
  43: "accept",
  49: "bind",
  50: "listen",
  56: "clone",
  57: "fork",
  58: "vfork",
  59: "execve",
  60: "exit",
  61: "wait4",
  62: "kill",
  63: "uname",
  72: "fcntl",
  73: "flock",
  74: "fsync",
  75: "fdatasync",
  76: "truncate",
  77: "ftruncate",
  78: "getdents",
  79: "getcwd",
  80: "chdir",
  82: "rename",
  83: "mkdir",
  84: "rmdir",
  85: "creat",
  86: "link",
  87: "unlink",
  88: "symlink",
  89: "readlink",
  90: "chmod",
  91: "fchmod",
  92: "chown",
  93: "fchown",
  95: "umask",
  96: "gettimeofday",
  102: "getuid",
  104: "getgid",
  107: "geteuid",
  108: "getegid",
  110: "getppid",
  158: "arch_prctl",
  186: "gettid",
  202: "futex",
  217: "getdents64",
  228: "clock_gettime",
  230: "clock_nanosleep",
  231: "exit_group",
  257: "openat",
  258: "mkdirat",
  259: "mknodat",
  260: "fchownat",
  262: "newfstatat",
  263: "unlinkat",
  264: "renameat",
  265: "linkat",
  266: "symlinkat",
  267: "readlinkat",
  268: "fchmodat",
  269: "faccessat",
  292: "dup3",
  293: "pipe2",
  318: "getrandom",
  332: "statx",
};

export function recordUnsupportedSyscall(
  list: UnsupportedSyscallRecord[],
  nr: number,
  phase: ExecPhase,
): void {
  const existing = list.find((r) => r.nr === nr && r.phase === phase);
  if (existing) {
    existing.count += 1;
    return;
  }
  list.push({ nr, name: SYSCALL_NAMES[nr] ?? null, phase, count: 1 });
}

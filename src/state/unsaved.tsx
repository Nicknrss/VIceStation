import { createContext, useContext, useEffect, useRef } from 'react';

/**
 * Alterações não salvas: cada página com rascunho (Ajustes do jogo, opções em Meu jogo) se registra
 * aqui. Ao trocar de página, o Dashboard pergunta se salva, cancela as alterações ou continua editando.
 */
export interface UnsavedGuard {
  /** Quantas alterações ainda não foram salvas (0 = nada a perguntar). */
  count: number;
  /** Grava; devolve false se não conseguiu (a página mostra o erro e o usuário fica nela). */
  save(): Promise<boolean>;
  discard(): void;
}

type Registry = Map<string, UnsavedGuard>;
export const UnsavedContext = createContext<Registry | null>(null);

export function useUnsavedGuard(id: string, guard: UnsavedGuard) {
  const registry = useContext(UnsavedContext);
  const latest = useRef(guard);
  latest.current = guard;
  useEffect(() => {
    if (!registry) return;
    registry.set(id, {
      get count() {
        return latest.current.count;
      },
      save: () => latest.current.save(),
      discard: () => latest.current.discard(),
    });
    return () => {
      registry.delete(id);
    };
  }, [registry, id]);
}

export function pendingGuards(registry: Registry): UnsavedGuard[] {
  return [...registry.values()].filter(g => g.count > 0);
}

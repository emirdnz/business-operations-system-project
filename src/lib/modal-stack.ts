type ModalEntry = {
  id: string;
  requestClose: () => void;
};

const stack: ModalEntry[] = [];
let counter = 0;

export function registerModal(requestClose: () => void): string {
  const id = `modal-${++counter}`;
  stack.push({ id, requestClose });
  return id;
}

export function unregisterModal(id: string): void {
  const idx = stack.findIndex((e) => e.id === id);
  if (idx !== -1) stack.splice(idx, 1);
}

export function isTopModal(id: string): boolean {
  return stack.length > 0 && stack[stack.length - 1].id === id;
}

export function requestCloseTopModal(): void {
  const top = stack[stack.length - 1];
  top?.requestClose();
}

export function modalStackDepth(): number {
  return stack.length;
}

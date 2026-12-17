export function composeEventHandlers<E>(
  ...args: (null | undefined | ((event: E) => void))[]
) {
  return function handleEvent(event: E) {
    for (const handler of args) handler?.(event);
  };
}

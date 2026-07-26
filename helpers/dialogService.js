let dialogHandler = null;

export function setDialogHandler(handler) {
  dialogHandler = handler;
}

export function clearDialogHandler() {
  dialogHandler = null;
}

export function showDialog({ title, message, buttons = [] }) {
  if (!dialogHandler) {
    return Promise.resolve(false);
  }
  return dialogHandler({ title, message, buttons });
}

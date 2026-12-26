/* global document, window, URL, Blob */
export * from 'react-native-web';
export const Alert = {
  alert(title, message, buttons) {
    // The standalone preview uses the browser’s built-in confirmation dialog.
    // eslint-disable-next-line no-alert
    if (window.confirm(title + '\n\n' + message)) {
      buttons.find(button => button.style !== 'cancel')?.onPress();
    }
  },
};
export const Share = {
  async share({message}) {
    const backup = message.startsWith('{');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(
      new Blob([message], {type: backup ? 'application/json' : 'text/plain'}),
    );
    link.download = backup
      ? 'mtj-sample-backup.json'
      : 'mtj-sample-receipt.txt';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  },
};

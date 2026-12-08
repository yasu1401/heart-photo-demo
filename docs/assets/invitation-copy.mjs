const button = document.querySelector('#copy-invitation');
const guidance = document.querySelector('#invitation-guidance');
const status = document.querySelector('#invitation-copy-status');

if (button && guidance && status) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    status.textContent = '';
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(guidance.value);
        copied = true;
      } catch {
        // Use text selection when the browser restricts clipboard access.
      }
    }
    if (!copied) {
      guidance.focus({preventScroll:true});
      guidance.select();
      guidance.setSelectionRange(0,guidance.value.length);
      try {
        copied = document.execCommand('copy');
      } catch {
        // Keep the text selected for the browser's own Copy action.
      }
      if (copied) button.focus({preventScroll:true});
    }
    status.textContent = copied?'案内文をコピーしました。':'案内文を選択しました。端末の「コピー」をお使いください。';
  });
}

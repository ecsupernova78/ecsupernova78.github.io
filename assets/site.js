// All content and navigation work without JavaScript.
const mobileNavigation = document.querySelector('.mobile-nav');
mobileNavigation?.addEventListener('click', (event) => {
  if (event.target.closest('a')) mobileNavigation.open = false;
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && mobileNavigation?.open) {
    mobileNavigation.open = false;
    mobileNavigation.querySelector('summary').focus();
  }
});

if (navigator.clipboard?.writeText) {
  document.querySelectorAll('[data-copy-target]').forEach((button) => {
    button.hidden = false;
    button.addEventListener('click', async () => {
      const text = document.getElementById(button.dataset.copyTarget)?.textContent;
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        document.getElementById('copy-status').textContent = 'BibTeX copied to clipboard.';
        button.textContent = 'Copied';
        setTimeout(() => { button.textContent = 'Copy BibTeX'; }, 2000);
      } catch {
        document.getElementById('copy-status').textContent = 'Copy was unavailable. Select and copy the citation text below.';
      }
    });
  });
}
